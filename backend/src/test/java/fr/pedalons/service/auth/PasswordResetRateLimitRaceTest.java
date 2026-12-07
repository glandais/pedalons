package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The password-reset requests of one account are served one after the other (docs/LEDGER_*.md
 * SEC-39): counting, invalidating and inserting without the account's lock, two requests in flight
 * together would each miss the other's uncommitted link. Same staging as {@link
 * OtpRequestRateLimitRaceTest}: A's request joins a transaction the test holds open, B runs
 * meanwhile, then A commits.
 */
@QuarkusTest
class PasswordResetRateLimitRaceTest extends AbstractBaseTest {

  private static final String EMAIL = "reset-race@example.com";
  private static final int LIMIT = 3;
  private static final Pattern TOKEN = Pattern.compile("/reset-password\\?token=([\\w-]+)");

  @Inject AuthService authService;
  @Inject AuthTokenRepository authTokenRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject UserTransaction userTransaction;
  @Inject MockMailbox mailbox;

  private Domain domain;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    mailbox.clear();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    dataService.createVerifiedUser(EMAIL, "Reset Race");
  }

  /** One request left in the window: two concurrent ones must not both pass. */
  @Test
  void concurrentRequests_doNotExceedTheLimit() throws Exception {
    for (int i = 1; i < LIMIT; i++) {
      inRequest(() -> authService.requestPasswordReset(EMAIL));
    }
    assertEquals(LIMIT - 1, resetRows(""), "setup: requests issued sequentially");

    whileRequestIsUncommitted(() -> authService.requestPasswordReset(EMAIL));

    assertEquals(LIMIT, resetRows(""));
    assertEquals(LIMIT, mailbox.getMailsSentTo(EMAIL).size());
  }

  @Test
  void concurrentRequests_leaveOneLiveLink() throws Exception {
    whileRequestIsUncommitted(() -> authService.requestPasswordReset(EMAIL));

    assertEquals(2, resetRows(""));
    assertEquals(1, resetRows(" and usedAt is null"));
  }

  /** A link followed while a newer request spends it is refused, without a deadlock. */
  @Test
  void followingALinkANewerRequestSpends_isRefused() throws Exception {
    inRequest(() -> authService.requestPasswordReset(EMAIL));
    Matcher link = TOKEN.matcher(mailbox.getMailsSentTo(EMAIL).getLast().getText());
    assertTrue(link.find(), "no link in the mail");
    String oldToken = link.group(1);

    AtomicReference<ErrorCode> refusal = new AtomicReference<>();
    whileRequestIsUncommitted(() -> {
      try {
        authService.resetPassword(oldToken, "newpassword123", "test", "127.0.0.1");
      } catch (PedalonsException e) {
        refusal.set(e.getErrorCode());
      }
    });

    assertEquals(ErrorCode.TOKEN_INVALID, refusal.get());
    assertNull(dataService.findUserByEmail(EMAIL).getPasswordHash());
    assertEquals(1, resetRows(" and usedAt is null"));
  }

  /** Runs {@code b} while a reset request is flushed but not committed. */
  private void whileRequestIsUncommitted(Runnable b) throws Exception {
    CountDownLatch aIssuedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(() -> {
              try {
                userTransaction.begin();
                try {
                  // requestPasswordReset joins this transaction
                  // (QuarkusTransaction.joiningExisting).
                  authService.requestPasswordReset(EMAIL);
                  authTokenRepository.flush(); // the insert reaches the database
                  aIssuedUncommitted.countDown();
                  assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                  userTransaction.commit();
                } catch (Throwable t) {
                  userTransaction.rollback();
                  throw t;
                }
              } catch (Throwable t) {
                throw new RuntimeException(t);
              } finally {
                aIssuedUncommitted.countDown();
              }
            }));

    assertTrue(aIssuedUncommitted.await(30, TimeUnit.SECONDS), "A's request did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure before the race is staged
    }

    CompletableFuture<Void> running = CompletableFuture.runAsync(() -> inRequest(b));
    // B waits on the account's lock; without it, it would complete. Let A commit either way.
    try {
      running.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException expectedWhileAHoldsTheLock) {
      // B is waiting for A.
    }
    releaseA.countDown();
    a.get(30, TimeUnit.SECONDS);
    running.get(30, TimeUnit.SECONDS);
  }

  private long resetRows(String filter) {
    return authTokenRepository.count(
        "email = ?1 and tokenType = ?2 and domainId = ?3" + filter,
        EMAIL,
        AuthTokenType.PASSWORD_RESET,
        domain.getId());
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
