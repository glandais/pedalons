package fr.pedalons.api.messaging;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractQueryCountTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.util.QueryStats;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.Method;
import io.restassured.response.ValidatableResponse;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Messaging over HTTP (docs/LEDGER_*.md MSG-2). Fixture: team1 has user1 (admin), user2 (organizer)
 * and user3 (member, registered to the group); user4 and user5 are in no team.
 */
@QuarkusTest
class ConversationResourceTest extends AbstractQueryCountTest {

  private Ride ride;
  private String groupId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.enableMessaging(team1);
    ride = dataService.createRide(team1, user1, "Boucle", "boucle", Instant.now());
    RideGroup group = dataService.createRideGroup(user1, ride, "Rapides");
    dataService.createParticipation(group, user3);
    groupId = TsidUtils.toString(group.getId());
  }

  private ValidatableResponse call(Method method, String user, String path, Object body) {
    var request = given().auth().oauth2(getAccessToken(user)).contentType("application/json");
    if (body != null) {
      request.body(body);
    }
    return request.when().request(method, path).then();
  }

  private ValidatableResponse get(String user, String path) {
    return call(Method.GET, user, path, null);
  }

  private String ofRide() {
    return "/api/teams/" + team1Slug + "/rides/boucle/conversations";
  }

  private String openChannel() {
    return "/api/conversations/"
        + call(Method.POST, USER1, ofRide(), Map.of("groupId", groupId))
            .statusCode(200)
            .body("audience", equalTo("REGISTERED"))
            .body("readerCount", equalTo(3))
            .extract()
            .path("id");
  }

  private ValidatableResponse send(String user, String conversation, String text) {
    return call(
        Method.POST,
        user,
        conversation + "/messages",
        Map.of("clientId", UUID.randomUUID().toString(), "text", text));
  }

  @Test
  void aConversation_fromItsOpeningToItsEnd() {
    get(USER3, ofRide())
        .statusCode(200)
        .header("Cache-Control", containsString("no-store"))
        .body("discussion", nullValue())
        .body("canOpenDiscussion", equalTo(true))
        .body("groups[0].readable", equalTo(true))
        .body("groups[0].canOpen", equalTo(false));
    String channel = openChannel();

    String messageId = send(USER1, channel, "Départ 8 h").statusCode(200).extract().path("id");
    get(USER3, "/api/me/conversations")
        .statusCode(200)
        .body("available", equalTo(true))
        .body("unread", equalTo(1))
        .body("items[0].groupName", equalTo("Rapides"))
        .body("items[0].lastMessage.text", equalTo("Départ 8 h"));
    call(Method.PUT, USER3, channel + "/read", Map.of("seq", 1)).statusCode(204);
    get(USER3, "/api/me/conversations").body("unread", equalTo(0));

    call(Method.PUT, USER1, channel + "/messages/" + messageId, Map.of("text", "Départ 9 h"))
        .statusCode(200)
        .body("editedAt", notNullValue());
    call(Method.PUT, USER3, channel + "/messages/" + messageId, Map.of("text", "Départ 10 h"))
        .statusCode(403);
    get(USER3, channel + "/messages?sinceRev=1")
        .statusCode(200)
        .header("Cache-Control", containsString("no-store"))
        .body("messages.text", contains("Départ 9 h"))
        .body("messages[0].clientId", nullValue());
    call(Method.PUT, USER3, channel + "/notifications", Map.of("level", "NONE"))
        .statusCode(200)
        .body("notifyLevel", equalTo("NONE"));

    call(Method.PUT, USER3, channel + "/state", Map.of("open", false)).statusCode(403);
    call(Method.PUT, USER2, channel + "/state", Map.of("open", false))
        .statusCode(200)
        .body("canWrite", equalTo(false));
    send(USER3, channel, "Trop tard").statusCode(403);
    call(Method.DELETE, USER1, channel + "/messages/" + messageId, null).statusCode(204);
    get(USER3, channel + "/messages")
        .body("messages[0].text", nullValue())
        .body("messages[0].mask", equalTo("DELETED"));
  }

  /** Not in the group, not in the team, an application, nobody: the same nothing. */
  @Test
  void whoDoesNotRead_learnsNothing() {
    String channel = openChannel();
    send(USER1, channel, "Le code est 1234").statusCode(200);
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);
    String nowhere = "/api/conversations/" + TsidUtils.toString(999999L);
    for (String user : new String[] {USER4, USER5}) {
      for (String conversation : new String[] {channel, nowhere}) {
        get(user, conversation).statusCode(404);
        get(user, conversation + "/messages").statusCode(404).body(not(containsString("1234")));
        send(user, conversation, "Bonjour").statusCode(404);
        call(Method.PUT, user, conversation + "/read", Map.of("seq", 1)).statusCode(404);
      }
    }
    get(USER4, ofRide()).statusCode(200).body("groups[0].conversation", nullValue());
    get(USER5, ofRide()).statusCode(404);
    given().when().get(channel + "/messages").then().statusCode(401);
    given()
        .auth()
        .oauth2(testTokens.forApplication(user1, "app", Set.of(OAuthScope.values())))
        .when()
        .get(channel + "/messages")
        .then()
        .statusCode(403);
    call(
            Method.POST,
            USER1,
            channel + "/messages",
            Map.of("clientId", UUID.randomUUID().toString(), "text", " "))
        .statusCode(400);
  }

  @Test
  void theListCostsTheSame_whateverItsLength() {
    String token = getAccessToken(USER3);
    Runnable list =
        () ->
            given().auth().oauth2(token).when().get("/api/me/conversations").then().statusCode(200);
    send(USER1, openChannel(), "Un").statusCode(200);
    list.run();
    QueryStats.Counters one = queryStats.measureAll("my conversations [1]", list);
    for (int i = 0; i < 6; i++) {
      Ride other = dataService.createRide(team1, user1, "R" + i, "ride-" + i, Instant.now());
      RideGroup group = dataService.createRideGroup(user1, other, "G" + i);
      dataService.createParticipation(group, user3);
      String id =
          call(
                  Method.POST,
                  USER1,
                  "/api/teams/" + team1Slug + "/rides/ride-" + i + "/conversations",
                  Map.of("groupId", TsidUtils.toString(group.getId())))
              .extract()
              .path("id");
      send(USER2, "/api/conversations/" + id, "Message " + i).statusCode(200);
    }
    get(USER3, "/api/me/conversations").body("items", hasSize(7));
    QueryStats.Counters seven = queryStats.measureAll("my conversations [7]", list);
    assertTrue(
        seven.statements() <= one.statements() + 1,
        () -> one.statements() + " statements for one, " + seven.statements() + " for seven");
  }
}
