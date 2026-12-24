package fr.pedalons.api.rides;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.ridetemplate.RideTemplateGroup;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateGroupRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The two per-team switches, group sizes and capitaines (docs/LEDGER_*.md API-237): off, the value
 * is hidden from every DTO, ignored on write with the stored one kept, never enforced — and
 * switching back on restores it.
 */
@QuarkusTest
class RideGroupTogglesTest extends AbstractResourceTest {

  private Instant soon;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    soon = Instant.now().plus(7, ChronoUnit.DAYS);
  }

  private RequestSpecification asMember() {
    return given().auth().oauth2(getAccessToken(USER3)).contentType("application/json");
  }

  private String rideUrl(String slug) {
    return "/api/teams/" + team1Slug + "/rides/" + slug;
  }

  private String joinUrl(String slug, RideGroup group) {
    return rideUrl(slug) + "/groups/" + TsidUtils.toString(group.getId()) + "/join";
  }

  /** A ride with one group capped at 2 and led by user2, 2 registered: full while sizes are on. */
  private RideGroup fullLedGroup(String slug) {
    Ride ride = dataService.createRide(team1, user1, "Sortie " + slug, slug, soon);
    RideGroup group = dataService.createRideGroupWithMaxParticipants(user1, ride, "Rapides", 2);
    dataService.setRideGroupLeader(group, user2);
    dataService.createParticipation(group, user1);
    dataService.createParticipation(group, user2);
    return group;
  }

  // ---------------------------------------------------------------- capacity: reads

  @Test
  void capacityOn_isTheDefault_andShowsTheSizeAndFull() {
    fullLedGroup("on");

    asMember()
        .when()
        .get(rideUrl("on"))
        .then()
        .statusCode(200)
        .body("groups[0].maxParticipants", equalTo(2))
        .body("groups[0].full", equalTo(true))
        .body("maxParticipants", equalTo(2))
        .body("full", equalTo(true));
  }

  @Test
  void capacityOff_hidesTheSizeEverywhere_butKeepsTheCount() {
    RideGroup group = fullLedGroup("off");
    dataService.setTeamGroupToggles(team1, false, true);

    asMember()
        .when()
        .get(rideUrl("off"))
        .then()
        .statusCode(200)
        .body("groups[0].maxParticipants", nullValue())
        .body("groups[0].full", equalTo(false))
        .body("groups[0].countParticipants", equalTo(2))
        .body("maxParticipants", nullValue())
        .body("full", equalTo(false))
        .body("groupSummaries[0].maxParticipants", nullValue())
        .body("groupSummaries[0].full", equalTo(false));

    // The list row of the publications, and the group the caller joined on it.
    dataService.createParticipation(group, user3);
    asMember()
        .queryParam("type", "RIDE")
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .statusCode(200)
        .body("publications[0].maxParticipants", nullValue())
        .body("publications[0].full", equalTo(false))
        .body("publications[0].groupSummaries[0].maxParticipants", nullValue())
        .body("publications[0].registeredGroup.maxParticipants", nullValue())
        .body("publications[0].registeredGroup.full", equalTo(false));
  }

  // ---------------------------------------------------------------- capacity: not enforced

  @Test
  void capacityOff_isNotEnforced_joinAndSwitchIntoAGroupAtItsStoredCap() {
    RideGroup full = fullLedGroup("not-enforced");
    Ride ride = full.getRide();
    RideGroup other = dataService.createRideGroup(user1, ride, "Tranquilles", 1);

    // On: refused.
    asMember().when().post(joinUrl("not-enforced", full)).then().statusCode(409);

    dataService.setTeamGroupToggles(team1, false, true);
    asMember().when().post(joinUrl("not-enforced", full)).then().statusCode(201);

    // Switching into a group at its stored cap is allowed too.
    // user4 joins the team and is in `other` only: a real move (201), not the no-op of a caller
    // already in the target group (200).
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);
    dataService.createParticipation(other, user4);
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .when()
        .post(rideUrl("not-enforced") + "/groups/" + TsidUtils.toString(full.getId()) + "/switch")
        .then()
        .statusCode(201);
  }

  @Test
  void capacityOff_withFullGroupFilterAndDashboardIgnoreThatTeam() {
    fullLedGroup("filtered");
    asMember()
        .queryParam("withFullGroup", true)
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .statusCode(200)
        .body("publications.slug", contains("filtered"));

    dataService.setTeamGroupToggles(team1, false, true);
    asMember()
        .queryParam("withFullGroup", true)
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .statusCode(200)
        .body("publications", empty());

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/teams/" + team1Slug + "/dashboard")
        .then()
        .statusCode(200)
        .body("organizer.ridesWithFullGroup", nullValue());
  }

  // ---------------------------------------------------------------- capacity: writes preserved

  private RideRequest rideWith(String name, String groupId, Integer max, String leaderId) {
    return new RideRequest(
        name,
        MediaDto.builder().markdown("Sortie").build(),
        wall(soon),
        Status.PUBLISHED,
        Visibility.TEAM,
        null,
        null,
        null,
        List.of(
            GroupRequest.builder()
                .id(groupId)
                .name("Rapides")
                .time(LocalTime.of(7, 30))
                .maxParticipants(max)
                .leaderId(leaderId)
                .build()),
        null);
  }

  private void put(String slug, RideRequest request) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .put(rideUrl(slug))
        .then()
        .statusCode(200);
  }

  @Test
  void capacityOff_ignoresWrites_keepsTheStoredSize_andCreatesNoSize() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "kept", soon);
    RideGroup group = dataService.createRideGroupWithMaxParticipants(user1, ride, "Rapides", 10);
    String groupId = TsidUtils.toString(group.getId());

    dataService.setTeamGroupToggles(team1, false, true);
    put("kept", rideWith("Sortie", groupId, 3, null));
    dataService.setTeamGroupToggles(team1, true, true);

    asMember().when().get(rideUrl("kept")).then().body("groups[0].maxParticipants", equalTo(10));

    // A group created while off carries no size once it is back on.
    dataService.setTeamGroupToggles(team1, false, true);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(rideWith("Nouvelle", null, 5, null))
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(201);
    dataService.setTeamGroupToggles(team1, true, true);
    asMember()
        .queryParam("type", "RIDE")
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .body("publications.find { it.name == 'Nouvelle' }.maxParticipants", nullValue());
  }

  // ---------------------------------------------------------------- capitaine

  @Test
  void leaderOff_hidesTheCapitaine_onTheDetailAndOnTheListRow() {
    RideGroup group = fullLedGroup("leader");
    dataService.createParticipation(group, user3);

    asMember()
        .when()
        .get(rideUrl("leader"))
        .then()
        .body("groups[0].leader.id", equalTo(TsidUtils.toString(user2.getId())));

    dataService.setTeamGroupToggles(team1, true, false);
    asMember().when().get(rideUrl("leader")).then().body("groups[0].leader", nullValue());
    asMember()
        .queryParam("type", "RIDE")
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .body("publications[0].registeredGroup.leader", nullValue());
  }

  @Test
  void leaderOff_ignoresWrites_noMembershipCheck_andTheStoredCapitaineComesBack() {
    RideGroup group = fullLedGroup("leader-kept");
    String groupId = TsidUtils.toString(group.getId());
    dataService.setTeamGroupToggles(team1, true, false);

    // user5 is no member: would be RIDE_GROUP_LEADER_NOT_MEMBER, but the value is ignored.
    put("leader-kept", rideWith("Sortie", groupId, 2, TsidUtils.toString(user5.getId())));
    put("leader-kept", rideWith("Sortie", groupId, 2, null));

    dataService.setTeamGroupToggles(team1, true, true);
    asMember()
        .when()
        .get(rideUrl("leader-kept"))
        .then()
        .body("groups[0].leader.id", equalTo(TsidUtils.toString(user2.getId())));
  }

  // ---------------------------------------------------------------- templates

  @Test
  void templates_capacityOff_hidesTheSize_andAPutKeepsTheStoredOne() {
    RideTemplate template = dataService.createRideTemplate(team1, user1, "Samedi", "samedi");
    RideTemplateGroup group =
        dataService.createRideTemplateGroup(user1, template, "Groupe", 25, 15);
    String groupId = TsidUtils.toString(group.getId());
    String url = "/api/teams/" + team1Slug + "/ride-templates/samedi";

    dataService.setTeamGroupToggles(team1, false, true);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(url)
        .then()
        .statusCode(200)
        .body("groups[0].maxParticipants", nullValue());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideTemplateRequest(
                "Samedi",
                "",
                Visibility.TEAM,
                Status.PUBLISHED,
                List.of(
                    RideTemplateGroupRequest.builder()
                        .id(groupId)
                        .name("Groupe")
                        .averageSpeed(25.0f)
                        .maxParticipants(3)
                        .build())))
        .when()
        .put(url)
        .then()
        .statusCode(200)
        .body("groups[0].maxParticipants", nullValue());

    dataService.setTeamGroupToggles(team1, true, true);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(url)
        .then()
        .body("groups[0].maxParticipants", equalTo(15));
  }

  @Test
  void templates_leadersOff_hidesTheLeader_andAPutKeepsTheStoredOne() {
    RideTemplate template = dataService.createRideTemplate(team1, user1, "Samedi", "samedi");
    RideTemplateGroup group = dataService.createRideTemplateGroup(user1, template, "Groupe");
    dataService.setRideTemplateGroupLinks(group, null, user2);
    String groupId = TsidUtils.toString(group.getId());
    String url = "/api/teams/" + team1Slug + "/ride-templates/samedi";

    dataService.setTeamGroupToggles(team1, true, false);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(url)
        .then()
        .statusCode(200)
        .body("groups[0].leader", nullValue())
        .body("groups[0].leaderUnavailable", equalTo(false));

    // Neither field is checked nor applied while the team has no capitaines, both together
    // included.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideTemplateRequest(
                "Samedi",
                "",
                Visibility.TEAM,
                Status.PUBLISHED,
                List.of(
                    RideTemplateGroupRequest.builder()
                        .id(groupId)
                        .name("Groupe")
                        .leaderId(TsidUtils.toString(user3.getId()))
                        .clearLeader(true)
                        .build())))
        .when()
        .put(url)
        .then()
        .statusCode(200);

    dataService.setTeamGroupToggles(team1, true, true);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(url)
        .then()
        .body("groups[0].leader.id", equalTo(TsidUtils.toString(user2.getId())));
  }
}
