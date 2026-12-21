package fr.pedalons.service.feedback;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.ClientPlatform;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.repository.feedback.ErrorOccurrenceRepository;
import fr.pedalons.repository.feedback.FeedbackReportRepository;
import fr.pedalons.service.security.ClientAddress;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/**
 * The feedback quotas are counted one report after the other (docs/LEDGER_*.md SEC-55). Same staging
 * as {@code AdContactRateLimitRaceTest}: A's report joins a transaction the test holds open, B runs
 * meanwhile, then A commits.
 */
@QuarkusTest
class FeedbackRateLimitRaceTest extends AbstractBaseTest {

  private static final int REPORT_LIMIT = 5;
  private static final int ERROR_LIMIT = 20;
  private static final int VISITOR_REPORT_LIMIT = 20;

  @Inject FeedbackService feedbackService;
  @Inject FeedbackReportRepository reportRepository;
  @Inject ErrorOccurrenceRepository occurrenceRepository;
  @Inject VisitorFeedbackGuard visitorGuard;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext queryContext;
  @Inject UserTransaction userTransaction;

  private Domain domain;
  private User member;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    visitorGuard.clear();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    member = dataService.createVerifiedUser("reporter@example.com", "Reporter");
    // Every visitor's request comes from an address of its own: only the site's cap is left.
    AtomicInteger addresses = new AtomicInteger();
    ClientAddress clientAddress = Mockito.mock(ClientAddress.class);
    Mockito.when(clientAddress.counterKey()).thenAnswer(call -> "4:" + addresses.incrementAndGet());
    QuarkusMock.installMockForType(clientAddress, ClientAddress.class);
  }

  @Test
  void concurrentReports_doNotExceedTheMemberLimit() throws Exception {
    for (int i = 1; i < REPORT_LIMIT; i++) {
      inRequest(member, this::report);
    }

    ErrorCode refusal = race(member, this::report, this::report);

    assertEquals(ErrorCode.FEEDBACK_RATE_LIMITED, refusal);
    assertEquals(REPORT_LIMIT, committed(reportRepository::count));
  }

  /** Past the quota an error is dropped without a word. */
  @Test
  void concurrentErrors_doNotExceedTheMemberLimit() throws Exception {
    for (int i = 1; i < ERROR_LIMIT; i++) {
      inRequest(member, () -> error("TypeError"));
    }

    ErrorCode refusal = race(member, () -> error("RangeError"), () -> error("SyntaxError"));

    assertNull(refusal);
    assertEquals(ERROR_LIMIT, committed(occurrenceRepository::count));
  }

  @Test
  void concurrentVisitorReports_doNotExceedTheDomainLimit() throws Exception {
    for (int i = 1; i < VISITOR_REPORT_LIMIT; i++) {
      inRequest(null, this::report);
    }

    ErrorCode refusal = race(null, this::report, this::report);

    assertEquals(ErrorCode.FEEDBACK_RATE_LIMITED, refusal);
    assertEquals(VISITOR_REPORT_LIMIT, committed(reportRepository::count));
  }

  private void report() {
    feedbackService.submit(
        new FeedbackRequest(
            FeedbackKind.BUG, "La page de la sortie reste blanche", context(), null, null));
  }

  private void error(String type) {
    feedbackService.reportError(
        new ErrorReportRequest(context(), new ClientErrorDto(type, "boom", null), null));
  }

  private static ClientContextDto context() {
    return new ClientContextDto(
        ClientPlatform.WEB, "abc123", null, null, null, null, "/", "fr", "Europe/Paris", null);
  }

  /**
   * Runs {@code second} while {@code first} is uncommitted, then commits the latter; both as {@code
   * user}, or without a session. {@code second} must wait.
   *
   * @return the error code that refused {@code second}, null if it was not refused
   */
  private ErrorCode race(@Nullable User user, Runnable first, Runnable second) throws Exception {
    CountDownLatch aRecordedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                user,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      first.run(); // joins this transaction (@Transactional)
                      reportRepository.flush(); // the insert reaches the database
                      aRecordedUncommitted.countDown();
                      assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                      userTransaction.commit();
                    } catch (Throwable t) {
                      userTransaction.rollback();
                      throw t;
                    }
                  } catch (Throwable t) {
                    throw new RuntimeException(t);
                  } finally {
                    aRecordedUncommitted.countDown();
                  }
                }));

    assertTrue(aRecordedUncommitted.await(30, TimeUnit.SECONDS), "A's report did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure before the race is staged
    }

    CompletableFuture<ErrorCode> b =
        CompletableFuture.supplyAsync(() -> {
          AtomicReference<ErrorCode> refusal = new AtomicReference<>();
          inRequest(
              user,
              () -> {
                try {
                  second.run();
                } catch (PedalonsException e) {
                  refusal.set(e.getErrorCode());
                }
              });
          return refusal.get();
        });
    boolean waited = false;
    try {
      b.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException whileAHoldsTheLock) {
      waited = true;
    } finally {
      releaseA.countDown();
    }
    a.get(30, TimeUnit.SECONDS);
    ErrorCode refusal = b.get(30, TimeUnit.SECONDS);
    assertTrue(waited, "the second report waits for the first");
    return refusal;
  }

  private static long committed(java.util.concurrent.Callable<Long> read) {
    return QuarkusTransaction.requiringNew().call(read);
  }

  /** Runs {@code body} in a request context of its own, as {@code user}. */
  private void inRequest(@Nullable User user, Runnable body) {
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
