package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.teams.request.TeamRequest;
import fr.pedalons.enums.JoinRequestStatus;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Requests to join racing each other (docs/LEDGER_*.md API-341): the team row lock serialises them.
 * {@link TransactionRace} fails when the second gets through without waiting.
 */
@QuarkusTest
class TeamJoinRequestRaceTest extends AbstractBaseTest {

  @Inject TeamJoinRequestService joinRequestService;
  @Inject TeamService teamService;
  @Inject NotificationTestData notifications;
  @Inject TransactionRace race;
  @Inject UserTeamRepository userTeamRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;

  private Domain domain;
  private User admin;
  private Team team;
  private User askerA;
  private User askerB;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    askerA = dataService.createUser("asker-a@example.com", "Asker A");
    askerB = dataService.createUser("asker-b@example.com", "Asker B");
    dataService.setTeamJoinable(team, false);
  }

  @Test
  void aDoubleTap_makesOneRequest() throws Exception {
    race.run(
        domain,
        askerA,
        () -> joinRequestService.request(team.getSlug(), null),
        askerA,
        () -> joinRequestService.request(team.getSlug(), null));

    assertEquals(1, dataService.joinRequests(team).size());
  }

  @Test
  void aRequestWaitsForTheTeamTurningPrivate_andFindsNoTeam() {
    assertThrows(
        NotFoundException.class,
        () ->
            race.run(
                domain,
                admin,
                () -> teamService.updateTeam(team.getSlug(), turningPrivate()),
                askerA,
                () -> joinRequestService.request(team.getSlug(), null)));

    assertTrue(dataService.joinRequests(team).isEmpty());
  }

  @Test
  void turningPrivateWaitsForARequest_andDropsIt() throws Exception {
    race.run(
        domain,
        askerA,
        () -> joinRequestService.request(team.getSlug(), null),
        admin,
        () -> teamService.updateTeam(team.getSlug(), turningPrivate()));

    assertTrue(dataService.joinRequests(team).isEmpty());
    assertEquals(0, notifications.notificationCount());
  }

  private static TeamRequest turningPrivate() {
    return new TeamRequest(
        "Test Team",
        MediaDto.builder().build(),
        Visibility.TEAM,
        false,
        true,
        true,
        true,
        true,
        false,
        null,
        null,
        null);
  }

  @Test
  void twoAcceptancesForTheLastPlace_letOnlyOneIn() throws Exception {
    // The admin plus 23: one place left under the free cap of 25.
    dataService.addFillerMembers(team, "filler", 23);
    String a = TsidUtils.toString(dataService.createJoinRequest(team, askerA, null));
    String b = TsidUtils.toString(dataService.createJoinRequest(team, askerB, null));

    PedalonsException refusal =
        assertThrows(
            PedalonsException.class,
            () ->
                race.run(
                    domain,
                    admin,
                    () -> joinRequestService.accept(team.getSlug(), a),
                    admin,
                    () -> joinRequestService.accept(team.getSlug(), b)));

    assertEquals(ErrorCode.TEAM_MEMBER_LIMIT_REACHED, refusal.getErrorCode());
    assertEquals(25, userTeamRepository.countActiveMembers(team.getId()));
    var left = dataService.joinRequests(team);
    assertEquals(1, left.size());
    assertEquals(JoinRequestStatus.PENDING, left.getFirst().status());
  }

  @Test
  void aWithdrawalWaitsForAnAcceptance_andFindsNothing() throws Exception {
    String a = TsidUtils.toString(dataService.createJoinRequest(team, askerA, null));

    race.run(
        domain,
        admin,
        () -> joinRequestService.accept(team.getSlug(), a),
        askerA,
        () -> joinRequestService.withdraw(team.getSlug()));

    assertTrue(userTeamRepository.findByUserAndTeam(askerA.getId(), team.getId()).isPresent());
    assertTrue(dataService.joinRequests(team).isEmpty());
  }

  @Test
  void anAcceptanceWaitsForAWithdrawal_andIsRefused() throws Exception {
    String a = TsidUtils.toString(dataService.createJoinRequest(team, askerA, null));

    PedalonsException refusal =
        assertThrows(
            PedalonsException.class,
            () ->
                race.run(
                    domain,
                    askerA,
                    () -> joinRequestService.withdraw(team.getSlug()),
                    admin,
                    () -> joinRequestService.accept(team.getSlug(), a)));

    assertEquals(ErrorCode.TEAM_JOIN_REQUEST_CLOSED, refusal.getErrorCode());
    assertTrue(userTeamRepository.findByUserAndTeam(askerA.getId(), team.getId()).isEmpty());
  }
}
