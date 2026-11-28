package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.admin.AdminTeamAttributesRequest;
import fr.pedalons.enums.TeamTier;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class AdminTeamResourceTest extends AbstractResourceTest {

  private User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
  }

  private String platformAdminToken() {
    return jwtService.generateAccessToken(platformAdmin);
  }

  // ==================== Update Team Attributes ====================

  @Test
  void updateTeamAttributes_asAdmin_shouldSucceed() {
    String teamId = TsidUtils.toString(team1.getId());
    AdminTeamAttributesRequest request =
        new AdminTeamAttributesRequest(true, true, true, true, true, null, null);

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(request)
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("visibilityEditable", equalTo(true))
        .body("joinable", equalTo(true))
        .body("addMemberAllowed", equalTo(true))
        .body("enableRoutePlanner", equalTo(true))
        .body("publicContentAllowed", equalTo(true));
  }

  @Test
  void updateTeamAttributes_asNonAdmin_shouldReturn403() {
    String teamId = TsidUtils.toString(team1.getId());
    AdminTeamAttributesRequest request =
        new AdminTeamAttributesRequest(true, true, true, true, true, null, null);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(403);
  }

  @Test
  void updateTeamAttributes_withUnknownId_shouldReturn404() {
    // TSID for Long value 1 — valid format but never matches a real team
    String nonExistentId = TsidUtils.toString(1L);
    AdminTeamAttributesRequest request =
        new AdminTeamAttributesRequest(false, false, false, false, false, null, null);

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(request)
        .when()
        .patch("/api/admin/teams/" + nonExistentId + "/attributes")
        .then()
        .statusCode(404)
        .body("code", equalTo("TEAM_NOT_FOUND"));
  }

  @Test
  void updateTeamAttributes_shouldPersistChanges() {
    String teamId = TsidUtils.toString(team1.getId());

    // Set all to true
    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(new AdminTeamAttributesRequest(true, true, true, true, true, null, null))
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200);

    // Verify via GET that changes persisted
    given()
        .auth()
        .oauth2(platformAdminToken())
        .when()
        .get("/api/admin/teams/" + teamId)
        .then()
        .statusCode(200)
        .body("visibilityEditable", equalTo(true))
        .body("joinable", equalTo(true))
        .body("addMemberAllowed", equalTo(true))
        .body("enableRoutePlanner", equalTo(true))
        .body("publicContentAllowed", equalTo(true));
  }

  /** Deprecated fields read true for every team (docs/LEDGER_*.md API-228). */
  @Test
  void deprecatedPlatformFlags_alwaysReadTrue() {
    given()
        .auth()
        .oauth2(platformAdminToken())
        .when()
        .get("/api/admin/teams/" + TsidUtils.toString(team1.getId()))
        .then()
        .statusCode(200)
        .body("visibilityEditable", equalTo(true))
        .body("addMemberAllowed", equalTo(true))
        .body("enableRoutePlanner", equalTo(true))
        .body("publicContentAllowed", equalTo(true));
  }

  /**
   * The four deprecated booleans are ignored, and every field is optional: a request carrying only
   * the tier is valid, and a request that still sends them false changes nothing (docs/LEDGER_*.md
   * API-228).
   */
  @Test
  void updateTeamAttributes_ignoresTheDeprecatedBooleans_andAcceptsATierOnlyRequest() {
    String teamId = TsidUtils.toString(team1.getId());

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(
            "{\"visibilityEditable\":false,\"joinable\":false,\"addMemberAllowed\":false,"
                + "\"enableRoutePlanner\":false}")
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("joinable", equalTo(false))
        .body("visibilityEditable", equalTo(true))
        .body("addMemberAllowed", equalTo(true))
        .body("enableRoutePlanner", equalTo(true))
        .body("publicContentAllowed", equalTo(true));

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body("{\"tier\":\"UNLOCKED\"}")
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("tier", equalTo("UNLOCKED"))
        // omitted joinable: left as it is
        .body("joinable", equalTo(false));
  }

  // ==================== Tier (docs/LEDGER_*.md BILL-10) ====================

  @Test
  void tier_isFreeWithoutNoteByDefault() {
    given()
        .auth()
        .oauth2(platformAdminToken())
        .when()
        .get("/api/admin/teams/" + TsidUtils.toString(team1.getId()))
        .then()
        .statusCode(200)
        .body("tier", equalTo("FREE"))
        .body("tierNote", nullValue());
  }

  /** The free teams listed on their own, to find the one to unlock; and the unlocked ones. */
  @Test
  void listTeams_filteredByTier_returnsOnlyThatTier() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    String unlockedId = TsidUtils.toString(team1.getId());
    String freeId = TsidUtils.toString(team2.getId());

    given()
        .auth()
        .oauth2(platformAdminToken())
        .queryParam("tier", "FREE")
        .queryParam("size", 100)
        .when()
        .get("/api/admin/teams")
        .then()
        .statusCode(200)
        .body("teams.tier", everyItem(equalTo("FREE")))
        .body("teams.id", hasItem(freeId))
        .body("teams.id", not(hasItem(unlockedId)));

    given()
        .auth()
        .oauth2(platformAdminToken())
        .queryParam("tier", "UNLOCKED")
        .queryParam("size", 100)
        .when()
        .get("/api/admin/teams")
        .then()
        .statusCode(200)
        .body("teams.tier", everyItem(equalTo("UNLOCKED")))
        .body("teams.id", hasItem(unlockedId));
  }

  @Test
  void updateTeamAttributes_setsTierAndNote_andTheyPersist() {
    String teamId = TsidUtils.toString(team1.getId());

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(
            new AdminTeamAttributesRequest(
                false, false, false, false, null, TeamTier.UNLOCKED, "  club pilote  "))
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("tier", equalTo("UNLOCKED"))
        .body("tierNote", equalTo("club pilote"));

    given()
        .auth()
        .oauth2(platformAdminToken())
        .when()
        .get("/api/admin/teams/" + teamId)
        .then()
        .statusCode(200)
        .body("tier", equalTo("UNLOCKED"))
        .body("tierNote", equalTo("club pilote"));

    // Every reader of the team sees the plan; the note stays with the platform admin.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("tier", equalTo("UNLOCKED"))
        .body("memberLimit", nullValue())
        .body("$", not(hasKey("tierNote")));
  }

  /** A client unaware of the plan omits it: saving the flags must never downgrade the team. */
  @Test
  void updateTeamAttributes_withoutTier_keepsTierAndNote() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    String teamId = TsidUtils.toString(team1.getId());
    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(new AdminTeamAttributesRequest(false, false, false, false, null, null, "offert"))
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200);

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(
            "{\"visibilityEditable\":false,\"joinable\":true,\"addMemberAllowed\":false,"
                + "\"enableRoutePlanner\":false}")
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("joinable", equalTo(true))
        .body("tier", equalTo("UNLOCKED"))
        .body("tierNote", equalTo("offert"));
  }

  /** Back to FREE: the cap is shown again, nothing else changes (no refusal yet, lot 1). */
  @Test
  void updateTeamAttributes_backToFree_clearsNoteWhenBlank_andShowsTheMemberLimit() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    String teamId = TsidUtils.toString(team1.getId());

    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(new AdminTeamAttributesRequest(false, true, true, true, null, TeamTier.FREE, " "))
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(200)
        .body("tier", equalTo("FREE"))
        .body("tierNote", nullValue());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("tier", equalTo("FREE"))
        .body("memberLimit", equalTo(25));
  }

  @Test
  void updateTeamAttributes_withTooLongTierNote_shouldReturn400() {
    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(
            new AdminTeamAttributesRequest(
                false, false, false, false, null, TeamTier.UNLOCKED, "x".repeat(501)))
        .when()
        .patch("/api/admin/teams/" + TsidUtils.toString(team1.getId()) + "/attributes")
        .then()
        .statusCode(400);
  }

  @Test
  void updateTeamAttributes_withUnknownTier_shouldReturn400() {
    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .body(
            "{\"visibilityEditable\":false,\"joinable\":false,\"addMemberAllowed\":false,"
                + "\"enableRoutePlanner\":false,\"tier\":\"GOLD\"}")
        .when()
        .patch("/api/admin/teams/" + TsidUtils.toString(team1.getId()) + "/attributes")
        .then()
        .statusCode(400);
  }

  /** The deprecated planner flag still reads true after a team's own update. */
  @Test
  void updateTeam_asTeamAdmin_deprecatedEnableRoutePlannerStaysTrue() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            """
            {
              "name": "Team 1",
              "media": {"markdown": "", "assets": {"images": [], "attachments": []}},
              "visibility": "PUBLIC",
              "enableTrips": true,
              "enableAds": true,
              "enablePosts": true,
              "enableRides": true,
              "enableRoutes": true,
              "enableRoutePlanner": true
            }
            """)
        .when()
        .put("/api/teams/" + team1.getSlug())
        .then()
        .statusCode(200)
        .body("enableRoutePlanner", equalTo(true));
  }

  @Test
  void updateTeamAttributes_unauthenticated_shouldReturn401() {
    String teamId = TsidUtils.toString(team1.getId());
    AdminTeamAttributesRequest request =
        new AdminTeamAttributesRequest(true, true, true, true, true, null, null);

    given()
        .contentType("application/json")
        .body(request)
        .when()
        .patch("/api/admin/teams/" + teamId + "/attributes")
        .then()
        .statusCode(401);
  }

  // ==================== Archived teams ====================

  @Test
  void anArchivedTeamStaysListedAndReadable_soItCanBeRestored() {
    String teamId = TsidUtils.toString(team1.getId());
    given()
        .auth()
        .oauth2(platformAdminToken())
        .contentType("application/json")
        .when()
        .post("/api/admin/teams/" + teamId + "/toggle-deleted")
        .then()
        .statusCode(200)
        .body("deleted", equalTo(true));

    given()
        .auth()
        .oauth2(platformAdminToken())
        .queryParam("size", 100)
        .when()
        .get("/api/admin/teams")
        .then()
        .statusCode(200)
        .body("teams.find { it.id == '" + teamId + "' }.deleted", equalTo(true));

    given()
        .auth()
        .oauth2(platformAdminToken())
        .when()
        .get("/api/admin/teams/" + teamId)
        .then()
        .statusCode(200)
        .body("deleted", equalTo(true));
  }
}
