package fr.pedalons.service.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.teams.response.TeamPermissionsDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.service.page.TeamPageAccessChecker;
import fr.pedalons.service.post.PostAccessChecker;
import fr.pedalons.service.ride.RideAccessChecker;
import fr.pedalons.service.route.RouteAccessChecker;
import fr.pedalons.service.trip.TripAccessChecker;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

/**
 * The team's permissions block (docs/LEDGER_*.md API-279) for every role, under a full token and
 * under each reduced one — without a container. The expectations of the first tests are written
 * out by hand; {@link #everyFlagIsTheCheckersRuleUnderAFullToken} compares the block with the
 * checkers themselves over every role and every combination of modules.
 */
class TeamPermissionsTest {

  /** The site, the app, a device: every scope. */
  private static final Set<OAuthScope> FULL = OAuthScope.ALL;

  /** The ladder an application is granted (OAuthScope: applied when it grants). */
  private static final Set<OAuthScope> READ = Set.of(OAuthScope.READ);

  private static final Set<OAuthScope> PARTICIPATE =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE);
  private static final Set<OAuthScope> CONTENT =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT);
  private static final Set<OAuthScope> TEAM_ADMIN =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT, OAuthScope.TEAM_ADMIN);

  private static final TeamPermissionsDto CREATE_ALL_NO_EDIT =
      new TeamPermissionsDto(true, true, true, true, true, false);
  private static final TeamPermissionsDto EVERYTHING =
      new TeamPermissionsDto(true, true, true, true, true, true);
  private static final TeamPermissionsDto AD_ONLY =
      new TeamPermissionsDto(false, false, false, false, true, false);

  private static Team team() {
    // Every module on: the entity's defaults.
    return new Team();
  }

  private static TeamPermissionsDto of(@Nullable TeamRole role, Set<OAuthScope> scopes) {
    return TeamPermissions.of(team(), role, false, scopes);
  }

  // ==================== Full token: the role alone ====================

  @Test
  void aFullTokenGivesEachRoleItsRights() {
    assertEquals(TeamPermissionsDto.NONE, of(null, FULL), "anonymous or non-member");
    assertEquals(AD_ONLY, of(TeamRole.MEMBER, FULL), "member");
    assertEquals(CREATE_ALL_NO_EDIT, of(TeamRole.ORGANIZER, FULL), "organizer");
    assertEquals(EVERYTHING, of(TeamRole.ADMIN, FULL), "admin");
    assertEquals(EVERYTHING, TeamPermissions.of(team(), null, true, FULL), "platform admin");
  }

  // ==================== Reduced tokens ====================

  @Test
  void aReadTokenCreatesNothingWhateverTheRole() {
    for (TeamRole role : TeamRole.values()) {
      assertEquals(TeamPermissionsDto.NONE, of(role, READ), role.name());
    }
    assertEquals(TeamPermissionsDto.NONE, TeamPermissions.of(team(), null, true, READ));
  }

  @Test
  void aParticipateTokenOnlyCreatesAds() {
    assertEquals(AD_ONLY, of(TeamRole.MEMBER, PARTICIPATE));
    assertEquals(AD_ONLY, of(TeamRole.ORGANIZER, PARTICIPATE));
    assertEquals(AD_ONLY, of(TeamRole.ADMIN, PARTICIPATE));
  }

  @Test
  void aContentTokenCreatesButDoesNotEditTheTeam() {
    assertEquals(CREATE_ALL_NO_EDIT, of(TeamRole.ORGANIZER, CONTENT));
    assertEquals(CREATE_ALL_NO_EDIT, of(TeamRole.ADMIN, CONTENT));
    // A member stays a member: the scope never grants a right.
    assertEquals(AD_ONLY, of(TeamRole.MEMBER, CONTENT));
  }

  @Test
  void aTeamAdminTokenEditsTheTeamForAnAdminOnly() {
    assertEquals(EVERYTHING, of(TeamRole.ADMIN, TEAM_ADMIN));
    assertEquals(CREATE_ALL_NO_EDIT, of(TeamRole.ORGANIZER, TEAM_ADMIN));
    assertEquals(AD_ONLY, of(TeamRole.MEMBER, TEAM_ADMIN));
    assertEquals(TeamPermissionsDto.NONE, of(null, TEAM_ADMIN));
  }

  @Test
  void aScopeAloneGivesNothing() {
    // Content without participate (a ladder an authorization never grants, checked all the same):
    // each flag reads its own scope.
    TeamPermissionsDto contentOnly = of(TeamRole.ADMIN, Set.of(OAuthScope.CONTENT));
    assertEquals(new TeamPermissionsDto(true, true, true, true, false, false), contentOnly);
    // Identity scopes act on no team.
    assertEquals(
        TeamPermissionsDto.NONE,
        of(TeamRole.ADMIN, Set.of(OAuthScope.OPENID, OAuthScope.PROFILE, OAuthScope.EMAIL)));
    assertEquals(TeamPermissionsDto.NONE, of(TeamRole.ADMIN, Set.of()));
  }

  // ==================== Modules ====================

  @Test
  void ridesOffClosesRideCreationForAPlatformAdminToo() {
    Team team = team();
    team.setEnableRides(false);
    TeamPermissionsDto admin = TeamPermissions.of(team, TeamRole.ADMIN, false, FULL);
    TeamPermissionsDto root = TeamPermissions.of(team, null, true, FULL);
    for (TeamPermissionsDto block : List.of(admin, root)) {
      assertFalse(block.canCreateRide());
      assertTrue(block.canCreateTrip());
      assertTrue(block.canCreateRoute());
      assertTrue(block.canCreatePost());
      assertTrue(block.canEditTeam());
    }
  }

  @Test
  void routesOffClosesRidesTripsAndRoutes() {
    Team team = team();
    team.setEnableRoutes(false);
    TeamPermissionsDto block = TeamPermissions.of(team, TeamRole.ADMIN, false, FULL);
    assertEquals(new TeamPermissionsDto(false, false, false, true, true, true), block);
    assertEquals(block, TeamPermissions.of(team, null, true, FULL), "platform admin");
  }

  @Test
  void postsAndAdsOffCloseTheirOwnFlag() {
    Team team = team();
    team.setEnablePosts(false);
    team.setEnableAds(false);
    assertEquals(
        new TeamPermissionsDto(true, true, true, false, false, true),
        TeamPermissions.of(team, TeamRole.ADMIN, false, FULL));
    assertEquals(
        new TeamPermissionsDto(true, true, true, false, false, true),
        TeamPermissions.of(team, null, true, FULL));
  }

  // ==================== The checkers' rules ====================

  /**
   * Under a full token, each flag is exactly the verdict of the checker guarding the endpoint, for
   * every role and every combination of the five modules — the platform admin's being "module on"
   * (the documented departure from {@code SecurityVerifier}).
   */
  @Test
  void everyFlagIsTheCheckersRuleUnderAFullToken() {
    List<@Nullable TeamRole> roles =
        Arrays.asList(null, TeamRole.MEMBER, TeamRole.ORGANIZER, TeamRole.ADMIN);
    for (int mask = 0; mask < 32; mask++) {
      Team team = new Team();
      team.setEnableRides((mask & 1) != 0);
      team.setEnableTrips((mask & 2) != 0);
      team.setEnableRoutes((mask & 4) != 0);
      team.setEnablePosts((mask & 8) != 0);
      team.setEnableAds((mask & 16) != 0);
      for (TeamRole role : roles) {
        String where = "role " + role + ", modules " + mask;
        TeamPermissionsDto block = TeamPermissions.of(team, role, false, FULL);
        assertEquals(RideAccessChecker.canWrite(team, role), block.canCreateRide(), where);
        assertEquals(TripAccessChecker.canWrite(team, role), block.canCreateTrip(), where);
        assertEquals(RouteAccessChecker.canWrite(team, role), block.canCreateRoute(), where);
        assertEquals(PostAccessChecker.canWrite(team, role), block.canCreatePost(), where);
        // AdAccessChecker.CREATE: a member, ads on.
        assertEquals(team.isEnableAds() && role != null, block.canCreateAd(), where);
        // TeamAccessChecker.UPDATE: an admin of the team.
        assertEquals(TeamPageAccessChecker.canWrite(role), block.canEditTeam(), where);
        assertEquals(role == TeamRole.ADMIN, block.canEditTeam(), where);
      }
      TeamPermissionsDto root = TeamPermissions.of(team, null, true, FULL);
      String where = "platform admin, modules " + mask;
      assertEquals(RideAccessChecker.isEnabled(team), root.canCreateRide(), where);
      assertEquals(TripAccessChecker.isEnabled(team), root.canCreateTrip(), where);
      assertEquals(team.isEnableRoutes(), root.canCreateRoute(), where);
      assertEquals(team.isEnablePosts(), root.canCreatePost(), where);
      assertEquals(team.isEnableAds(), root.canCreateAd(), where);
      assertTrue(root.canEditTeam(), where);
    }
  }

  /** Under any token, a flag is the full-token flag and the scope of its endpoint. */
  @Test
  void aReducedTokenOnlyEverRemovesRights() {
    List<Set<OAuthScope>> tokens = List.of(READ, PARTICIPATE, CONTENT, TEAM_ADMIN, Set.of());
    List<@Nullable TeamRole> roles =
        Arrays.asList(null, TeamRole.MEMBER, TeamRole.ORGANIZER, TeamRole.ADMIN);
    for (Set<OAuthScope> scopes : tokens) {
      for (TeamRole role : roles) {
        for (boolean root : new boolean[] {false, true}) {
          TeamPermissionsDto full = TeamPermissions.of(team(), role, root, FULL);
          TeamPermissionsDto reduced = TeamPermissions.of(team(), role, root, scopes);
          boolean content = scopes.contains(OAuthScope.CONTENT);
          String where = scopes + " " + role + " " + root;
          assertEquals(full.canCreateRide() && content, reduced.canCreateRide(), where);
          assertEquals(full.canCreateTrip() && content, reduced.canCreateTrip(), where);
          assertEquals(full.canCreateRoute() && content, reduced.canCreateRoute(), where);
          assertEquals(full.canCreatePost() && content, reduced.canCreatePost(), where);
          assertEquals(
              full.canCreateAd() && scopes.contains(OAuthScope.PARTICIPATE),
              reduced.canCreateAd(),
              where);
          assertEquals(
              full.canEditTeam() && scopes.contains(OAuthScope.TEAM_ADMIN),
              reduced.canEditTeam(),
              where);
        }
      }
    }
  }
}
