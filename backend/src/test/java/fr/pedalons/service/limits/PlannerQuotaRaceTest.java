package fr.pedalons.service.limits;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two saves racing for the last of a free team's monthly planner saves (docs/LEDGER_*.md BILL-10,
 * API-226).
 *
 * <p>{@link PlannerQuota#recordTeamSave} counts the month's rows then inserts one: without the
 * advisory lock it takes first, two saves of a team at 19 of 20 both count 19 and both commit —
 * nothing else serialises them, the journal has no unique key. The interleaving is driven as in
 * {@code TeamMemberLimitRaceTest}: A's save runs inside a transaction kept open while B saves. With
 * the lock, B waits for A's commit, then counts 20 and is refused.
 */
@QuarkusTest
class PlannerQuotaRaceTest extends AbstractBaseTest {

  /** The free plan's team quota, as {@code PlanLimits} reads it. */
  private static final int QUOTA = 20;

  @Inject PlannerQuota plannerQuota;
  @Inject PlanLimits planLimits;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject DomainResolver domainResolver;
  @Inject UserTransaction userTransaction;

  private Domain domain;
  private Team team;
  private User saverA;
  private User saverB;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    saverA = dataService.createUser("saver-a@example.com", "Saver A");
    team = dataService.createTeam(saverA, "Test Team", "test-team", Visibility.PUBLIC);
    saverB = dataService.createUser("saver-b@example.com", "Saver B");
    assertEquals(QUOTA, planLimits.forTeam(team).plannerMonthly());
    // 19 of 20 this month: one save left.
    dataService.addPlannerSaves(saverA, team, QUOTA - 1, Instant.now().minusSeconds(60));
  }

  @Test
  void concurrentSavesForTheLastOfTheQuota_letOnlyOneCount() throws Exception {
    CountDownLatch aSavedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    // Transaction A: takes the last save, then holds the transaction open.
    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                saverA,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      plannerQuota.recordTeamSave(team, null);
                      aSavedUncommitted.countDown();
                      assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                      userTransaction.commit();
                    } catch (Throwable t) {
                      userTransaction.rollback();
                      throw t;
                    }
                  } catch (Throwable t) {
                    throw new RuntimeException(t);
                  } finally {
                    aSavedUncommitted.countDown();
                  }
                }));

    assertTrue(aSavedUncommitted.await(30, TimeUnit.SECONDS), "A's save did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure, if any, before the race is staged
    }

    // Transaction B: another save for the team while A is still uncommitted (the quota does not
    // look at who saves: membership is checked before it, by the planner access).
    AtomicReference<ErrorCode> bRefusal = new AtomicReference<>();
    CompletableFuture<Void> b =
        CompletableFuture.runAsync(() ->
            inRequest(
                saverB,
                () -> {
                  try {
                    QuarkusTransaction.requiringNew()
                        .run(() -> plannerQuota.recordTeamSave(team, null));
                  } catch (PedalonsException e) {
                    bRefusal.set(e.getErrorCode());
                  }
                }));

    // Without the lock B completes at once; with it B waits for A. Let A commit either way.
    try {
      b.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException expectedWhileLocked) {
      // B is waiting on the advisory lock.
    }
    releaseA.countDown();
    a.get(30, TimeUnit.SECONDS);
    b.get(30, TimeUnit.SECONDS);

    assertEquals(ErrorCode.PLANNER_QUOTA_REACHED, bRefusal.get());
    assertEquals(QUOTA, dataService.countPlannerSaves(team, saverA));
  }

  /** Runs {@code body} on this thread in a fresh request context, as {@code user}. */
  private void inRequest(User user, Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      pedalonsContext.setUserForTest(user);
      body.run();
    } finally {
      requestContext.terminate();
    }
  }
}
