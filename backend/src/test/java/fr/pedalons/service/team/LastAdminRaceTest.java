package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.user.UserService;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.UserTransaction;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A team keeps an admin when two of them go at once (docs/LEDGER_*.md API-318): counting then
 * writing without the team's lock, each would still count the other. Same staging as {@code
 * AdContactRateLimitRaceTest}: A's request joins a transaction the test holds open, B runs
 * meanwhile, then A commits.
 */
@QuarkusTest
class LastAdminRaceTest extends AbstractBaseTest {

  @Inject TeamMembershipService membershipService;
  @Inject UserService userService;
  @Inject UserTeamRepository userTeamRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext queryContext;
  @Inject UserTransaction userTransaction;

  private Domain domain;
  private Team team;
  private User first;
  private User second;
  private User member;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    first = dataService.createVerifiedUser("first-admin@example.com", "First");
    team = dataService.createTeam(first, "Test Team", "test-team", Visibility.PUBLIC);
    second = dataService.createVerifiedUser("second-admin@example.com", "Second");
    dataService.addUserToTeam(second, team, TeamRole.ADMIN);
    member = dataService.createVerifiedUser("plain-member@example.com", "Member");
    dataService.addUserToTeam(member, team, TeamRole.MEMBER);
  }

  @Test
  void twoAdminsLeavingAtOnce_keepOne() throws Exception {
    ErrorCode refusal = whileUncommitted(first, this::leave, second, this::leave, true);

    assertEquals(ErrorCode.LAST_ADMIN, refusal);
    assertEquals(1, admins());
  }

  @Test
  void twoAdminsDemotingEachOther_keepOne() throws Exception {
    ErrorCode refusal =
        whileUncommitted(first, () -> demote(second), second, () -> demote(first), true);

    assertEquals(ErrorCode.LAST_ADMIN, refusal);
    assertEquals(1, admins());
  }

  @Test
  void erasureWhileTheOtherAdminLeaves_isRefused() throws Exception {
    ErrorCode refusal =
        whileUncommitted(first, this::leave, second, () -> userService.deleteUser(), true);

    assertEquals(ErrorCode.SOLE_TEAM_ADMIN, refusal);
    assertEquals(1, admins());
  }

  /** The membership read before the wait is gone after it: a 404, not a failed write. */
  @Test
  void anAdminRemovedWhileLeaving_isNotFound() {
    ExecutionException failure =
        assertThrows(
            ExecutionException.class,
            () ->
                whileUncommitted(
                    first,
                    () -> membershipService.removeMember(team.getSlug(), second.getId()),
                    second,
                    this::leave,
                    true));

    assertInstanceOf(EntityNotFoundException.class, failure.getCause());
    assertEquals(1, admins());
  }

  @Test
  void aPlainMemberLeaving_doesNotWait() throws Exception {
    ErrorCode refusal = whileUncommitted(first, this::leave, member, this::leave, false);

    assertNull(refusal);
    assertEquals(1, admins());
  }

  private void leave() {
    membershipService.leaveTeam(team.getSlug());
  }

  private void demote(User target) {
    membershipService.updateMemberRole(team.getSlug(), target.getId(), TeamRole.MEMBER);
  }

  /**
   * Runs {@code actionB} as {@code userB} while {@code actionA} of {@code userA} is flushed but not
   * committed, then commits the latter.
   *
   * @param waits whether B is expected to wait for A's commit
   * @return the error code that refused B, null if it went through
   */
  private ErrorCode whileUncommitted(
      User userA, Runnable actionA, User userB, Runnable actionB, boolean waits) throws Exception {
    CountDownLatch aWrittenUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                userA,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      actionA.run(); // @Transactional: joins this transaction
                      userTeamRepository.flush();
                      aWrittenUncommitted.countDown();
                      assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                      userTransaction.commit();
                    } catch (Throwable t) {
                      userTransaction.rollback();
                      throw t;
                    }
                  } catch (Throwable t) {
                    throw new RuntimeException(t);
                  } finally {
                    aWrittenUncommitted.countDown();
                  }
                }));

    assertTrue(aWrittenUncommitted.await(30, TimeUnit.SECONDS), "A did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure before the race is staged
    }

    CompletableFuture<ErrorCode> b =
        CompletableFuture.supplyAsync(() -> {
          AtomicReference<ErrorCode> refusal = new AtomicReference<>();
          inRequest(
              userB,
              () -> {
                try {
                  actionB.run();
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
    assertEquals(waits, waited);
    return b.get(30, TimeUnit.SECONDS);
  }

  /** Read in a transaction of its own: what is committed, whatever the caller's session holds. */
  private long admins() {
    return QuarkusTransaction.requiringNew()
        .call(() -> userTeamRepository.countAdminsByTeam(team.getId()));
  }

  /** Runs {@code body} in a request context of its own, as {@code user}. */
  private void inRequest(User user, Runnable body) {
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
