package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.dto.auth.request.RegisterRequest;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Regression (docs/LEDGER_*.md SEC-59): a sign-up has no account row to lock, so the count, the
 * invalidation and the insert of {@code createPendingRegistration} were a check-then-act that
 * concurrent requests each passed blind to the others' uncommitted links, past the limit of three.
 * They are serialised on the address now.
 */
@QuarkusTest
class RegisterRateLimitRaceTest extends AbstractBaseTest {

  private static final String EMAIL = "register-race@example.com";
  private static final int REQUESTS = 12;

  @Inject AuthService authService;
  @Inject AuthTokenRepository authTokenRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject MockMailbox mailbox;

  private Domain domain;
  private ExecutorService executor;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    mailbox.clear();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    executor = Executors.newFixedThreadPool(REQUESTS);
  }

  @AfterEach
  void tearDown() {
    executor.shutdownNow();
  }

  @Test
  void concurrentSignUps_stayWithinTheLimit() throws Exception {
    signUpAllAtOnce();

    assertEquals(3, mailbox.getMailsSentTo(EMAIL).size(), "no more mails than the limit");
    assertEquals(1, liveLinks(), "the last link is the only live one");
  }

  /** The holder of a taken address is written to within the same limit (SEC-64). */
  @Test
  void concurrentSignUpsWithATakenAddress_stayWithinTheLimit() throws Exception {
    dataService.createVerifiedUser(EMAIL, "Already There");

    signUpAllAtOnce();

    assertEquals(3, mailbox.getMailsSentTo(EMAIL).size(), "no more mails than the limit");
    assertEquals(0, liveLinks(), "no link was sent, none may live");
  }

  private void signUpAllAtOnce() throws Exception {
    CountDownLatch go = new CountDownLatch(1);
    List<Future<?>> requests = new ArrayList<>();
    for (int i = 0; i < REQUESTS; i++) {
      requests.add(
          executor.submit(() -> {
            go.await();
            ManagedContext requestContext = Arc.container().requestContext();
            requestContext.activate();
            try {
              domainResolver.setDomainForTest(domain);
              authService.register(new RegisterRequest(EMAIL, "Race Target", true, null));
            } finally {
              requestContext.terminate();
            }
            return null;
          }));
    }
    go.countDown();
    for (Future<?> request : requests) {
      request.get(60, TimeUnit.SECONDS);
    }
  }

  private long liveLinks() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            authTokenRepository.count(
                "email = ?1 and tokenType = ?2 and domainId = ?3 and usedAt is null",
                EMAIL,
                AuthTokenType.EMAIL_VERIFICATION,
                domain.getId()));
  }
}
