package fr.pedalons.service.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.users.request.UserPreferencesRequest;
import fr.pedalons.enums.ThemePreference;
import fr.pedalons.enums.UnitSystem;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two preference saves of the same account at once (docs/LEDGER_*.md API-302). Each carries only the
 * setting it changes, so both must apply. Before the fix both read the same version of {@code User}
 * and the second failed on its {@code @Version}, a 500. Same staging as {@code
 * OAuthClientDeletionRaceTest}: the first save joins a transaction the test holds open, the second
 * runs meanwhile in its own thread (and waits on the account's row), then the first commits.
 */
@QuarkusTest
class UserPreferencesConcurrentSaveRaceTest extends AbstractBaseTest {

  @Inject UserService userService;
  @Inject UserRepository userRepository;
  @Inject PedalonsQueryContext context;
  @Inject DomainResolver domainResolver;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject UserTransaction userTransaction;

  // No bearer token: the profile returned names no session, there is none to read.
  @InjectMock SecurityIdentity securityIdentity;

  private Domain domain;
  private User user;
  // Threads made by the test's thread inherit Quarkus's class loader; the common pool's do not,
  // and the config beans a save reaches fail to build there.
  private ExecutorService executor;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("prefs@example.com", "Prefs");
    executor = Executors.newFixedThreadPool(2);
  }

  @AfterEach
  void tearDown() {
    executor.shutdownNow();
  }

  @Test
  void twoSavesAtOnce_bothApply_withoutAFailure() throws Exception {
    firstHoldsThenSecondRuns(
        () ->
            userService.updatePreferences(
                UserPreferencesRequest.builder().theme(ThemePreference.DARK).build()),
        () ->
            userService.updatePreferences(
                UserPreferencesRequest.builder()
                    .unitSystem(UnitSystem.IMPERIAL)
                    .language("en")
                    .build()));

    User saved =
        QuarkusTransaction.requiringNew().call(() -> userRepository.findById(user.getId()));
    assertEquals(ThemePreference.DARK, saved.getTheme());
    assertEquals(UnitSystem.IMPERIAL, saved.getUnitSystem());
    assertEquals("en", saved.getLanguage());
  }

  private void firstHoldsThenSecondRuns(Runnable first, Runnable second) throws Exception {
    CountDownLatch firstDone = new CountDownLatch(1);
    CountDownLatch releaseFirst = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(
            () ->
                inRequest(() -> {
                  try {
                    userTransaction.begin();
                    try {
                      first.run();
                      userRepository.flush();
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
                }),
            executor);

    assertTrue(firstDone.await(30, TimeUnit.SECONDS), "the first save did not run");
    if (a.isDone()) {
      a.get(); // surfaces its own failure before the race is staged
    }

    CompletableFuture<Void> running = CompletableFuture.runAsync(() -> inRequest(second), executor);
    // The second waits on the account's row; let the first commit either way.
    try {
      running.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException expectedWhileTheFirstHoldsTheLock) {
      // waiting for the first
    }
    releaseFirst.countDown();
    a.get(30, TimeUnit.SECONDS);
    running.get(30, TimeUnit.SECONDS);
  }

  /** Runs {@code body} in a request context of its own, signed in as the test's user. */
  private void inRequest(Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    var outer = requestContext.getStateIfActive();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      context.setUserForTest(user);
      body.run();
    } finally {
      requestContext.terminate();
      if (outer != null) {
        requestContext.activate(outer);
      }
    }
  }
}
