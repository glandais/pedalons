package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractPushReachTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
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

  /**
   * Team 1 holds three members (user1 to user3) and one more without a device, and nine with one:
   * no number until a tenth is reachable.
   */
  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    added = members(team1, "member", 9);
    withDevice(added);
    members(team1, "nodevice", 1);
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
    assertReach(13, null);
    // Two devices are one person.
    devices.seed(added.getFirst(), PushPlatform.IOS, token(added.getFirst()) + "-ipad");
    assertReach(13, null);
    withDevice(List.of(user1));
    assertReach(13, 10);
    assertEquals(Set.of("available", "total", "reachable"), reachAs(user1).keySet());
  }

  @Test
  void theNumberDoesNotMoveWithinATen() {
    withDevice(List.of(user1));
    assertReach(13, 10);

    withDevice(members(team1, "joining", 1));
    assertReach(14, 10);
  }

  @Test
  void mutedTeam_cancellationsOff_andDeletedAccountsAreNotReachable() {
    List<User> more = members(team1, "more", 11);
    withDevice(more);
    assertReach(24, 20);

    muteTeam(more.get(0), team1);
    assertReach(24, 10);
    withDevice(members(team1, "second", 1));
    assertReach(25, 20);
    cancellationsPushOff(more.get(1));
    assertReach(25, 10);
    withDevice(members(team1, "third", 1));
    assertReach(26, 20);
    // Another type turned off changes nothing.
    notifications.seedPreference(
        more.get(2), NotificationType.RIDE_PUBLISHED, NotificationChannel.PUSH, false);
    assertReach(26, 20);
    dataService.deleteUser(more.get(3));
    assertReach(25, 10);
  }

  @Test
  void onlyAdministratorsReadIt() {
    withDevice(List.of(user1));
    assertEquals(10, reachAs(user1).get("reachable"));
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");
    assertEquals(10, reachAs(platformAdmin).get("reachable"));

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
    withDevice(List.of(user1));
    cancellationsPushOff(user2);
    muteTeam(user3, team1);
    var few = queryStats.measureAll("push-reach [13 members]", () -> assertReach(13, 10));
    List<User> more = members(team1, "more", 27);
    withDevice(more);
    more.subList(0, 3).forEach(this::cancellationsPushOff);
    more.subList(3, 6).forEach(user -> muteTeam(user, team1));
    var forty = queryStats.measureAll("push-reach [40 members]", () -> assertReach(40, 30));

    assertEquals(few.statements(), forty.statements());
  }

  @Test
  void anotherDomainsTeamIsNotFound() {
    Domain other = dataService.createDomain("other.test", "Other", "https://other.test");
    User stranger = dataService.createUser(other, "stranger@example.com", "Stranger");
    dataService.createTeam(other, stranger, "Theirs", "theirs", Visibility.PUBLIC);
    // Past every access check: only the domain filter can keep it from them.
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");

    assertNoNumber(reach(testTokens.site(platformAdmin), "theirs").statusCode(404));
  }
}
