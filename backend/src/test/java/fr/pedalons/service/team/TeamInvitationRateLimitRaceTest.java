package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamInvitation;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.teams.request.CreateInvitationRequest;
import fr.pedalons.enums.InvitationStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.repository.team.TeamInvitationRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/**
 * The invitation quotas are counted one invitation after the other (docs/LEDGER_*.md SEC-55). Same
 * staging as {@code AdContactRateLimitRaceTest}: A's invitation joins a transaction the test holds
 * open, B runs meanwhile, then A commits. The teams are unlocked: on a free one the member cap locks
 * the team row and would hide the race.
 */
@QuarkusTest
class TeamInvitationRateLimitRaceTest extends AbstractBaseTest {

  private static final int INVITER_LIMIT = 20;
  private static final int TEAM_LIMIT = 50;
  private static final int ADDRESS_LIMIT = 5;
  private static final String INVITEE = "invitee@example.com";

  @Inject TeamInvitationService invitationService;
  @Inject TeamInvitationRepository invitationRepository;
  @Inject NotificationEventRepository eventRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext queryContext;
  @Inject UserTransaction userTransaction;
  @Inject MockMailbox mailbox;

  private Domain domain;
  private User admin;
  private User otherAdmin;
  private User seeder;
  private Team team;
  private Team otherTeam;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    otherAdmin = dataService.createUser("other-admin@example.com", "Other Admin");
    seeder = dataService.createUser("seeder@example.com", "Seeder");
    team = unlockedTeam("Test Team", "test-team");
    otherTeam = unlockedTeam("Other Team", "other-team");
    mailbox.clear();
  }

  /** One invitation left to the inviter, asked for in two teams at once. */
  @Test
  void concurrentInvitations_doNotExceedTheInviterLimit() throws Exception {
    seed(team, admin, INVITER_LIMIT - 1);

    ErrorCode refusal = race(admin, team, "a@example.com", admin, otherTeam, "b@example.com");

    assertEquals(ErrorCode.TEAM_INVITE_RATE_LIMITED, refusal);
    assertEquals(
        INVITER_LIMIT,
        committed(() -> invitationRepository.countRecentByCreator(admin.getId(), 60)));
  }

  /** One invitation left to the team, asked for by two of its administrators at once. */
  @Test
  void concurrentInvitations_doNotExceedTheTeamLimit() throws Exception {
    seed(team, seeder, TEAM_LIMIT - 1);

    ErrorCode refusal = race(admin, team, "a@example.com", otherAdmin, team, "b@example.com");

    assertEquals(ErrorCode.TEAM_INVITE_RATE_LIMITED, refusal);
    assertEquals(
        TEAM_LIMIT, committed(() -> invitationRepository.countRecentByTeam(team.getId(), 60)));
  }

  /** The cap of the address stays silent: the second invitation exists, its mail does not leave. */
  @Test
  void concurrentInvitations_doNotExceedTheAddressLimit() throws Exception {
    Team seedTeam = unlockedTeam("Seed Team", "seed-team");
    for (int i = 1; i < ADDRESS_LIMIT; i++) {
      dataService.createPendingInvitation(seedTeam, seeder, INVITEE);
    }

    ErrorCode refusal = race(admin, team, INVITEE, otherAdmin, otherTeam, INVITEE);

    assertNull(refusal);
    assertEquals(1, mailbox.getMailsSentTo(INVITEE).size());
    assertEquals(
        ADDRESS_LIMIT + 1,
        committed(() -> invitationRepository.countRecentByEmail(domain.getId(), INVITEE, 60)));
  }

  /**
   * The mail leaves once the invitation is committed, never under the locks, and a mail that does
   * not leave takes the invitation back and restores the one it replaced.
   */
  @Test
  void aFailedDelivery_happensOutsideTheTransactionAndLeavesNothingBehind() {
    dataService.createPendingInvitation(team, admin, INVITEE);
    Long previousId = committed(() -> invitationsTo(INVITEE).getFirst().getId());
    AtomicReference<Boolean> inTransaction = new AtomicReference<>();
    AtomicReference<Integer> recordedAtSend = new AtomicReference<>();
    TeamInvitationEmailService failing = Mockito.mock(TeamInvitationEmailService.class);
    doAnswer(
            call -> {
              inTransaction.set(QuarkusTransaction.isActive());
              recordedAtSend.set(committed(() -> invitationsTo(INVITEE).size()));
              throw new IllegalStateException("relay down");
            })
        .when(failing)
        .sendInvitation(any(), any(), any());
    QuarkusMock.installMockForType(failing, TeamInvitationEmailService.class);

    AtomicReference<ErrorCode> refusal = new AtomicReference<>();
    inRequest(admin, () -> refusal.set(inviteRefusal(team, INVITEE)));

    assertEquals(ErrorCode.TEAM_INVITE_DELIVERY_FAILED, refusal.get());
    assertEquals(false, inTransaction.get());
    assertEquals(2, recordedAtSend.get());
    List<TeamInvitation> left = committed(() -> invitationsTo(INVITEE));
    assertEquals(1, left.size());
    assertEquals(previousId, left.getFirst().getId());
    assertEquals(InvitationStatus.PENDING, left.getFirst().getStatus());
    assertNull(left.getFirst().getRevokedAt());
    assertEquals(
        0, committed(() -> eventRepository.count("type", NotificationType.TEAM_INVITATION)));
  }

  private Team unlockedTeam(String name, String slug) {
    Team created = dataService.createTeam(admin, name, slug, Visibility.PUBLIC);
    dataService.addUserToTeam(otherAdmin, created, TeamRole.ADMIN);
    dataService.setTeamTier(created, TeamTier.UNLOCKED);
    return created;
  }

  private void seed(Team in, User inviter, int count) {
    for (int i = 0; i < count; i++) {
      dataService.createPendingInvitation(in, inviter, "seed-" + i + "@example.com");
    }
  }

  private List<TeamInvitation> invitationsTo(String email) {
    return invitationRepository.list("email", email);
  }

  /**
   * Sends B's invitation while A's is uncommitted, then commits A's: B shares one of A's quotas, so
   * it must wait.
   *
   * @return the error code that refused B's invitation, null if it went through
   */
  private ErrorCode race(User a, Team teamA, String emailA, User b, Team teamB, String emailB)
      throws Exception {
    CountDownLatch aRecordedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> first =
        CompletableFuture.runAsync(() ->
            inRequest(
                a,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      // invite joins this transaction (QuarkusTransaction.joiningExisting).
                      assertNull(inviteRefusal(teamA, emailA));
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

    assertTrue(aRecordedUncommitted.await(30, TimeUnit.SECONDS), "A's invitation did not run");
    if (first.isDone()) {
      first.get(); // surfaces A's own failure before the race is staged
    }

    CompletableFuture<ErrorCode> second =
        CompletableFuture.supplyAsync(() -> {
          AtomicReference<ErrorCode> refusal = new AtomicReference<>();
          inRequest(b, () -> refusal.set(inviteRefusal(teamB, emailB)));
          return refusal.get();
        });
    boolean waited = false;
    try {
      second.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException whileAHoldsTheLock) {
      waited = true;
    } finally {
      releaseA.countDown();
    }
    first.get(30, TimeUnit.SECONDS);
    ErrorCode refusal = second.get(30, TimeUnit.SECONDS);
    assertTrue(waited, "B waits for A");
    return refusal;
  }

  private ErrorCode inviteRefusal(Team in, String email) {
    try {
      invitationService.invite(in.getSlug(), new CreateInvitationRequest(email, null));
      return null;
    } catch (PedalonsException e) {
      return e.getErrorCode();
    }
  }

  /** Read in a transaction of its own: what is committed, whatever the caller's session holds. */
  private static <T> T committed(java.util.concurrent.Callable<T> read) {
    return QuarkusTransaction.requiringNew().call(read);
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
