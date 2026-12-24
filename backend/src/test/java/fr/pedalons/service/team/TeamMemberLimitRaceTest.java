package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.team.TeamInvitationRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.ClientAddress;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.test.junit.QuarkusMock;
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
import org.mockito.Mockito;

/**
 * Two arrivals racing for the last place of a free team (docs/LEDGER_*.md BILL-10): two joins, and
 * a join against an accepted invitation (docs/LEDGER_*.md API-226).
 *
 * <p>Counting then inserting, without a lock, lets both see 24 of 25 and both commit: nothing else
 * serialises them, the (user, team) unique index does not fire for two different users. The
 * interleaving is driven explicitly, as in {@code RideGroupCapacityRaceTest}: A's join runs inside
 * an open transaction kept uncommitted while B joins. With the team row locked before the count, B
 * waits for A's commit, then counts 25 and is refused.
 */
@QuarkusTest
class TeamMemberLimitRaceTest extends AbstractBaseTest {

  @Inject TeamMembershipService membershipService;
  @Inject TeamInvitationService invitationService;
  @Inject TeamInviteLinkService inviteLinkService;
  @Inject TeamInvitationRepository teamInvitationRepository;
  @Inject UserTeamRepository userTeamRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject DomainResolver domainResolver;
  @Inject UserTransaction userTransaction;

  private Domain domain;
  private User admin;
  private Team team;
  private User joinerA;
  private User joinerB;
  private User invitee;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    dataService.setTeamJoinable(team, true);
    // The admin plus 23: one place left under the free cap of 25.
    dataService.addFillerMembers(team, "filler", 23);
    joinerA = dataService.createUser("joiner-a@example.com", "Joiner A");
    joinerB = dataService.createUser("joiner-b@example.com", "Joiner B");
    invitee = dataService.createVerifiedUser("invitee@example.com", "Invitee");
    // An unusable link counts against the caller's address, and there is no HTTP request here.
    ClientAddress clientAddress = Mockito.mock(ClientAddress.class);
    Mockito.when(clientAddress.counterKey()).thenReturn("4:c0000201");
    QuarkusMock.installMockForType(clientAddress, ClientAddress.class);
  }

  /** docs/LEDGER_*.md API-340: the invitation link locks the same team row. Both orders. */
  @Test
  void aJoinByLinkThenAConcurrentJoin_letOnlyTheFirstIn() throws Exception {
    String token = liveLink();

    ErrorCode refusal =
        raceForTheLastPlace(
            joinerA,
            () -> inviteLinkService.join(token),
            joinerB,
            () -> membershipService.joinTeam(team.getSlug()));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal);
    assertOnlyIn(joinerA, joinerB);
  }

  @Test
  void aJoinThenAConcurrentJoinByLink_letOnlyTheFirstIn() throws Exception {
    String token = liveLink();

    ErrorCode refusal =
        raceForTheLastPlace(
            joinerA,
            () -> membershipService.joinTeam(team.getSlug()),
            joinerB,
            () -> inviteLinkService.join(token));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal);
    assertOnlyIn(joinerA, joinerB);
  }

  /** A double click: one membership, and no unique key violation. */
  @Test
  void theSamePersonJoiningTwiceByLink_getsOneMembership() throws Exception {
    String token = liveLink();

    ErrorCode refusal =
        raceForTheLastPlace(
            joinerA,
            () -> inviteLinkService.join(token),
            joinerA,
            () -> inviteLinkService.join(token));

    assertNull(refusal);
    assertEquals(25, userTeamRepository.countActiveMembers(team.getId()));
  }

  @Test
  void aRevocationCommittedWhileAJoinWaits_refusesIt() throws Exception {
    String token = liveLink();

    ErrorCode refusal =
        raceForTheLastPlace(
            admin,
            () -> inviteLinkService.revoke(team.getSlug()),
            joinerA,
            () -> inviteLinkService.join(token));

    assertEquals(ErrorCode.TEAM_INVITE_INVALID, refusal);
    assertTrue(userTeamRepository.findByUserAndTeam(joinerA.getId(), team.getId()).isEmpty());
  }

  private String liveLink() {
    return dataService.createInviteLink(team, admin, Instant.now().plusSeconds(3600));
  }

  @Test
  void concurrentJoinsForTheLastPlace_letOnlyOneIn() throws Exception {
    ErrorCode refusal =
        raceForTheLastPlace(
            joinerA,
            () -> membershipService.joinTeam(team.getSlug()),
            joinerB,
            () -> membershipService.joinTeam(team.getSlug()));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal);
    assertOnlyIn(joinerA, joinerB);
  }

  /**
   * An accepted invitation and a join racing for the last place (docs/LEDGER_*.md API-226): the two
   * ways in lock the same team row, so whichever comes second counts 25. Both orders.
   */
  @Test
  void anAcceptedInvitationThenAConcurrentJoin_letOnlyTheInviteeIn() throws Exception {
    String token = dataService.createPendingInvitation(team, admin, invitee.getEmail());

    ErrorCode refusal =
        raceForTheLastPlace(
            invitee,
            () -> invitationService.accept(token),
            joinerB,
            () -> membershipService.joinTeam(team.getSlug()));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal);
    assertOnlyIn(invitee, joinerB);
  }

  @Test
  void aJoinThenAConcurrentAcceptedInvitation_letOnlyTheJoinerIn() throws Exception {
    String token = dataService.createPendingInvitation(team, admin, invitee.getEmail());

    ErrorCode refusal =
        raceForTheLastPlace(
            joinerA,
            () -> membershipService.joinTeam(team.getSlug()),
            invitee,
            () -> invitationService.accept(token));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal);
    assertOnlyIn(joinerA, invitee);
    assertTrue(
        teamInvitationRepository
            .findByTokenHash(TokenUtils.hashToken(token))
            .orElseThrow()
            .isPending(),
        "a refused acceptance leaves the invitation pending");
  }

  /**
   * Stages the race: {@code firstBody} runs as {@code first} inside a transaction kept open while
   * {@code secondBody} runs as {@code second} in a transaction of its own; then the first commits.
   *
   * @return the error code that refused the second, null if it got in
   */
  private ErrorCode raceForTheLastPlace(
      User first, Runnable firstBody, User second, Runnable secondBody) throws Exception {
    CountDownLatch aJoinedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    // Transaction A: takes the last place, then holds the transaction open.
    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                first,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      firstBody.run();
                      aJoinedUncommitted.countDown();
                      assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                      userTransaction.commit();
                    } catch (Throwable t) {
                      userTransaction.rollback();
                      throw t;
                    }
                  } catch (Throwable t) {
                    throw new RuntimeException(t);
                  } finally {
                    aJoinedUncommitted.countDown();
                  }
                }));

    assertTrue(aJoinedUncommitted.await(30, TimeUnit.SECONDS), "A's arrival did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure, if any, before the race is staged
    }

    // Transaction B: another arrival while A is still uncommitted.
    AtomicReference<ErrorCode> bRefusal = new AtomicReference<>();
    CompletableFuture<Void> b =
        CompletableFuture.runAsync(() ->
            inRequest(
                second,
                () -> {
                  try {
                    secondBody.run();
                  } catch (PedalonsException e) {
                    bRefusal.set(e.getErrorCode());
                  }
                }));

    // Without the lock B completes at once; with it B waits for A. Let A commit either way.
    try {
      b.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException expectedWhileLocked) {
      // B is waiting on the team row.
    }
    releaseA.countDown();
    a.get(30, TimeUnit.SECONDS);
    b.get(30, TimeUnit.SECONDS);
    return bRefusal.get();
  }

  private void assertOnlyIn(User in, User out) {
    assertEquals(25, userTeamRepository.countActiveMembers(team.getId()));
    assertTrue(userTeamRepository.findByUserAndTeam(in.getId(), team.getId()).isPresent());
    assertTrue(userTeamRepository.findByUserAndTeam(out.getId(), team.getId()).isEmpty());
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
