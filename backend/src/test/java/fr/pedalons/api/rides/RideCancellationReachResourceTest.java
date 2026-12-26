package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractPushReachTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** How many people a cancellation can reach by push (docs/LEDGER_*.md NOTIF-34). */
@QuarkusTest
class RideCancellationReachResourceTest extends AbstractPushReachTest {

  private static final String SLUG = "sortie";

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);

  private Ride ride;
  private RideGroup group;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    ride = dataService.createRide(team1, user1, "Sortie", SLUG, nextWeek);
    group = dataService.createRideGroup(user1, ride, "G1");
  }

  private static String path(String teamSlug, String rideSlug) {
    return "/api/teams/" + teamSlug + "/rides/" + rideSlug + "/cancellation-reach";
  }

  private ValidatableResponse reach(@Nullable String token) {
    var request = given();
    if (token != null) {
      request = request.auth().oauth2(token);
    }
    return request.when().get(path(team1Slug, SLUG)).then();
  }

  private Map<String, Object> reachAs(User user) {
    return reach(testTokens.site(user)).statusCode(200).extract().jsonPath().getMap("$");
  }

  private void assertReach(int total, @Nullable Integer reachable) {
    Map<String, Object> answer = reachAs(user1);
    assertEquals(true, answer.get("available"));
    assertEquals(total, answer.get("total"));
    assertEquals(reachable, answer.get("reachable"));
  }

  /** {@code count} registered members, the first {@code withDevice} of them with a device. */
  private List<User> riders(String prefix, int count, int withDevice) {
    List<User> users = members(team1, prefix, count);
    withDevice(users.subList(0, withDevice));
    register(ride, group, users);
    return users;
  }

  private void setStatus(Status status) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(Map.of("status", status.name()))
        .when()
        .patch("/api/teams/" + team1Slug + "/rides/" + SLUG + "/status")
        .then()
        .statusCode(200);
  }

  @Test
  void anotherTypeTurnedOff_stillReachable_andADeletedAccountIsNotCounted() {
    List<User> users = riders("rider", 13, 10);
    notifications.seedPreference(
        users.getFirst(), NotificationType.RIDE_UPDATED, NotificationChannel.PUSH, false);
    notifications.seedPreference(
        users.get(1), NotificationType.RIDE_CANCELLED, NotificationChannel.EMAIL, false);
    User deleted = riders("deleted", 1, 1).getFirst();
    dataService.deleteUser(deleted);

    assertReach(13, 10);
  }

  @Test
  void theCallerAndSomeoneWhoLeftTheTeamAreNotCounted() {
    riders("rider", 13, 10);
    User gone = riders("gone", 1, 1).getFirst();
    notifications.removeFromTeam(gone, team1);
    withDevice(List.of(user1));
    register(ride, group, List.of(user1));

    assertReach(13, 10);
  }

  @Test
  void theNumberDoesNotMoveWithinATen() {
    riders("rider", 15, 12);
    assertReach(15, 10);

    riders("joining", 1, 1);
    assertReach(16, 10);
  }

  @Test
  void aNumberIsOnlyGivenWhenItPointsAtNobody() {
    List<User> users = riders("rider", 23, 13);
    Set<Set<String>> hidden = new HashSet<>();

    assertReach(23, 10);
    setReachable(users, 20);
    assertReach(23, 20);
    for (int reachable : new int[] {2, 9, 21, 23}) {
      setReachable(users, reachable);
      hidden.add(assertHidden(23));
    }
    assertEquals(1, hidden.size(), "every hidden answer has the same shape: " + hidden);
  }

  @Test
  void onceAGroupWithSomeoneRegisteredHasLeft_noNumber() {
    riders("rider", 16, 12);
    RideGroup early = dataService.createRideGroup(user1, ride, "Early", 1);
    // A group nobody joined says nothing about anyone.
    dataService.setRideGroupStart(early, Instant.now().minus(1, ChronoUnit.HOURS));
    assertReach(16, 10);

    register(ride, early, members(team1, "departed", 1));
    assertHidden(16);
  }

  /** Gives exactly the first {@code count} of {@code users} a device. */
  private void setReachable(List<User> users, int count) {
    for (int i = 0; i < users.size(); i++) {
      User user = users.get(i);
      boolean has = !devices.of(user).isEmpty();
      if (i < count && !has) {
        withDevice(List.of(user));
      } else if (i >= count && has) {
        devices.clear(user);
      }
    }
  }

  private Set<String> assertHidden(int total) {
    Map<String, Object> answer = reachAs(user1);
    assertEquals(true, answer.get("available"));
    assertEquals(total, answer.get("total"));
    assertNull(answer.get("reachable"));
    return answer.keySet();
  }

  @Test
  void theAnswerHasThreeFieldsAndNothingElse() {
    riders("rider", 16, 12);
    assertEquals(Set.of("available", "total", "reachable"), reachAs(user1).keySet());
  }

  @Test
  void onlyWhoeverMayCancelReadsIt() {
    riders("rider", 16, 12);
    dataService.setTeamGroupToggles(team1, false, true);
    dataService.setRideGroupLeader(group, user3);

    for (User allowed : List.of(user1, user2)) {
      assertEquals(10, reachAs(allowed).get("reachable"));
    }
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");
    assertEquals(10, reachAs(platformAdmin).get("reachable"));

    assertNoNumber(reach(null).statusCode(401));
    // A plain member, the group's capitaine or not, and someone outside the team.
    assertNoNumber(reach(testTokens.site(user3)).statusCode(403));
    assertNoNumber(reach(testTokens.site(user4)).statusCode(403));

    // A ride they cannot read answers as one that does not exist.
    Ride hiddenRide =
        dataService.createRide(team2, user1, "Privée", "privee", nextWeek, Visibility.TEAM);
    assertNoNumber(
        given()
            .auth()
            .oauth2(getAccessToken(USER4))
            .when()
            .get(path(team2Slug, hiddenRide.getSlug()))
            .then()
            .statusCode(404));
  }

  @Test
  void applicationsAndDevicesAreRefused() {
    riders("rider", 16, 12);
    for (String token :
        List.of(
            testTokens.forApplication(user1, "pdl_test", EnumSet.allOf(OAuthScope.class)),
            testTokens.device(user1, "karoo"),
            testTokens.device(user1, "garmin"))) {
      assertNoNumber(reach(token).statusCode(403));
    }
  }

  private static void assertNoNumber(ValidatableResponse response) {
    String body = response.extract().asString();
    assertFalse(body.contains("reachable") || body.contains("\"total\""), body);
  }

  @Test
  void withoutPushOnTheServer_noNumber() {
    riders("rider", 16, 12);
    when(fcm.isConfigured()).thenReturn(false);

    Map<String, Object> answer = reachAs(user1);
    assertEquals(false, answer.get("available"));
    assertNull(answer.get("reachable"));
  }

  @Test
  void aRideThatIsNotPublishedOrHasLeft_concernsNobody() {
    riders("rider", 16, 12);
    assertReach(16, 10);

    setStatus(Status.DRAFT);
    assertReach(0, null);
    setStatus(Status.CANCELLED);
    assertReach(0, null);
    setStatus(Status.PUBLISHED);
    dataService.setRideGroupStart(group, Instant.now().minus(1, ChronoUnit.HOURS));
    assertReach(0, null);
    dataService.setRideGroupStart(group, nextWeek);
    assertReach(16, 10);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/" + SLUG)
        .then()
        .statusCode(204);
    assertReach(0, null);
  }

  @Test
  void theQueriesDoNotGrowWithThePeople() {
    seedSomeChoices(riders("rider", 14, 12), 1);
    var few = queryStats.measureAll("cancellation-reach [14 riders]", () -> assertReach(14, 10));
    seedSomeChoices(riders("more", 26, 22), 3);
    // 11 + 22 - 3: a muted team still counts at a cancellation.
    var forty = queryStats.measureAll("cancellation-reach [40 riders]", () -> assertReach(40, 30));

    assertEquals(few.statements(), forty.statements());
  }

  /** {@code count} of them turn cancellations off, {@code count} others mute the team. */
  private void seedSomeChoices(List<User> users, int count) {
    users.subList(0, count).forEach(this::cancellationsPushOff);
    users.subList(count, 2 * count).forEach(user -> muteTeam(user, team1));
  }

  @Test
  void anotherDomainsTeamIsNotFound() {
    Domain other = dataService.createDomain("other.test", "Other", "https://other.test");
    User stranger = dataService.createUser(other, "stranger@example.com", "Stranger");
    Team theirTeam = dataService.createTeam(other, stranger, "Theirs", "theirs", Visibility.PUBLIC);
    Ride theirs = dataService.createRide(theirTeam, stranger, "Sortie", SLUG, nextWeek);
    register(theirs, dataService.createRideGroup(stranger, theirs, "G1"), List.of(stranger));
    // Past every access check: only the domain filter can keep it from them.
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");

    assertNoNumber(
        given()
            .auth()
            .oauth2(testTokens.site(platformAdmin))
            .when()
            .get(path("theirs", SLUG))
            .then()
            .statusCode(404));
  }
}
