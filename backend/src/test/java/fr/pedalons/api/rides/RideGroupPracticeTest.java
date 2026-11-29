package fr.pedalons.api.rides;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateGroupRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateRequest;
import fr.pedalons.enums.Practice;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The practice of a ride group and of a template group (docs/LEDGER_*.md API-232). */
@QuarkusTest
class RideGroupPracticeTest extends AbstractResourceTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private RideRequest ride(Practice practice) {
    return new RideRequest(
        "Sortie pratique",
        MediaDto.builder().markdown("Sortie du dimanche").build(),
        wall(Instant.now().plus(java.time.Duration.ofDays(30))),
        Status.PUBLISHED,
        Visibility.TEAM,
        null,
        null,
        null,
        null,
        List.of(
            GroupRequest.builder()
                .name("Groupe")
                .time(LocalTime.of(7, 30))
                .practice(practice)
                .build()),
        null);
  }

  private Response send(boolean post, String path, Object body) {
    var spec =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(body)
            .when();
    return post ? spec.post(path) : spec.put(path);
  }

  @Test
  void ride_practiceIsStoredReadBackAndClearedByAnUpdateThatOmitsIt() {
    String base = "/api/teams/" + team1Slug + "/rides";
    String slug =
        send(true, base, ride(Practice.GRAVEL))
            .then()
            .statusCode(201)
            .body("groups[0].practice", Matchers.equalTo("GRAVEL"))
            .extract()
            .path("slug");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(base + "/" + slug)
        .then()
        .statusCode(200)
        .body("groups[0].practice", Matchers.equalTo("GRAVEL"));

    send(false, base + "/" + slug, ride(Practice.MTB))
        .then()
        .statusCode(200)
        .body("groups[0].practice", Matchers.equalTo("MTB"));

    send(false, base + "/" + slug, ride(null))
        .then()
        .statusCode(200)
        .body("groups[0].practice", Matchers.nullValue());
  }

  @Test
  void template_practiceIsStoredAndUpdated() {
    String base = "/api/teams/" + team1Slug + "/ride-templates";
    RideTemplateRequest create =
        new RideTemplateRequest(
            "Modèle pratique",
            "Description",
            Visibility.TEAM,
            Status.PUBLISHED,
            List.of(RideTemplateGroupRequest.builder().name("A").practice(Practice.ROAD).build()));
    String slug =
        send(true, base, create)
            .then()
            .statusCode(201)
            .body("groups[0].practice", Matchers.equalTo("ROAD"))
            .extract()
            .path("slug");

    String groupId =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .get(base + "/" + slug)
            .then()
            .statusCode(200)
            .body("groups[0].practice", Matchers.equalTo("ROAD"))
            .extract()
            .path("groups[0].id");

    RideTemplateRequest update =
        new RideTemplateRequest(
            "Modèle pratique",
            "Description",
            Visibility.TEAM,
            Status.PUBLISHED,
            List.of(new RideTemplateGroupRequest(groupId, "A", null, null, null, Practice.MTB)));
    send(false, base + "/" + slug, update)
        .then()
        .statusCode(200)
        .body("groups[0].practice", Matchers.equalTo("MTB"));
  }

  private RideRequest rideWithGroups(List<GroupRequest> groups) {
    return new RideRequest(
        "Sortie deux groupes",
        MediaDto.builder().markdown("Sortie").build(),
        wall(Instant.now().plus(java.time.Duration.ofDays(30))),
        Status.PUBLISHED,
        Visibility.TEAM,
        null,
        null,
        null,
        null,
        groups,
        null);
  }

  @Test
  void ride_absentPracticeStaysAbsentBesideAGroupWithOne() {
    String base = "/api/teams/" + team1Slug + "/rides";
    send(
            true,
            base,
            rideWithGroups(
                List.of(
                    GroupRequest.builder().name("A").practice(Practice.GRAVEL).build(),
                    GroupRequest.builder().name("B").build())))
        .then()
        .statusCode(201)
        .body("groups[0].practice", Matchers.equalTo("GRAVEL"))
        .body("groups[1].practice", Matchers.nullValue());
  }

  @Test
  void ride_unknownPracticeIsRefused() {
    String body =
        """
        {"title":"Sortie","description":{"markdown":"x"},"dateTime":"2999-09-06T07:30:00",
         "status":"PUBLISHED","visibility":"TEAM",
         "groups":[{"name":"A","practice":"BMX"}]}
        """;
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(body)
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(400);
  }

  @Test
  void registeredGroupRow_carriesThePractice() {
    String base = "/api/teams/" + team1Slug + "/rides";
    var created =
        send(
                true,
                base,
                rideWithGroups(
                    List.of(
                        GroupRequest.builder().name("A").build(),
                        GroupRequest.builder().name("B").practice(Practice.ROAD).build())))
            .then()
            .statusCode(201)
            .extract();
    String slug = created.path("slug");
    String groupId = created.path("groups[1].id");
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .when()
        .post(base + "/" + slug + "/groups/" + groupId + "/join")
        .then()
        .statusCode(201);

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/teams/" + team1Slug + "/publications?type=RIDE")
        .then()
        .statusCode(200)
        .body(
            "publications.find { it.slug == '" + slug + "' }.registeredGroup.practice",
            Matchers.equalTo("ROAD"));
  }

  @Test
  void template_updateWithoutPracticeClearsIt() {
    String base = "/api/teams/" + team1Slug + "/ride-templates";
    String slug =
        send(
                true,
                base,
                new RideTemplateRequest(
                    "Modèle effacé",
                    "Description",
                    Visibility.TEAM,
                    Status.PUBLISHED,
                    List.of(
                        RideTemplateGroupRequest.builder()
                            .name("A")
                            .practice(Practice.ROAD)
                            .build())))
            .then()
            .statusCode(201)
            .extract()
            .path("slug");
    String groupId =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .get(base + "/" + slug)
            .then()
            .extract()
            .path("groups[0].id");
    send(
            false,
            base + "/" + slug,
            new RideTemplateRequest(
                "Modèle effacé",
                "Description",
                Visibility.TEAM,
                Status.PUBLISHED,
                List.of(new RideTemplateGroupRequest(groupId, "A", null, null, null, null))))
        .then()
        .statusCode(200)
        .body("groups[0].practice", Matchers.nullValue());
  }
}
