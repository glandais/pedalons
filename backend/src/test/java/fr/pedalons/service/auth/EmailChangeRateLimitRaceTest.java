package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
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
 * The address-change requests of one account are served one after the other (docs/LEDGER_*.md
 * SEC-54): counting, invalidating and inserting without the account's lock, two requests in flight
 * together would each miss the other's uncommitted link. Same staging as {@link
 * OtpRequestRateLimitRaceTest}: A's request joins a transaction the test holds open, B runs
 * meanwhile, then A commits.
 */
@QuarkusTest
class EmailChangeRateLimitRaceTest extends AbstractBaseTest {

  private static final String EMAIL = "change-race@example.com";
  private static final int LIMIT = 5;
  private static final Pattern TOKEN = Pattern.compile("/verify-email\\?token=([\\w-]+)");

  @Inject AuthService authService;
  @Inject AuthTokenRepository authTokenRepository;
  @Inject UserRepository userRepository;
  @Inject PedalonsQueryContext queryContext;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject UserTransaction userTransaction;
  @Inject MockMailbox mailbox;

  private Domain domain;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    mailbox.clear();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser(EMAIL, "Change Race");
  }

  /** One request left in the window: two concurrent ones, to two addresses, must not both pass. */
  @Test
  void concurrentRequests_doNotExceedTheAccountLimit() throws Exception {
    for (int i = 1; i < LIMIT; i++) {
      String address = "change-race-" + i + "@example.com";
      inRequest(() -> authService.requestEmailChange(address));
    }
    assertEquals(LIMIT - 1, changeRows(""), "setup: requests issued sequentially");

    whileRequestIsUncommitted(
        "change-race-a@example.com",
        () -> authService.requestEmailChange("change-race-b@example.com"));

    assertEquals(LIMIT, changeRows(""));
    assertEquals(0, mailbox.getMailsSentTo("change-race-b@example.com").size());
  }

  /** The newest request wins even when the two overlap (docs/LEDGER_*.md SEC-41). */
  @Test
  void concurrentRequests_leaveOneLiveLink() throws Exception {
    whileRequestIsUncommitted(
        "change-race-a@example.com",
        () -> authService.requestEmailChange("change-race-b@example.com"));

    assertEquals(2, changeRows(""));
    assertEquals(1, changeRows(" and usedAt is null"));
  }

  /** A link followed while a newer request spends it is refused, without a deadlock. */
  @Test
  void confirmingALinkANewerRequestSpends_isRefused() throws Exception {
    inRequest(() -> authService.requestEmailChange("change-race-old@example.com"));
    Matcher link =
        TOKEN.matcher(mailbox.getMailsSentTo("change-race-old@example.com").getLast().getText());
    assertTrue(link.find(), "no link in the mail");
    String oldToken = link.group(1);

    AtomicReference<ErrorCode> refusal = new AtomicReference<>();
    whileRequestIsUncommitted(
        "change-race-a@example.com",
        () -> {
          try {
            authService.confirmEmailChange(oldToken);
          } catch (PedalonsException e) {
            refusal.set(e.getErrorCode());
          }
        });

    assertEquals(ErrorCode.TOKEN_INVALID, refusal.get());
    assertEquals(1, userRepository.count("email", EMAIL));
    assertEquals(1, changeRows(" and usedAt is null"));
  }

  /** Runs {@code b} while a request to {@code addressA} is flushed but not committed. */
  private void whileRequestIsUncommitted(String addressA, Runnable b) throws Exception {
    CountDownLatch aIssuedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(() -> {
              try {
                userTransaction.begin();
                try {
                  // requestEmailChange joins this transaction (QuarkusTransaction.joiningExisting).
                  authService.requestEmailChange(addressA);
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

  private long changeRows(String filter) {
    return authTokenRepository.count(
        "user.id = ?1 and tokenType = ?2" + filter, user.getId(), AuthTokenType.EMAIL_CHANGE);
  }

  /** Runs {@code body} in a request context of its own, as the member. */
  private void inRequest(Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    var outer = requestContext.getStateIfActive();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      queryContext.setUserForTest(user);
      body.run();
    } finally {
      requestContext.terminate();
      if (outer != null) {
        requestContext.activate(outer);
      }
    }
  }
}
