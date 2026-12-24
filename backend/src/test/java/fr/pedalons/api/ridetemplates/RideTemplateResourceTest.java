package fr.pedalons.api.ridetemplates;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateGroupRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class RideTemplateResourceTest extends AbstractResourceTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private RideTemplateRequest createValidRequest(String name) {
    return new RideTemplateRequest(
        name,
        "Template description in **markdown**",
        Visibility.TEAM,
        Status.PUBLISHED,
        List.of(
            RideTemplateGroupRequest.builder()
                .name("Group A")
                .averageSpeed(25.0f)
                .maxParticipants(20)
                .build(),
            RideTemplateGroupRequest.builder()
                .name("Group B")
                .averageSpeed(30.0f)
                .maxParticipants(15)
                .build()));
  }

  // ==================== Modules ====================

  @Test
  void templates_whenRidesAreSwitchedOff_areClosedToCreateAndListedEmpty() {
    dataService.setTeamFeatureFlags(team1, false, true, true, true, true);
    assertTemplatesClosed();
  }

  @Test
  void templates_whenRoutesAreSwitchedOff_areClosedToCreateAndListedEmpty() {
    dataService.setTeamFeatureFlags(team1, true, false, true, true, true);
    assertTemplatesClosed();
  }

  /** The platform admin's bypass stops at a module that is off (docs/LEDGER_*.md API-290). */
  @Test
  void templates_whenRidesAreSwitchedOff_areClosedToCreateForThePlatformAdminToo() {
    String root = testTokens.site(dataService.createPlatformAdminUser("root@example.com", "Root"));
    dataService.setTeamFeatureFlags(team1, false, true, true, true, true);
    given()
        .auth()
        .oauth2(root)
        .contentType("application/json")
        .body(createValidRequest("Closed"))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
    given()
        .auth()
        .oauth2(root)
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(200)
        .body("templates", hasSize(0))
        .body("total", equalTo(0));
  }

  private void assertTemplatesClosed() {
    // The same answer as the other lists: an empty page, not a refusal (API-290).
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(200)
        .body("templates", hasSize(0))
        .body("total", equalTo(0));
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(createValidRequest("Closed"))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
  }

  // ==================== List Templates Tests ====================

  @Test
  void listTemplates_asAdmin_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(200)
        .body("templates", is(notNullValue()))
        .body("total", greaterThanOrEqualTo(0))
        .body("page", equalTo(0))
        .body("size", equalTo(20));
  }

  @Test
  void listTemplates_asOrganizer_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(200)
        .body("templates", is(notNullValue()));
  }

  @Test
  void listTemplates_asMember_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
  }

  @Test
  void listTemplates_withoutAuth_shouldReturn401() {
    given().when().get("/api/teams/" + team1Slug + "/ride-templates").then().statusCode(401);
  }

  @Test
  void listTemplates_asNonMember_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
  }

  @Test
  void listTemplates_toNonexistentTeam_shouldReturn404() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/nonexistent-team/ride-templates")
        .then()
        .statusCode(404);
  }

  @Test
  void listTemplates_withSearch_shouldSucceed() {
    // Create a template first
    RideTemplateRequest request = createValidRequest("Searchable Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201);

    // Search for it
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("search", "Searchable")
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(200)
        .body("templates", is(notNullValue()));
  }

  // ==================== Next number (docs/LEDGER_*.md API-108) ====================

  private String createNumberedTemplate(String name, @Nullable Integer nextNumber) {
    RideTemplateRequest base = createValidRequest(name);
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideTemplateRequest(
                base.name(),
                base.markdown(),
                base.visibility(),
                base.status(),
                base.groups(),
                null,
                nextNumber))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201)
        .body("nextNumber", nextNumber == null ? nullValue() : equalTo(nextNumber))
        .extract()
        .path("slug");
  }

  private String createRideFrom(String teamSlug, @Nullable String templateId) {
    return createRideFrom(teamSlug, "Sortie numérotée", templateId);
  }

  private String createRideFrom(String teamSlug, String name, @Nullable String templateId) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideRequest(
                name,
                MediaDto.builder().build(),
                wall(Instant.now().plus(3, ChronoUnit.DAYS)),
                Status.PUBLISHED,
                Visibility.TEAM,
                null,
                null,
                null,
                List.of(new GroupRequest(null, "A", null, null, null, null)),
                null,
                templateId))
        .when()
        .post("/api/teams/" + teamSlug + "/rides")
        .then()
        .statusCode(201)
        .extract()
        .path("slug");
  }

  private ValidatableResponse getRideResponse(String teamSlug, String rideSlug) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + teamSlug + "/rides/" + rideSlug)
        .then()
        .statusCode(200);
  }

  private void updateRideWith(String rideSlug, @Nullable String templateId) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideRequest(
                "Sortie renommée",
                MediaDto.builder().build(),
                wall(Instant.now().plus(3, ChronoUnit.DAYS)),
                Status.PUBLISHED,
                Visibility.TEAM,
                null,
                null,
                null,
                List.of(new GroupRequest(null, "A", null, null, null, null)),
                null,
                templateId))
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + rideSlug)
        .then()
        .statusCode(200);
  }

  private ValidatableResponse getTemplateResponse(String slug) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(200);
  }

  @Test
  void nextNumber_isRaisedByEachRideCreatedFromTheTemplate() {
    String slug = createNumberedTemplate("Jeudi", 41);
    String id = getTemplateResponse(slug).extract().path("id");

    createRideFrom(team1Slug, id);
    createRideFrom(team1Slug, id);
    // A ride created without the template leaves its number alone.
    createRideFrom(team1Slug, null);

    getTemplateResponse(slug).body("nextNumber", equalTo(43));
  }

  @Test
  void nextNumber_null_staysNullWhenARideIsCreatedFromTheTemplate() {
    String slug = createNumberedTemplate("Samedi", null);
    String id = getTemplateResponse(slug).extract().path("id");

    createRideFrom(team1Slug, id);

    getTemplateResponse(slug).body("nextNumber", nullValue());
  }

  @Test
  void nextNumber_isNotRaisedByARideOfAnotherTeam() {
    String slug = createNumberedTemplate("Dimanche", 7);
    String id = getTemplateResponse(slug).extract().path("id");

    // USER1 can create rides in team2 too, but the template is team1's.
    createRideFrom(team2Slug, id);

    getTemplateResponse(slug).body("nextNumber", equalTo(7));
  }

  // ==================== The ride remembers its template (docs/LEDGER_*.md API-244)
  // ====================

  @Test
  void ride_createdFromATemplate_rendersItsTemplateId() {
    String slug = createNumberedTemplate("Mardi", 5);
    String id = getTemplateResponse(slug).extract().path("id");

    String rideSlug = createRideFrom(team1Slug, id);

    getRideResponse(team1Slug, rideSlug).body("templateId", equalTo(id));
    getTemplateResponse(slug).body("nextNumber", equalTo(6));
  }

  @Test
  void ride_createdWithoutATemplate_hasNoTemplateId() {
    String rideSlug = createRideFrom(team1Slug, null);

    getRideResponse(team1Slug, rideSlug).body("templateId", nullValue());
  }

  @Test
  void ride_createdFromATemplateOfAnotherTeam_forgetsItAndLeavesTheNumber() {
    String slug = createNumberedTemplate("Mercredi", 9);
    String id = getTemplateResponse(slug).extract().path("id");

    String rideSlug = createRideFrom(team2Slug, id);

    getRideResponse(team2Slug, rideSlug).body("templateId", nullValue());
    getTemplateResponse(slug).body("nextNumber", equalTo(9));
  }

  @Test
  void ride_createdFromAnUnknownTemplate_isCreatedWithoutIt() {
    String rideSlug = createRideFrom(team1Slug, TsidUtils.toString(123456789L));

    getRideResponse(team1Slug, rideSlug).body("templateId", nullValue());
  }

  /** WEB-269: "Enregistrer comme modèle" attaches the origin ride; the next one follows it. */
  @Test
  void ride_update_attachesARideWithoutTemplate_andRaisesTheNumberOnce() {
    String slug = createNumberedTemplate("Social ride", 47);
    String id = getTemplateResponse(slug).extract().path("id");
    String rideSlug = createRideFrom(team1Slug, null);

    updateRideWith(rideSlug, id);
    getRideResponse(team1Slug, rideSlug).body("templateId", equalTo(id));
    getTemplateResponse(slug).body("nextNumber", equalTo(48));

    // Saved again with the same template: already attached, the number is not raised twice.
    updateRideWith(rideSlug, id);
    getTemplateResponse(slug).body("nextNumber", equalTo(48));
  }

  @Test
  void ride_update_withoutTemplateId_neverDetaches() {
    String slug = createNumberedTemplate("Jeudi soir", 1);
    String id = getTemplateResponse(slug).extract().path("id");
    String rideSlug = createRideFrom(team1Slug, id);

    updateRideWith(rideSlug, null);

    getRideResponse(team1Slug, rideSlug).body("templateId", equalTo(id));
    getTemplateResponse(slug).body("nextNumber", equalTo(2));
  }

  @Test
  void ride_update_withAnotherTeamsOrUnknownTemplate_leavesEverythingAlone() {
    String slug = createNumberedTemplate("Vendredi soir", 5);
    String id = getTemplateResponse(slug).extract().path("id");
    String rideSlug = createRideFrom(team2Slug, null);

    // team1's template, ride of team2: refused silently, like on a creation.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideRequest(
                "Sortie",
                MediaDto.builder().build(),
                wall(Instant.now().plus(3, ChronoUnit.DAYS)),
                Status.PUBLISHED,
                Visibility.TEAM,
                null,
                null,
                null,
                List.of(new GroupRequest(null, "A", null, null, null, null)),
                null,
                id))
        .when()
        .put("/api/teams/" + team2Slug + "/rides/" + rideSlug)
        .then()
        .statusCode(200);
    getRideResponse(team2Slug, rideSlug).body("templateId", nullValue());
    getTemplateResponse(slug).body("nextNumber", equalTo(5));

    String own = createRideFrom(team1Slug, null);
    updateRideWith(own, TsidUtils.toString(123456789L));
    getRideResponse(team1Slug, own).body("templateId", nullValue());
  }

  @Test
  void ride_whoseTemplateIsDeleted_staysReadableWithoutTemplateId() {
    String slug = createNumberedTemplate("Éphémère", 3);
    String id = getTemplateResponse(slug).extract().path("id");
    String rideSlug = createRideFrom(team1Slug, id);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(204);

    getRideResponse(team1Slug, rideSlug).body("templateId", nullValue());
  }

  @Test
  void nextNumber_negative_shouldReturn400() {
    RideTemplateRequest base = createValidRequest("Négatif");
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideTemplateRequest(
                base.name(),
                base.markdown(),
                base.visibility(),
                base.status(),
                base.groups(),
                null,
                -1))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(400);
  }

  // ==================== Create Template Tests ====================

  @Test
  void createTemplate_asAdmin_shouldSucceed() {
    RideTemplateRequest request = createValidRequest("Admin Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201)
        .body("slug", notNullValue())
        .body("name", equalTo("Admin Template"))
        .body("markdown", equalTo("Template description in **markdown**"))
        .body("visibility", equalTo("TEAM"))
        .body("status", equalTo("PUBLISHED"))
        .body("groups", hasSize(2))
        .body("groups[0].name", equalTo("Group A"))
        .body("groups[0].averageSpeed", equalTo(25.0f))
        .body("groups[0].maxParticipants", equalTo(20))
        .body("groups[1].name", equalTo("Group B"));
  }

  @Test
  void createTemplate_asOrganizer_shouldSucceed() {
    RideTemplateRequest request = createValidRequest("Organizer Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201)
        .body("name", equalTo("Organizer Template"));
  }

  @Test
  void createTemplate_asMember_shouldBeDenied() {
    RideTemplateRequest request = createValidRequest("Member Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
  }

  @Test
  void createTemplate_withoutAuth_shouldReturn401() {
    RideTemplateRequest request = createValidRequest("Unauth Template");

    given()
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(401);
  }

  @Test
  void createTemplate_asNonMember_shouldReturn403() {
    RideTemplateRequest request = createValidRequest("NonMember Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(403);
  }

  @Test
  void createTemplate_toNonexistentTeam_shouldReturn404() {
    RideTemplateRequest request = createValidRequest("Test Template");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/nonexistent-team/ride-templates")
        .then()
        .statusCode(404);
  }

  @Test
  void createTemplate_withEmptyGroups_shouldSucceed() {
    RideTemplateRequest request =
        new RideTemplateRequest("No Groups Template", "", Visibility.TEAM, Status.DRAFT, List.of());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201)
        .body("name", equalTo("No Groups Template"))
        .body("groups", hasSize(0));
  }

  /** docs/LEDGER_*.md SEC-19: a template's markdown has the same bound as a content's. */
  @Test
  void createTemplate_markdownPastTheBound_shouldReturn400() {
    RideTemplateRequest valid = createValidRequest("Too Long Template");
    RideTemplateRequest request =
        new RideTemplateRequest(
            valid.name(),
            "a".repeat(MediaDto.MAX_MARKDOWN_LENGTH + 1),
            valid.visibility(),
            valid.status(),
            valid.groups());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(400)
        .body("code", equalTo("VALIDATION"))
        .body("errorDetails.fieldErrors.field", hasItem("markdown"));
  }

  // ==================== Get Template Tests ====================

  @Test
  void getTemplate_asAdmin_shouldSucceed() {
    RideTemplateRequest request = createValidRequest("Get Test Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(200)
        .body("slug", equalTo(templateSlug))
        .body("name", equalTo("Get Test Template"));
  }

  @Test
  void getTemplate_asOrganizer_shouldSucceed() {
    RideTemplateRequest request = createValidRequest("Organizer Get Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(200)
        .body("name", equalTo("Organizer Get Template"));
  }

  @Test
  void getTemplate_asMember_shouldReturn403() {
    RideTemplateRequest request = createValidRequest("Member Get Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  @Test
  void getTemplate_nonexistent_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/nonexistent-slug")
        .then()
        .statusCode(403);
  }

  @Test
  void getTemplate_asNonMember_shouldReturn403() {
    RideTemplateRequest request = createValidRequest("NonMember Get Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  // ==================== Update Template Tests ====================

  @Test
  void updateTemplate_asAdmin_shouldSucceed() {
    RideTemplateRequest createRequest = createValidRequest("Original Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    RideTemplateRequest updateRequest =
        new RideTemplateRequest(
            "Updated Template",
            "New description",
            Visibility.PUBLIC,
            Status.DRAFT,
            List.of(
                RideTemplateGroupRequest.builder()
                    .name("Updated Group")
                    .averageSpeed(35.0f)
                    .maxParticipants(10)
                    .build()));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(updateRequest)
        .when()
        .put("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(200)
        .body("name", equalTo("Updated Template"))
        .body("markdown", equalTo("New description"))
        .body("visibility", equalTo("PUBLIC"))
        .body("status", equalTo("DRAFT"))
        .body("groups", hasSize(1))
        .body("groups[0].name", equalTo("Updated Group"));
  }

  @Test
  void updateTemplate_asOrganizer_shouldSucceed() {
    RideTemplateRequest createRequest = createValidRequest("Organizer Update Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    RideTemplateRequest updateRequest =
        new RideTemplateRequest(
            "Updated by Organizer", "", Visibility.TEAM, Status.PUBLISHED, List.of());

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(updateRequest)
        .when()
        .put("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(200)
        .body("name", equalTo("Updated by Organizer"));
  }

  @Test
  void updateTemplate_asMember_shouldBeDenied() {
    RideTemplateRequest createRequest = createValidRequest("Member Update Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    RideTemplateRequest updateRequest =
        new RideTemplateRequest(
            "Hacked by Member", "", Visibility.TEAM, Status.PUBLISHED, List.of());

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(updateRequest)
        .when()
        .put("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  @Test
  void updateTemplate_nonexistent_shouldReturn403() {
    RideTemplateRequest updateRequest =
        new RideTemplateRequest("Nonexistent", "", Visibility.TEAM, Status.PUBLISHED, List.of());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(updateRequest)
        .when()
        .put("/api/teams/" + team1Slug + "/ride-templates/nonexistent-slug")
        .then()
        .statusCode(403);
  }

  // ==================== Delete Template Tests ====================

  @Test
  void deleteTemplate_asAdmin_shouldSucceed() {
    RideTemplateRequest createRequest = createValidRequest("Delete Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(204);

    // Verify template is no longer accessible (403 for security by obscurity)
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  @Test
  void deleteTemplate_asOrganizer_shouldSucceed() {
    RideTemplateRequest createRequest = createValidRequest("Organizer Delete Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(204);
  }

  @Test
  void deleteTemplate_asMember_shouldBeDenied() {
    RideTemplateRequest createRequest = createValidRequest("Member Delete Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  @Test
  void deleteTemplate_asNonMember_shouldReturn403() {
    RideTemplateRequest createRequest = createValidRequest("NonMember Delete Template");

    String templateSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(createRequest)
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug)
        .then()
        .statusCode(403);
  }

  @Test
  void deleteTemplate_nonexistent_shouldReturn403() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/nonexistent-slug")
        .then()
        .statusCode(403);
  }

  // ==================== Places (API-233) ====================

  private RideTemplateRequest withPlaces(
      String name, @Nullable String start, @Nullable String end) {
    RideTemplateRequest base = createValidRequest(name);
    return new RideTemplateRequest(
        base.name(),
        base.markdown(),
        base.visibility(),
        base.status(),
        base.groups(),
        null,
        null,
        start,
        end);
  }

  private String postTemplate(RideTemplateRequest request) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201)
        .extract()
        .path("slug");
  }

  @Test
  void createTemplate_withPlaces_returnsThem() {
    var start = dataService.createPlace(team1, user1, "Départ modèle");
    var end = dataService.createPlace(team1, user1, "Arrivée modèle");
    RideTemplateRequest request =
        withPlaces(
            "With places", TsidUtils.toString(start.getId()), TsidUtils.toString(end.getId()));

    String slug = postTemplate(request);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(200)
        .body("startPlace.id", equalTo(TsidUtils.toString(start.getId())))
        .body("startPlace.name", equalTo("Départ modèle"))
        .body("endPlace.id", equalTo(TsidUtils.toString(end.getId())))
        .body("endPlace.name", equalTo("Arrivée modèle"));
  }

  @Test
  void updateTemplate_withNullPlaces_clearsThem() {
    var start = dataService.createPlace(team1, user1, "Départ à vider");
    String slug = postTemplate(withPlaces("To clear", TsidUtils.toString(start.getId()), null));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(withPlaces("To clear", null, null))
        .when()
        .put("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(200)
        .body("startPlace", nullValue())
        .body("endPlace", nullValue());
  }

  @Test
  void createTemplate_withAPlaceOfAnotherTeam_shouldReturn404() {
    var foreign = dataService.createPlace(team2, user1, "Lieu d'une autre équipe");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(withPlaces("Foreign place", TsidUtils.toString(foreign.getId()), null))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(404);
  }

  @Test
  void deletePlace_leavesTheTemplateWithoutIt() {
    var start = dataService.createPlace(team1, user1, "Départ supprimé");
    String placeId = TsidUtils.toString(start.getId());
    String slug = postTemplate(withPlaces("Place deleted", placeId, null));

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
        .get("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(200)
        .body("startPlace", nullValue());
  }

  // ==================== Route and leader of a group (docs/LEDGER_*.md API-339)
  // ====================

  private String templatesUrl() {
    return "/api/teams/" + team1Slug + "/ride-templates";
  }

  private static RideTemplateRequest linked(
      Visibility visibility, RideTemplateGroupRequest... groups) {
    return new RideTemplateRequest("Jeudi", "", visibility, Status.PUBLISHED, List.of(groups));
  }

  private RequestSpecification asAdmin() {
    return given().auth().oauth2(getAccessToken(USER1)).contentType("application/json");
  }

  private ValidatableResponse readLinked() {
    return asAdmin().when().get(templatesUrl() + "/jeudi").then().statusCode(200);
  }

  private ValidatableResponse put(Object body) {
    return asAdmin().body(body).when().put(templatesUrl() + "/jeudi").then();
  }

  /** « Jeudi »: group A with {@code route} and user2 as leader, group B with neither. */
  private List<String> createLinked(Visibility visibility, Route route) {
    return asAdmin()
        .body(
            linked(
                visibility,
                RideTemplateGroupRequest.builder()
                    .name("A")
                    .routeSlug(route.getSlug())
                    .leaderId(TsidUtils.toString(user2.getId()))
                    .build(),
                RideTemplateGroupRequest.builder().name("B").build()))
        .when()
        .post(templatesUrl())
        .then()
        .statusCode(201)
        .extract()
        .path("groups.id");
  }

  private void assertLinksKept(ValidatableResponse response, Route route) {
    response
        .body("groups[0].routeSlug", equalTo(route.getSlug()))
        .body("groups[0].leader.id", equalTo(TsidUtils.toString(user2.getId())))
        .body("groups[0].routeUnavailable", equalTo(false))
        .body("groups[0].leaderUnavailable", equalTo(false));
  }

  @Test
  void links_areStoredAndReturned_onTheDetailAndTheList() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    createLinked(Visibility.TEAM, route);

    assertLinksKept(readLinked(), route);
    readLinked()
        .body("groups[1].routeSlug", nullValue())
        .body("groups[1].leader", nullValue())
        .body("groups[1].routeUnavailable", equalTo(false))
        .body("groups[1].leaderUnavailable", equalTo(false));
    asAdmin()
        .when()
        .get(templatesUrl())
        .then()
        .statusCode(200)
        .body("templates[0].groups[0].routeSlug", equalTo(route.getSlug()))
        .body("templates[0].groups[0].leader.id", equalTo(TsidUtils.toString(user2.getId())));
  }

  /** An installed app rewrites the template without knowing these fields. */
  @Test
  void links_absentOrNull_areLeftUnchangedByAPut() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    List<String> ids = createLinked(Visibility.TEAM, route);

    for (String unknown :
        List.of(
            "", ",\"routeSlug\":null,\"clearRoute\":null,\"leaderId\":null,\"clearLeader\":null")) {
      String body =
          """
          {"name":"Jeudi","markdown":"","visibility":"TEAM","status":"PUBLISHED","groups":[
            {"id":"%s","name":"A"%s},{"id":"%s","name":"B"%s}]}
          """
              .formatted(ids.get(0), unknown, ids.get(1), unknown);
      assertLinksKept(put(body).statusCode(200), route);
    }
    assertLinksKept(readLinked(), route);
  }

  @Test
  void links_areRemovedByTheClearFlags_onThatGroupOnly() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    List<String> ids = createLinked(Visibility.TEAM, route);

    put(linked(
            Visibility.TEAM,
            RideTemplateGroupRequest.builder()
                .id(ids.get(0))
                .name("A")
                .clearRoute(true)
                .clearLeader(true)
                .build(),
            RideTemplateGroupRequest.builder()
                .id(ids.get(1))
                .name("B")
                .routeSlug(route.getSlug())
                .build()))
        .statusCode(200)
        .body("groups[0].routeSlug", nullValue())
        .body("groups[0].leader", nullValue())
        .body("groups[1].routeSlug", equalTo(route.getSlug()));
  }

  @Test
  void links_aValueWithItsClearFlag_is400() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    List<String> ids = createLinked(Visibility.TEAM, route);

    for (RideTemplateGroupRequest both :
        List.of(
            RideTemplateGroupRequest.builder()
                .id(ids.get(0))
                .name("Autre")
                .routeSlug(route.getSlug())
                .clearRoute(true)
                .build(),
            RideTemplateGroupRequest.builder()
                .id(ids.get(0))
                .name("Autre")
                .leaderId(TsidUtils.toString(user3.getId()))
                .clearLeader(true)
                .build())) {
      put(linked(Visibility.TEAM, both)).statusCode(400).body("code", equalTo("BAD_REQUEST"));
    }
    assertLinksKept(readLinked(), route);
    readLinked().body("groups.name", contains("A", "B"));
  }

  @Test
  void links_followTheGroupIds_whenAPutReordersRenamesAndAddsAGroup() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    List<String> ids = createLinked(Visibility.TEAM, route);

    put(linked(
            Visibility.TEAM,
            RideTemplateGroupRequest.builder().id(ids.get(1)).name("B").build(),
            RideTemplateGroupRequest.builder().name("C").routeSlug(route.getSlug()).build(),
            RideTemplateGroupRequest.builder().id(ids.get(0)).name("A bis").build()))
        .statusCode(200)
        .body("groups.name", contains("B", "C", "A bis"));
    readLinked()
        .body("groups.name", contains("B", "C", "A bis"))
        .body("groups.id", hasItems(ids.get(0), ids.get(1)))
        .body("groups[1].routeSlug", equalTo(route.getSlug()))
        .body("groups[1].leader", nullValue())
        .body("groups[2].routeSlug", equalTo(route.getSlug()))
        .body("groups[2].leader.id", equalTo(TsidUtils.toString(user2.getId())));
  }

  @Test
  void links_refuseARouteOrALeaderThatIsNotTheTeams() {
    Route foreign = dataService.createRoute(team2, user1, "Ailleurs");
    Route gone = dataService.createRoute(team1, user1, "Supprimé");
    dataService.deleteManagedRoute(gone);

    // USER1 administers team1, so is shown its deleted routes: refused all the same.
    for (String slug : List.of(foreign.getSlug(), "unknown", gone.getSlug())) {
      asAdmin()
          .body(
              linked(
                  Visibility.TEAM,
                  RideTemplateGroupRequest.builder().name("A").routeSlug(slug).build()))
          .when()
          .post(templatesUrl())
          .then()
          .statusCode(404);
    }
    asAdmin()
        .body(
            linked(
                Visibility.TEAM,
                RideTemplateGroupRequest.builder()
                    .name("A")
                    .leaderId(TsidUtils.toString(user4.getId()))
                    .build()))
        .when()
        .post(templatesUrl())
        .then()
        .statusCode(400)
        .body("code", equalTo("RIDE_GROUP_LEADER_NOT_MEMBER"));
  }

  @Test
  void links_aTeamRouteUnderAPublicTemplate_isRefused_thenAligned() {
    Route route = dataService.createRoute(team1, user1, "Réservé", Visibility.TEAM);
    RideTemplateRequest request =
        linked(
            Visibility.PUBLIC,
            RideTemplateGroupRequest.builder().name("A").routeSlug(route.getSlug()).build());

    asAdmin()
        .body(request)
        .when()
        .post(templatesUrl())
        .then()
        .statusCode(400)
        .body("code", equalTo("INCOMPATIBLE_VISIBILITY"))
        .body("errorDetails.routes[0].slug", equalTo(route.getSlug()));

    asAdmin()
        .body(
            new RideTemplateRequest(
                request.name(),
                request.markdown(),
                request.visibility(),
                request.status(),
                request.groups(),
                null,
                null,
                null,
                null,
                true))
        .when()
        .post(templatesUrl())
        .then()
        .statusCode(201)
        .body("groups[0].routeSlug", equalTo(route.getSlug()));
    asAdmin()
        .when()
        .get("/api/teams/" + team1Slug + "/routes/" + route.getSlug())
        .then()
        .body("visibility", equalTo("PUBLIC_UNLISTED"));
  }

  @Test
  void links_aStoredTeamRoute_isUnavailableWhileTheTemplateIsPublic() {
    Route route = dataService.createRoute(team1, user1, "Réservé", Visibility.TEAM);
    List<String> ids = createLinked(Visibility.TEAM, route);
    String body =
        """
        {"name":"Jeudi","markdown":"","visibility":"%s","status":"PUBLISHED",
         "groups":[{"id":"%s","name":"A"}]}
        """;

    put(body.formatted("PUBLIC", ids.get(0)))
        .statusCode(200)
        .body("groups[0].routeSlug", nullValue())
        .body("groups[0].routeUnavailable", equalTo(true));
    assertLinksKept(put(body.formatted("TEAM", ids.get(0))).statusCode(200), route);
  }

  @Test
  void links_aRouteDeletedThenRestoredThenPurged() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    createLinked(Visibility.TEAM, route);
    String routeUrl = "/api/teams/" + team1Slug + "/routes/" + route.getSlug();

    // A template is no usage: nothing holds the route back.
    asAdmin().when().delete(routeUrl).then().statusCode(204);
    readLinked()
        .body("groups[0].routeSlug", nullValue())
        .body("groups[0].routeUnavailable", equalTo(true));

    asAdmin().when().post(routeUrl + "/undelete").then().statusCode(200);
    assertLinksKept(readLinked(), route);

    asAdmin().when().delete(routeUrl).then().statusCode(204);
    asAdmin().when().delete(routeUrl + "/permanent").then().statusCode(204);
    readLinked()
        .body("groups[0].routeSlug", nullValue())
        .body("groups[0].routeUnavailable", equalTo(false));
  }

  @Test
  void links_aLeaderWhoLeftTheTeam_isUnavailable_andDoesNotBlockASave() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    List<String> ids = createLinked(Visibility.TEAM, route);
    dataService.removeMember(user2, team1);

    readLinked()
        .body("groups[0].leader", nullValue())
        .body("groups[0].leaderUnavailable", equalTo(true));
    put(linked(
            Visibility.TEAM, RideTemplateGroupRequest.builder().id(ids.get(0)).name("A").build()))
        .statusCode(200)
        .body("groups[0].leaderUnavailable", equalTo(true));
  }

  /** Leader names are for the organizers, who are members (docs/LEDGER_*.md API-144). */
  @Test
  void links_areClosedToAPlainMemberAndToAnotherTeam() {
    createLinked(Visibility.PUBLIC, dataService.createRoute(team1, user1, "Boucle"));

    for (String user : List.of(USER3, USER4)) {
      for (String url : List.of(templatesUrl(), templatesUrl() + "/jeudi")) {
        given().auth().oauth2(getAccessToken(user)).when().get(url).then().statusCode(403);
      }
    }
  }

  @Test
  void links_areNotFoundFromAnotherDomain() {
    createLinked(Visibility.PUBLIC, dataService.createRoute(team1, user1, "Boucle"));
    Domain other = dataService.createDomain("other.localhost", "Other", "http://other.localhost");
    User otherUser = dataService.createUser(other, EMAIL1, "Organizer elsewhere");

    given()
        .header("X-Forwarded-Host", "other.localhost")
        .auth()
        .oauth2(testTokens.site(otherUser))
        .when()
        .get(templatesUrl() + "/jeudi")
        .then()
        .statusCode(404);
  }
}
