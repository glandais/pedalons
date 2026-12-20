package fr.pedalons.service.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.team.TeamMembershipService;
import fr.pedalons.service.team.TeamService;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The caller's role remembered by the request (docs/LEDGER_*.md API-177) is never served stale to
 * the request that changed it. Each test stays on <b>one</b> request context — the test method's —
 * reads the role first so that it is remembered, writes through the service, and reads again: it
 * fails if the write forgets to call {@link PedalonsQueryContext#invalidateTeamRoles()}.
 */
@QuarkusTest
class CallerRoleMemoTest extends AbstractBaseTest {

  @Inject PedalonsQueryContext queryContext;
  @Inject DomainResolver domainResolver;
  @Inject TeamMembershipService membershipService;
  @Inject TeamService teamService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  private Team team;
  private User admin;
  private User other;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    dataService.setTeamJoinable(team, true);
    other = dataService.createUser("other@example.com", "Other");
  }

  @Test
  void joiningIsSeenByTheRequestThatJoined() {
    queryContext.setUserForTest(other);
    assertNull(queryContext.teamRole(team.getId()));

    membershipService.joinTeam(team.getSlug());

    assertEquals(TeamRole.MEMBER, queryContext.teamRole(team.getId()));
    assertEquals(TeamRole.MEMBER, queryContext.getContext(team).teamRole());
  }

  @Test
  void changingOnesOwnRoleIsSeenByTheRequestThatChangedIt() {
    dataService.addUserToTeam(other, team, TeamRole.ADMIN);
    queryContext.setUserForTest(admin);
    assertEquals(TeamRole.ADMIN, queryContext.teamRole(team.getId()));

    membershipService.updateMemberRole(team.getSlug(), admin.getId(), TeamRole.ORGANIZER);

    assertEquals(TeamRole.ORGANIZER, queryContext.teamRole(team.getId()));
  }

  @Test
  void leavingIsSeenByTheRequestThatLeft() {
    dataService.addUserToTeam(other, team, TeamRole.MEMBER);
    queryContext.setUserForTest(other);
    assertEquals(TeamRole.MEMBER, queryContext.teamRole(team.getId()));

    membershipService.leaveTeam(team.getSlug());

    assertNull(queryContext.teamRole(team.getId()));
    assertNull(queryContext.getContext(team).teamRole());
  }

  @Test
  void trashingTheTeamIsSeenByTheRequestThatTrashedIt() {
    queryContext.setUserForTest(admin);
    assertEquals(TeamRole.ADMIN, queryContext.teamRole(team.getId()));

    teamService.deleteTeam(team.getSlug());

    assertNull(queryContext.teamRole(team.getId()));
  }

  @Test
  void anotherCallerStartsFromNothing() {
    queryContext.setUserForTest(admin);
    assertEquals(TeamRole.ADMIN, queryContext.teamRole(team.getId()));

    queryContext.setUserForTest(other);
    assertNull(queryContext.teamRole(team.getId()));

    queryContext.setUserForTest(null);
    assertEquals(Map.of(), queryContext.teamRoles(List.of(team.getId())));
  }

  /** A membership in one domain vouches for no team of another. */
  @Test
  void aTeamOfAnotherDomainGivesNoRole() {
    Domain elsewhere =
        dataService.createDomain("elsewhere.test", "Elsewhere", "https://elsewhere.test");
    User stranger = dataService.createUser(elsewhere, "admin@example.com", "Stranger");
    Team theirs =
        dataService.createTeam(elsewhere, stranger, "Theirs", "theirs", Visibility.PUBLIC);
    // A row that should not exist; were one to, it must not count.
    dataService.addUserToTeam(admin, theirs, TeamRole.ADMIN);

    queryContext.setUserForTest(admin);
    assertEquals(
        Map.of(team.getId(), TeamRole.ADMIN),
        queryContext.teamRoles(List.of(team.getId(), theirs.getId())));
  }
}
