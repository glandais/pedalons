package fr.pedalons.api.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.oauth.OAuthTokenResponse;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.service.oauth.OAuthClientDeletion;
import fr.pedalons.service.oauth.OAuthService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Deleting an application against the writes that cite it (docs/LEDGER_*.md API-201). Every write
 * that cites the client takes it {@code FOR SHARE} first, and the deletion removes its row before it
 * ends the accesses and the codes: whichever goes first, no live access is left on a deleted
 * client, and neither transaction fails — in particular no deadlock, which a write that locked the
 * code before the client would have caused. Same staging as {@code PasswordResetRateLimitRaceTest}:
 * the first operation joins a transaction the test holds open, the second runs meanwhile in its own
 * thread (and waits), then the first commits.
 */
@QuarkusTest
class OAuthClientDeletionRaceTest extends AbstractBaseTest {

  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  @Inject OAuthService oauthService;
  @Inject OAuthClientDeletion deletion;
  @Inject OAuthClientRepository oauthClientRepository;
  @Inject OAuthAuthorizationCodeRepository codeRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject TestOAuthClients clients;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject UserTransaction userTransaction;

  private Domain domain;
  private User user;
  private OAuthClient client;
  private String clientId;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("race@example.com", "Race");
    client = clients.declare(user, "Carnet", REDIRECT);
    clientId = client.getClientId();
  }

  private static String challengeOf(String verifier) {
    try {
      return Base64.getUrlEncoder()
          .withoutPadding()
          .encodeToString(
              MessageDigest.getInstance("SHA-256")
                  .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private void pendingCode(String code) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            codeRepository.persist(
                new OAuthAuthorizationCode(
                    TokenUtils.hashToken(code),
                    clientId,
                    REDIRECT,
                    challengeOf(VERIFIER),
                    domain.getId(),
                    dataService.findUserByEmail("race@example.com"),
                    Instant.now().plusSeconds(300))));
  }

  private String openAccess(String refreshToken) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          AuthSession session =
              new AuthSession(
                  authSessionRepository.getEntityManager().getReference(User.class, user.getId()),
                  TokenUtils.hashToken(refreshToken),
                  Instant.now().plusSeconds(3600));
          session.setDeviceClient(AuthSession.OAUTH_CLIENT_PREFIX + clientId);
          authSessionRepository.persist(session);
        });
    return refreshToken;
  }

  private long liveAccesses() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            authSessionRepository.count(
                "deviceClient = ?1 and revoked = false",
                AuthSession.OAUTH_CLIENT_PREFIX + clientId));
  }

  private long pendingCodes() {
    return QuarkusTransaction.requiringNew().call(() -> codeRepository.count("clientId", clientId));
  }

  private void deleteTheClient() {
    QuarkusTransaction.requiringNew()
        .run(() ->
            deletion.delete(
                oauthClientRepository.findByClientId(domain.getId(), clientId).orElseThrow()));
  }

  /** The exchange holds the client, the deletion waits for it, then ends what the exchange opened. */
  @Test
  void anExchangeThatWinsIsRevokedByTheDeletion_withoutAFailure() throws Exception {
    pendingCode("code-1");
    AtomicReference<Optional<OAuthTokenResponse>> exchanged = new AtomicReference<>();
    AtomicReference<Throwable> deletionFailure = new AtomicReference<>();

    firstHoldsThenSecondRuns(
        () ->
            exchanged.set(oauthService.exchangeCode("code-1", clientId, REDIRECT, VERIFIER, null)),
        () -> {
          try {
            deleteTheClient();
          } catch (Throwable t) {
            deletionFailure.set(t);
          }
        });

    assertTrue(exchanged.get().isPresent(), "the exchange ran first and succeeded");
    assertEquals(null, deletionFailure.get(), "no deadlock, no failure");
    assertEquals(0, liveAccesses(), "the access the exchange opened is revoked");
    assertEquals(0, pendingCodes());
    assertEquals(0L, QuarkusTransaction.requiringNew().call(() -> oauthClientRepository.count()));
  }

  /** The deletion removes the row first: the exchange waits, then finds no client. */
  @Test
  void anExchangeAfterTheDeletionIsRefused_withoutAFailureAndWithoutAnAccess() throws Exception {
    pendingCode("code-2");
    AtomicReference<Optional<OAuthTokenResponse>> exchanged = new AtomicReference<>();
    AtomicReference<Throwable> exchangeFailure = new AtomicReference<>();

    firstHoldsThenSecondRuns(
        this::deleteTheClientJoiningTheTransaction,
        () -> {
          try {
            exchanged.set(oauthService.exchangeCode("code-2", clientId, REDIRECT, VERIFIER, null));
          } catch (Throwable t) {
            exchangeFailure.set(t);
          }
        });

    assertEquals(null, exchangeFailure.get(), "no deadlock, no failure");
    assertTrue(exchanged.get().isEmpty(), "invalid_grant");
    assertEquals(0, liveAccesses());
    assertEquals(0, pendingCodes());
  }

  /** The renewal holds the client, the deletion waits, then revokes the renewed access. */
  @Test
  void aRefreshThatWinsIsRevokedByTheDeletion_withoutAFailure() throws Exception {
    openAccess("refresh-1");
    AtomicReference<Optional<OAuthTokenResponse>> refreshed = new AtomicReference<>();
    AtomicReference<Throwable> deletionFailure = new AtomicReference<>();

    firstHoldsThenSecondRuns(
        () -> refreshed.set(oauthService.refresh("refresh-1", clientId, null, null)),
        () -> {
          try {
            deleteTheClient();
          } catch (Throwable t) {
            deletionFailure.set(t);
          }
        });

    assertTrue(refreshed.get().isPresent());
    assertEquals(null, deletionFailure.get());
    assertEquals(0, liveAccesses());
  }

  /** The deletion first: the renewal waits, finds no client, and rotates nothing. */
  @Test
  void aRefreshAfterTheDeletionIsRefused_withoutAFailure() throws Exception {
    openAccess("refresh-2");
    AtomicReference<Optional<OAuthTokenResponse>> refreshed = new AtomicReference<>();
    AtomicReference<Throwable> refreshFailure = new AtomicReference<>();

    firstHoldsThenSecondRuns(
        this::deleteTheClientJoiningTheTransaction,
        () -> {
          try {
            refreshed.set(oauthService.refresh("refresh-2", clientId, null, null));
          } catch (Throwable t) {
            refreshFailure.set(t);
          }
        });

    assertEquals(null, refreshFailure.get());
    assertTrue(refreshed.get().isEmpty());
    assertEquals(0, liveAccesses());
  }

  private void deleteTheClientJoiningTheTransaction() {
    deletion.delete(oauthClientRepository.findByClientId(domain.getId(), clientId).orElseThrow());
    oauthClientRepository.flush();
  }

  /**
   * Runs {@code first} in a transaction left open (flushed, not committed), then {@code second} in
   * another thread; {@code second} waits for the lock {@code first} holds, then {@code first}
   * commits and both finish.
   */
  private void firstHoldsThenSecondRuns(Runnable first, Runnable second) throws Exception {
    CountDownLatch firstDone = new CountDownLatch(1);
    CountDownLatch releaseFirst = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(() -> {
              try {
                userTransaction.begin();
                try {
                  first.run();
                  authSessionRepository.flush();
                  firstDone.countDown();
                  assertTrue(releaseFirst.await(30, TimeUnit.SECONDS));
                  userTransaction.commit();
                } catch (Throwable t) {
                  userTransaction.rollback();
                  throw t;
                }
              } catch (Throwable t) {
                throw new RuntimeException(t);
              } finally {
                firstDone.countDown();
              }
            }));

    assertTrue(firstDone.await(30, TimeUnit.SECONDS), "the first operation did not run");
    if (a.isDone()) {
      a.get(); // surfaces its own failure before the race is staged
    }

    CompletableFuture<Void> running = CompletableFuture.runAsync(() -> inRequest(second));
    // The second waits on the client's row lock; without it, it would complete. Let the first
    // commit either way.
    try {
      running.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException expectedWhileTheFirstHoldsTheLock) {
      // waiting for the first
    }
    releaseFirst.countDown();
    a.get(30, TimeUnit.SECONDS);
    running.get(30, TimeUnit.SECONDS);
  }

  /** Runs {@code body} in a request context of its own. */
  private void inRequest(Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    var outer = requestContext.getStateIfActive();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      body.run();
    } finally {
      requestContext.terminate();
      if (outer != null) {
        requestContext.activate(outer);
      }
    }
  }
}
