package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractPushReachTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** How many members get push notifications (docs/LEDGER_*.md NOTIF-34). */
@QuarkusTest
class MembersPushReachResourceTest extends AbstractPushReachTest {

  private List<User> added;

  /** Team 1 holds three members (user1 to user3) without a device, and seven more with one. */
  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    added = members(team1, "member", 7);
    withDevice(added);
  }

  private ValidatableResponse reach(@Nullable String token, String teamSlug) {
    var request = given();
    if (token != null) {
      request = request.auth().oauth2(token);
    }
    return request.when().get("/api/teams/" + teamSlug + "/members/push-reach").then();
  }

  private Map<String, Object> reachAs(User user) {
    return reach(testTokens.site(user), team1Slug).statusCode(200).extract().jsonPath().getMap("$");
  }

  private void assertReach(int total, @Nullable Integer reachable) {
    Map<String, Object> answer = reachAs(user1);
    assertEquals(true, answer.get("available"));
    assertEquals(total, answer.get("total"));
    assertEquals(reachable, answer.get("reachable"));
  }

  @Test
  void everyLiveMemberCounts_theCallerIncluded() {
    assertReach(10, 7);
    assertEquals(Set.of("available", "total", "reachable"), reachAs(user1).keySet());
    withDevice(List.of(user1));
    // Two devices are one person.
    devices.seed(added.getFirst(), PushPlatform.IOS, token(added.getFirst()) + "-ipad");
    // 8 of 10: fewer than three people are left out.
    assertReach(10, null);
  }

  @Test
  void mutedTeam_cancellationsOff_andDeletedAccountsAreNotReachable() {
    List<User> more = members(team1, "more", 4);
    withDevice(more);
    assertReach(14, 11);

    given()
        .auth()
        .oauth2(testTokens.site(more.get(0)))
        .contentType(ContentType.JSON)
        .body(
            Map.of(
                "preferences",
                List.of(),
                "teams",
                List.of(Map.of("teamSlug", team1Slug, "muted", true))))
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(200);
    assertReach(14, 10);
    cancellationsPushOff(more.get(1));
    assertReach(14, 9);
    // Another type turned off changes nothing.
    notifications.seedPreference(
        more.get(2), NotificationType.RIDE_PUBLISHED, NotificationChannel.PUSH, false);
    assertReach(14, 9);
    dataService.deleteUser(more.get(3));
    assertReach(13, 8);
  }

  @Test
  void onlyAdministratorsReadIt() {
    assertEquals(7, reachAs(user1).get("reachable"));
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");
    assertEquals(7, reachAs(platformAdmin).get("reachable"));

    assertNoNumber(reach(null, team1Slug).statusCode(401));
    // Organizer, member, someone outside the team.
    for (User refused : List.of(user2, user3, user4)) {
      assertNoNumber(reach(testTokens.site(refused), team1Slug).statusCode(403));
    }
    assertNoNumber(reach(testTokens.site(user4), team2Slug).statusCode(403));
  }

  @Test
  void applicationsAndDevicesAreRefused() {
    for (String token :
        List.of(
            testTokens.forApplication(user1, "pdl_test", EnumSet.allOf(OAuthScope.class)),
            testTokens.device(user1, "karoo"),
            testTokens.device(user1, "garmin"))) {
      assertNoNumber(reach(token, team1Slug).statusCode(403));
    }
  }

  private static void assertNoNumber(ValidatableResponse response) {
    String body = response.extract().asString();
    assertFalse(body.contains("reachable") || body.contains("\"total\""), body);
  }

  @Test
  void withoutPushOnTheServer_noNumber() {
    when(fcm.isConfigured()).thenReturn(false);

    Map<String, Object> answer = reachAs(user1);
    assertEquals(false, answer.get("available"));
    assertNull(answer.get("reachable"));
  }

  @Test
  void theQueriesDoNotGrowWithTheMembers() {
    var ten = queryStats.measureAll("push-reach [10 members]", () -> assertReach(10, 7));
    withDevice(members(team1, "more", 30));
    var forty = queryStats.measureAll("push-reach [40 members]", () -> assertReach(40, 37));

    assertEquals(ten.statements(), forty.statements());
  }

  @Test
  void anotherDomainIsNeverCounted() {
    Domain other = dataService.createDomain("other.test", "Other", "https://other.test");
    User stranger = dataService.createUser(other, "stranger@example.com", "Stranger");
    Team sameSlug = dataService.createTeam(other, stranger, "Team 1", team1Slug, Visibility.PUBLIC);
    withDevice(List.of(stranger));

    assertReach(10, 7);
  }
}
