package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.common.request.SlugChangeRequest;
import fr.pedalons.dto.teams.request.TeamRequest;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.migration.live.BiketeamTestData;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.team.TeamService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class TeamResourceTest extends AbstractResourceTest {

  @Inject TeamService teamService;
  @Inject PedalonsQueryContext queryContext;
  @Inject BiketeamTestData biketeamData;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void listPublicTeams_shouldReturnEmptyList() {
    given()
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams", is(notNullValue()))
        .body("total", greaterThanOrEqualTo(0))
        .body("page", equalTo(0))
        .body("size", equalTo(20));
  }

  @Test
  void listPublicTeams_shouldSupportPagination() {
    given()
        .queryParam("page", 1)
        .queryParam("size", 10)
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("page", equalTo(1))
        .body("size", equalTo(10));
  }

  @Test
  void listPublicTeams_shouldSupportSearch() {
    given()
        .queryParam("search", "cycling")
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams", is(notNullValue()));
  }

  /**
   * {@code sortBy=MEMBER_COUNT} orders the directory by the member count the rows carry, and the
   * team id ends the key: three teams tied on one member come back in id order, the same on every
   * page, so paging one row at a time neither repeats nor skips one of them.
   */
  @Test
  void listTeams_sortByMemberCount_isTotalAcrossPages() {
    Team big = dataService.createTeam(user1, "Tri Grande", "tri-grande", Visibility.PUBLIC);
    dataService.addUserToTeam(user2, big, TeamRole.MEMBER);
    dataService.addUserToTeam(user3, big, TeamRole.MEMBER);
    Team medium = dataService.createTeam(user1, "Tri Moyenne", "tri-moyenne", Visibility.PUBLIC);
    dataService.addUserToTeam(user2, medium, TeamRole.MEMBER);
    // Three ties on one member, their names deliberately against the id order.
    Team tieA = dataService.createTeam(user1, "Tri Zeta", "tri-zeta", Visibility.PUBLIC);
    Team tieB = dataService.createTeam(user1, "Tri Beta", "tri-beta", Visibility.PUBLIC);
    Team tieC = dataService.createTeam(user1, "Tri Alpha", "tri-alpha", Visibility.PUBLIC);

    List<String> expected =
        List.of(big.getSlug(), medium.getSlug(), tieC.getSlug(), tieB.getSlug(), tieA.getSlug());
    // Descending: the id breaks the ties descending too.
    List<Long> tieIds = List.of(tieA.getId(), tieB.getId(), tieC.getId());
    assertTrue(tieIds.get(0) < tieIds.get(1) && tieIds.get(1) < tieIds.get(2));

    List<String> paged = new java.util.ArrayList<>();
    for (int page = 0; page < 5; page++) {
      paged.addAll(
          given()
              .queryParam("search", "Tri")
              .queryParam("sortBy", "MEMBER_COUNT")
              .queryParam("page", page)
              .queryParam("size", 1)
              .when()
              .get("/api/teams")
              .then()
              .statusCode(200)
              .body("total", equalTo(5))
              .extract()
              .jsonPath()
              .getList("teams.slug", String.class));
    }
    assertEquals(expected, paged);

    given()
        .queryParam("search", "Tri")
        .queryParam("sortBy", "MEMBER_COUNT")
        .queryParam("sortDir", "ASC")
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.slug", equalTo(expected.reversed()))
        .body("teams.memberCount", equalTo(List.of(1, 1, 1, 2, 3)));
  }

  /** Without sortBy the directory keeps its name order. */
  @Test
  void listTeams_withoutSort_keepsTheNameOrder() {
    dataService.createTeam(user1, "Tri Zeta", "tri-zeta", Visibility.PUBLIC);
    dataService.createTeam(user1, "Tri Alpha", "tri-alpha", Visibility.PUBLIC);

    given()
        .queryParam("search", "Tri")
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.slug", equalTo(List.of("tri-alpha", "tri-zeta")));
  }

  @Test
  void getTeam_withNonexistentSlug_shouldReturn404() {
    given().when().get("/api/teams/nonexistent-team-slug").then().statusCode(404);
  }

  @Test
  void getTeam_publicTeam_shouldReturnTeamDetails() {
    given()
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("slug", equalTo(team1Slug))
        .body("name", equalTo("Team 1"))
        .body("visibility", equalTo("PUBLIC"));
  }

  // ==================== Visibility: PUBLIC_UNLISTED ====================

  @Test
  void listTeams_anonymous_shouldExcludePublicUnlisted() {
    dataService.createTeam(user4, "Unlisted Club", "unlisted-club", Visibility.PUBLIC_UNLISTED);

    given()
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        // team1 is PUBLIC and must be listed, the unlisted team must never be
        .body("teams.slug", hasItem(team1Slug))
        .body("teams.slug", not(hasItem("unlisted-club")))
        .body("teams.slug", not(hasItem(team2Slug)));
  }

  @Test
  void listTeams_member_shouldIncludePublicUnlisted() {
    dataService.createTeam(user4, "Unlisted Club", "unlisted-club", Visibility.PUBLIC_UNLISTED);

    // user4 is ADMIN/member of the unlisted team, so it must appear in its own listing
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.slug", hasItem("unlisted-club"));
  }

  @Test
  void listTeams_loggedNonMember_shouldExcludePublicUnlisted() {
    dataService.createTeam(user4, "Unlisted Club", "unlisted-club", Visibility.PUBLIC_UNLISTED);

    // user5 is a member of neither the unlisted team nor team1/team2
    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.slug", not(hasItem("unlisted-club")));
  }

  @Test
  void listTeams_anonymousSearch_shouldNotFindPublicUnlisted() {
    dataService.createTeam(user4, "Hidden Squad", "hidden-squad", Visibility.PUBLIC_UNLISTED);

    given()
        .queryParam("search", "Hidden")
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.slug", not(hasItem("hidden-squad")));
  }

  @Test
  void getTeam_publicUnlisted_anonymous_shouldReturnTeamDetails() {
    dataService.createTeam(user4, "Unlisted Club", "unlisted-club", Visibility.PUBLIC_UNLISTED);

    // direct URL access is the whole point of an unlisted team
    given()
        .when()
        .get("/api/teams/unlisted-club")
        .then()
        .statusCode(200)
        .body("slug", equalTo("unlisted-club"))
        .body("visibility", equalTo("PUBLIC_UNLISTED"));
  }

  @Test
  void getTeam_privateTeam_anonymous_shouldReturn403() {
    // team2 has TEAM visibility: not reachable by URL for a non-member
    given().when().get("/api/teams/" + team2Slug).then().statusCode(403);
  }

  @Test
  void createTeamViaApi_shouldCreateTeamSuccessfully() {
    TeamRequest teamRequest =
        new TeamRequest(
            "API Test Team",
            MediaDto.builder().build(),
            Visibility.TEAM,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);
    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .contentType("application/json")
        .body(teamRequest)
        .when()
        .post("/api/teams")
        .then()
        .statusCode(201)
        .body("name", equalTo("API Test Team"))
        .body("slug", startsWith("api-test-team"))
        .body("visibility", equalTo("TEAM"));
  }

  /**
   * A new team opens on its own, on the free plan: its caps protect the platform rather than a door
   * the platform admin has to open (docs/LEDGER_*.md BILL-10). Its admins choose its visibility,
   * whatever the plan (docs/LEDGER_*.md API-227).
   */
  @Test
  void createTeam_isBornOpenOnTheFreePlan() {
    TeamRequest teamRequest =
        new TeamRequest(
            "Open Team",
            MediaDto.builder().build(),
            Visibility.TEAM,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);
    String slug =
        given()
            .auth()
            .oauth2(getAccessToken(USER5))
            .contentType("application/json")
            .body(teamRequest)
            .when()
            .post("/api/teams")
            .then()
            .statusCode(201)
            .body("joinable", equalTo(true))
            .body("addMemberAllowed", equalTo(true))
            .body("enableRoutePlanner", equalTo(true))
            .body("visibilityEditable", equalTo(true))
            .body("tier", equalTo("FREE"))
            .body("memberLimit", equalTo(25))
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .when()
        .get("/api/teams/" + slug)
        .then()
        .statusCode(200)
        .body("joinable", equalTo(true))
        .body("addMemberAllowed", equalTo(true))
        .body("enableRoutePlanner", equalTo(true))
        .body("tier", equalTo("FREE"))
        .body("memberLimit", equalTo(25));
  }

  private String teamPutBody(String visibility, String joinableJson) {
    return """
    {
      "name": "Team 1",
      "media": {"markdown": "", "assets": {"images": [], "attachments": []}},
      "visibility": "%s",
      "enableTrips": true,
      "enableAds": true,
      "enablePosts": true,
      "enableRides": true,
      "enableRoutes": true,
      "enableMemberDirectory": false%s
    }
    """
        .formatted(visibility, joinableJson);
  }

  /**
   * A team's admin sets joinable through the team form, and changes its visibility without any
   * lock; a body that omits joinable leaves it as it is (docs/LEDGER_*.md API-228).
   */
  @Test
  void updateTeam_asTeamAdmin_setsJoinable_changesVisibility_andOmittedJoinableIsKept() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC_UNLISTED", ", \"joinable\": false"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("visibility", equalTo("PUBLIC_UNLISTED"))
        .body("joinable", equalTo(false))
        .body("visibilityEditable", equalTo(true));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC", ""))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("visibility", equalTo("PUBLIC"))
        .body("joinable", equalTo(false));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC", ", \"joinable\": true"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("joinable", equalTo(true));
  }

  /** Both group toggles are on for a team born without naming them (docs/LEDGER_*.md API-237). */
  @Test
  void createTeam_withoutGroupToggles_turnsBothOn() {
    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .contentType("application/json")
        .body(
            """
            {
              "name": "Toggles Team",
              "media": {"markdown": "", "assets": {"images": [], "attachments": []}},
              "visibility": "TEAM",
              "enableTrips": true,
              "enableAds": true,
              "enablePosts": true,
              "enableRides": true,
              "enableRoutes": true,
              "enableMemberDirectory": false
            }
            """)
        .when()
        .post("/api/teams")
        .then()
        .statusCode(201)
        .body("enableGroupCapacity", equalTo(true))
        .body("enableGroupLeader", equalTo(true));
  }

  @Test
  void updateTeam_canSwitchGroupCapacityAndCapitaineOff_andOmittedTogglesAreLeftAsTheyAre() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            teamPutBody("PUBLIC", ", \"enableGroupCapacity\": false, \"enableGroupLeader\": false"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(false))
        .body("enableGroupLeader", equalTo(false));

    // Omitted: left as they are, so an older client cannot switch them back on by accident.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC", ""))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(false))
        .body("enableGroupLeader", equalTo(false));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC", ", \"enableGroupCapacity\": true"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(true))
        .body("enableGroupLeader", equalTo(false));

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(true))
        .body("enableGroupLeader", equalTo(false));
  }

  /** Only a team's administrators (or the platform's) change the toggles: an organiser cannot. */
  @Test
  void updateTeam_asOrganizer_cannotChangeGroupToggles() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(
            teamPutBody("PUBLIC", ", \"enableGroupCapacity\": false, \"enableGroupLeader\": false"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(403);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(true))
        .body("enableGroupLeader", equalTo(true));
  }

  @Test
  void updateTeam_asPlatformAdmin_canChangeGroupToggles() {
    var admin = dataService.createPlatformAdminUser("toggles-admin@example.com", "Platform Admin");
    given()
        .auth()
        .oauth2(testTokens.site(admin))
        .contentType("application/json")
        .body(teamPutBody("PUBLIC", ", \"enableGroupCapacity\": false"))
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableGroupCapacity", equalTo(false))
        .body("enableGroupLeader", equalTo(true));
  }

  /**
   * A team born public is joined in one click: the joinable flag set at birth is no longer
   * neutralised by a TEAM visibility only the platform admin could change (docs/LEDGER_*.md
   * API-227).
   */
  @Test
  void createTeam_public_canBeJoined() {
    TeamRequest teamRequest =
        new TeamRequest(
            "Public Team",
            MediaDto.builder().build(),
            Visibility.PUBLIC,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);
    String slug =
        given()
            .auth()
            .oauth2(getAccessToken(USER5))
            .contentType("application/json")
            .body(teamRequest)
            .when()
            .post("/api/teams")
            .then()
            .statusCode(201)
            .body("visibility", equalTo("PUBLIC"))
            .body("joinable", equalTo(true))
            .body("tier", equalTo("FREE"))
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .when()
        .post("/api/teams/" + slug + "/members/join")
        .then()
        .statusCode(201);
  }

  /** An unlocked team has no member cap: null, not a number (docs/LEDGER_*.md BILL-10). */
  @Test
  void getTeam_unlocked_hasNoMemberLimit() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("tier", equalTo("UNLOCKED"))
        .body("memberLimit", nullValue());
  }

  @Test
  void createTeam_withoutAuth_shouldReturn401() {
    TeamRequest teamRequest =
        new TeamRequest(
            "API Test Team",
            MediaDto.builder().build(),
            Visibility.PUBLIC,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);
    given()
        .contentType("application/json")
        .body(teamRequest)
        .when()
        .post("/api/teams")
        .then()
        .statusCode(401);
  }

  @Test
  void getMyTeams_shouldReturnUserTeams() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams?minRole=MEMBER")
        .then()
        .statusCode(200)
        .body("teams", hasSize(greaterThanOrEqualTo(2)))
        .body("teams[0].role", equalTo("ADMIN"));
  }

  @Test
  void joinPublicTeam_shouldAddUserAsMember() {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .when()
        .post("/api/teams/" + team1Slug + "/members/join")
        .then()
        .statusCode(201)
        .body("role", equalTo("MEMBER"));
  }

  @Test
  void joinPrivateTeam_shouldBeDenied() {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .when()
        .post("/api/teams/" + team2Slug + "/members/join")
        .then()
        .statusCode(403);
  }

  @Test
  void updateTeam_asAdmin_shouldSucceed() {
    TeamRequest teamRequest =
        new TeamRequest(
            "Updated Name",
            MediaDto.builder().markdown("New description").build(),
            Visibility.PUBLIC,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamRequest)
        .when()
        .put("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("name", equalTo("Updated Name"))
        .body("about.markdown", equalTo("New description"));
  }

  @Test
  void updateTeam_asNonAdmin_shouldBeDenied() {
    TeamRequest teamRequest =
        new TeamRequest(
            "Hacked Name",
            MediaDto.builder().build(),
            Visibility.PUBLIC,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(teamRequest)
        .when()
        .put("/api/teams/" + team1Slug)
        .then()
        .statusCode(403);
  }

  @Test
  void leaveTeam_shouldRemoveMembership() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .when()
        .post("/api/teams/" + team1Slug + "/members/leave")
        .then()
        .statusCode(204);
  }

  @Test
  void getTeamMembers_shouldReturnMemberList() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/members")
        .then()
        .statusCode(200)
        .body("members", hasSize(3))
        .body("total", equalTo(3));
  }

  @Test
  void getMembers_withoutAuth_shouldReturn401() {
    given().when().get("/api/teams/some-team/members").then().statusCode(401);
  }

  @Test
  void deleteTeam_asAdmin_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug)
        .then()
        .statusCode(204);

    // Verify team is no longer accessible
    given().when().get("/api/teams/" + team1Slug).then().statusCode(404);
  }

  @Test
  void createTeam_withDeletedTeamName_shouldSuffixTheSlug() {
    TeamRequest teamRequest =
        new TeamRequest(
            "Reborn Team",
            MediaDto.builder().build(),
            Visibility.TEAM,
            true,
            true,
            true,
            true,
            true,
            false,
            null,
            null,
            null);
    String firstSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER5))
            .contentType("application/json")
            .body(teamRequest)
            .post("/api/teams")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");
    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .delete("/api/teams/" + firstSlug)
        .then()
        .statusCode(204);

    // uk_teams_domain_slug still holds the deleted team's slug: the new one must not collide
    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .contentType("application/json")
        .body(teamRequest)
        .post("/api/teams")
        .then()
        .statusCode(201)
        .body("slug", equalTo(firstSlug + "-1"));
  }

  // docs/LEDGER_*.md MIG-5: biketeam redirects a migrated team's old addresses to it.

  @Test
  void deleteTeam_migratedFromBiketeam_isRefusedToItsAdmin_andTheTeamStays() {
    biketeamData.mapTeam("team-one", team1);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug)
        .then()
        .statusCode(400)
        .body("code", equalTo("MIGRATED_TEAM"));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200);
  }

  @Test
  void deleteTeam_migratedFromBiketeam_isLeftToAPlatformAdmin() {
    biketeamData.mapTeam("team-one", team1);
    dataService.createPlatformAdminUser("godmode@example.com", "God Mode");

    given()
        .auth()
        .oauth2(getAccessToken("godmode"))
        .when()
        .delete("/api/teams/" + team1Slug)
        .then()
        .statusCode(204);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(404);
  }

  /** Ledger API-137: the real role, null for a non-member, and still the whole menu of pages. */
  @Test
  void getTeam_asPlatformAdminNonMember_shouldReturnNullRole_andAllPages() {
    dataService.createPlatformAdminUser("godmode@example.com", "God Mode");
    var draft = dataService.createAdditionalPage(team2, user1, "Brouillon", 1);
    dataService.setTeamEntityStatus(draft, fr.pedalons.enums.Status.DRAFT);
    dataService.createAdditionalPage(team2, user1, "Réservée", 2, Visibility.TEAM);

    given()
        .auth()
        .oauth2(getAccessToken("godmode"))
        .when()
        .get("/api/teams/" + team2Slug)
        .then()
        .statusCode(200)
        .body("role", nullValue())
        .body("pages.size()", equalTo(2))
        // The administration panel's split stays: it is a right, not a role.
        .body("memberCountByRole", notNullValue());
  }

  /** Ledger API-137: « Mes équipes » of a platform admin who belongs to no team is empty. */
  @Test
  void listTeams_minRoleMember_asPlatformAdminWithoutTeam_shouldBeEmpty() {
    dataService.createPlatformAdminUser("godmode@example.com", "God Mode");

    given()
        .auth()
        .oauth2(getAccessToken("godmode"))
        .queryParam("minRole", "MEMBER")
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams", empty())
        .body("total", equalTo(0));

    // The directory, without minRole, still lists every team of the domain, private ones included.
    given()
        .auth()
        .oauth2(getAccessToken("godmode"))
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("total", equalTo(2))
        .body("teams.role", everyItem(nullValue()));
  }

  @Test
  void deleteTeam_asNonAdmin_shouldBeDenied() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .delete("/api/teams/" + team1Slug)
        .then()
        .statusCode(403);
  }

  @Test
  void deleteTeam_asNonMember_shouldBeDenied() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .delete("/api/teams/" + team2Slug)
        .then()
        .statusCode(403);
  }

  // ==================== Change Slug Tests ====================

  @Test
  void changeSlug_asAdmin_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(new SlugChangeRequest("new-team-slug"))
        .when()
        .patch("/api/teams/" + team1Slug + "/slug")
        .then()
        .statusCode(200)
        .body("slug", equalTo("new-team-slug"));
  }

  @Test
  void changeSlug_asNonAdmin_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(new SlugChangeRequest("hacked-slug"))
        .when()
        .patch("/api/teams/" + team1Slug + "/slug")
        .then()
        .statusCode(403);
  }

  @Test
  void changeSlug_withoutAuth_shouldReturn401() {
    given()
        .contentType("application/json")
        .body(new SlugChangeRequest("unauth-slug"))
        .when()
        .patch("/api/teams/" + team1Slug + "/slug")
        .then()
        .statusCode(401);
  }

  @Test
  void changeSlug_asNonMember_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .body(new SlugChangeRequest("nonmember-slug"))
        .when()
        .patch("/api/teams/" + team1Slug + "/slug")
        .then()
        .statusCode(403);
  }

  // ==================== Members-only pages ====================

  @Test
  void aMembersOnlyPage_isListedToMembersOnly() {
    dataService.createAdditionalPage(team1, user1, "Horaires", 0, Visibility.PUBLIC);
    dataService.createAdditionalPage(team1, user1, "Codes du local", 1, Visibility.TEAM);

    // Anonymous: neither the team nor the directory names the members-only page.
    given()
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("pages.slug", contains("horaires"));
    given()
        .queryParam("size", 50)
        .when()
        .get("/api/teams")
        .then()
        .statusCode(200)
        .body("teams.find { it.slug == '" + team1Slug + "' }.pages.slug", contains("horaires"));

    // Signed in, not a member: same.
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("pages.slug", contains("horaires"));

    // A member: both.
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("pages.slug", contains("horaires", "codes-du-local"));
  }

  // ==================== Default places ====================

  private String teamPutBodyWithPlaces(String startJson, String endJson) {
    return """
    {
      "name": "Team 1",
      "media": {"markdown": "", "assets": {"images": [], "attachments": []}},
      "visibility": "TEAM",
      "enableTrips": true,
      "enableAds": true,
      "enablePosts": true,
      "enableRides": true,
      "enableRoutes": true,
      "enableMemberDirectory": false,
      "defaultStartPlaceId": %s,
      "defaultEndPlaceId": %s
    }
    """
        .formatted(startJson, endJson);
  }

  private static String quoted(String id) {
    return id == null ? "null" : "\"" + id + "\"";
  }

  private io.restassured.response.ValidatableResponse putPlaces(
      String user, String startId, String endId) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(teamPutBodyWithPlaces(quoted(startId), quoted(endId)))
        .when()
        .put("/api/teams/" + team1Slug)
        .then();
  }

  @Test
  void updateTeam_setsDefaultPlaces_andReadsThemBack() {
    var start = dataService.createPlace(team1, user1, "Départ équipe");
    var end = dataService.createPlace(team1, user1, "Arrivée équipe");
    String startId = TsidUtils.toString(start.getId());
    String endId = TsidUtils.toString(end.getId());

    putPlaces(USER1, startId, endId)
        .statusCode(200)
        .body("defaultStartPlace.id", equalTo(startId))
        .body("defaultEndPlace.id", equalTo(endId));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("defaultStartPlace.name", equalTo("Départ équipe"))
        .body("defaultEndPlace.name", equalTo("Arrivée équipe"));
  }

  @Test
  void updateTeam_withNullPlaces_clearsThem() {
    var start = dataService.createPlace(team1, user1, "Départ à vider");
    putPlaces(USER1, TsidUtils.toString(start.getId()), null)
        .statusCode(200)
        .body("defaultStartPlace.name", equalTo("Départ à vider"));

    putPlaces(USER1, null, null)
        .statusCode(200)
        .body("defaultStartPlace", nullValue())
        .body("defaultEndPlace", nullValue());
  }

  @Test
  void updateTeam_withAPlaceOfAnotherTeam_shouldReturn404() {
    var foreign = dataService.createPlace(team2, user1, "Lieu d'une autre équipe");
    putPlaces(USER1, TsidUtils.toString(foreign.getId()), null).statusCode(404);
  }

  @Test
  void getTeam_defaultPlacesAreHiddenFromAPlainMember() {
    var start = dataService.createPlace(team1, user1, "Départ réservé");
    putPlaces(USER1, TsidUtils.toString(start.getId()), null).statusCode(200);

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("defaultStartPlace", nullValue())
        .body("defaultEndPlace", nullValue());
  }

  @Test
  void deletePlace_leavesTheTeamWithoutIt() {
    var start = dataService.createPlace(team1, user1, "Départ supprimé");
    String placeId = TsidUtils.toString(start.getId());
    putPlaces(USER1, placeId, null).statusCode(200);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/places/" + placeId)
        .then()
        .statusCode(204);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("defaultStartPlace", nullValue());
  }

  // ==================== Meeting place at creation (API-303) ====================

  private String teamBodyWithMeetingPlace(String name, String meetingPlaceJson) {
    return """
    {
      "name": "%s",
      "media": {"markdown": "", "assets": {"images": [], "attachments": []}},
      "visibility": "TEAM",
      "enableTrips": true,
      "enableAds": true,
      "enablePosts": true,
      "enableRides": true,
      "enableRoutes": true,
      "enableMemberDirectory": false,
      "geometry": {"type": "Point", "coordinates": [2.35, 48.85]}%s
    }
    """
        .formatted(
            name, meetingPlaceJson == null ? "" : ",\n  \"meetingPlace\": " + meetingPlaceJson);
  }

  private io.restassured.response.ValidatableResponse postTeam(String user, String body) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(body)
        .when()
        .post("/api/teams")
        .then();
  }

  @Test
  void createTeam_withMeetingPlace_createsItAndSetsItAsDefault() {
    String slug =
        postTeam(
                USER5,
                teamBodyWithMeetingPlace(
                    "Lieu Club", "{\"name\": \"Local du club\", \"address\": \"1 rue du Vélo\"}"))
            .statusCode(201)
            .body("defaultStartPlace.name", equalTo("Local du club"))
            .body("defaultStartPlace.address", equalTo("1 rue du Vélo"))
            .body("defaultEndPlace.name", equalTo("Local du club"))
            .extract()
            .path("slug");

    var places =
        given()
            .auth()
            .oauth2(getAccessToken(USER5))
            .when()
            .get("/api/teams/" + slug + "/places")
            .then()
            .statusCode(200)
            .body("total", equalTo(1))
            .body("places[0].name", equalTo("Local du club"))
            .body("places[0].address", equalTo("1 rue du Vélo"))
            .body("places[0].startPlace", equalTo(true))
            .body("places[0].endPlace", equalTo(true))
            .body("places[0].geometry.coordinates[0]", equalTo(2.35f))
            .body("places[0].geometry.coordinates[1]", equalTo(48.85f))
            .extract()
            .path("places[0].id");

    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .when()
        .get("/api/teams/" + slug)
        .then()
        .statusCode(200)
        .body("defaultStartPlace.id", equalTo(places))
        .body("defaultEndPlace.id", equalTo(places));
  }

  @Test
  void createTeam_withoutMeetingPlace_createsNoPlace() {
    String slug =
        postTeam(USER5, teamBodyWithMeetingPlace("Sans Lieu", null))
            .statusCode(201)
            .body("defaultStartPlace", nullValue())
            .body("defaultEndPlace", nullValue())
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER5))
        .when()
        .get("/api/teams/" + slug + "/places")
        .then()
        .statusCode(200)
        .body("total", equalTo(0));
  }

  @Test
  void createTeam_withBlankMeetingPlaceName_shouldReturn400() {
    postTeam(USER5, teamBodyWithMeetingPlace("Lieu Vide", "{\"name\": \"  \"}")).statusCode(400);
  }

  @Test
  void updateTeam_ignoresMeetingPlace() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(teamBodyWithMeetingPlace("Team 1", "{\"name\": \"Ignoré\"}"))
        .when()
        .put("/api/teams/" + team1Slug)
        .then()
        .statusCode(200)
        .body("defaultStartPlace", nullValue());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/places")
        .then()
        .statusCode(200)
        .body("places.name", not(hasItem("Ignoré")));
  }
}
