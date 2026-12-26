package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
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
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.notification.NotificationDeliveryService;
import fr.pedalons.service.notification.NotificationDispatchService;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** How many people a cancellation can reach by push (docs/LEDGER_*.md NOTIF-34). */
@QuarkusTest
class RideCancellationReachResourceTest extends AbstractPushReachTest {

  private static final String SLUG = "sortie";

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;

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

  private void muteTeam1(User user) {
    given()
        .auth()
        .oauth2(testTokens.site(user))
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
  void theCountIsTheNumberOfPeopleTheCancellationIsPushedTo() throws Exception {
    List<User> plain = riders("plain", 4, 4);
    User twoDevices = riders("two", 1, 1).getFirst();
    devices.seed(twoDevices, PushPlatform.IOS, token(twoDevices) + "-ipad");
    User muted = riders("muted", 1, 1).getFirst();
    muteTeam1(muted);
    riders("nodevice", 2, 0);
    riders("off", 2, 2).forEach(this::cancellationsPushOff);
    // Registered, but not told: their group has left, they left the team, or they cancel.
    User departed = members(team1, "departed", 1).getFirst();
    withDevice(List.of(departed));
    RideGroup early = dataService.createRideGroup(user1, ride, "Early", 1);
    dataService.setRideGroupStart(early, Instant.now().minus(1, ChronoUnit.HOURS));
    register(ride, early, List.of(departed));
    User gone = riders("gone", 1, 1).getFirst();
    notifications.removeFromTeam(gone, team1);
    withDevice(List.of(user1));
    register(ride, group, List.of(user1));

    assertReach(10, 6);

    setStatus(Status.CANCELLED);
    notifications.makeEventsDue();
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
    while (deliveryService.sendDue(NotificationChannel.PUSH) > 0) {
      // send everything queued
    }
    ArgumentCaptor<String> tokens = ArgumentCaptor.forClass(String.class);
    verify(fcm, atLeastOnce())
        .send(tokens.capture(), any(), anyString(), anyString(), any(), any());
    Set<String> pushed = new HashSet<>();
    tokens.getAllValues().forEach(t -> pushed.add(t.replace("-ipad", "")));
    Set<String> expected = new HashSet<>();
    plain.forEach(u -> expected.add(token(u)));
    expected.add(token(twoDevices));
    expected.add(token(muted));
    assertEquals(expected, pushed);
  }

  @Test
  void anotherTypeTurnedOff_stillReachable_andADeletedAccountIsNotCounted() {
    List<User> users = riders("rider", 10, 6);
    notifications.seedPreference(
        users.getFirst(), NotificationType.RIDE_UPDATED, NotificationChannel.PUSH, false);
    notifications.seedPreference(
        users.get(1), NotificationType.RIDE_CANCELLED, NotificationChannel.EMAIL, false);
    User deleted = riders("deleted", 1, 1).getFirst();
    dataService.deleteUser(deleted);

    assertReach(10, 6);
  }

  @Test
  void aNumberIsOnlyGivenWhenItPointsAtNobody() {
    List<User> users = riders("rider", 9, 5);
    Set<Set<String>> hidden = new HashSet<>();
    hidden.add(assertHidden(9));

    User tenth = members(team1, "tenth", 1).getFirst();
    register(ride, group, List.of(tenth));
    users = new ArrayList<>(users);
    users.add(tenth);
    // 5 of 10 with a device; then 3, 7, 2, 8, 0 and 10.
    assertReach(10, 5);
    setReachable(users, 3);
    assertReach(10, 3);
    setReachable(users, 7);
    assertReach(10, 7);
    for (int reachable : new int[] {2, 8, 0, 10}) {
      setReachable(users, reachable);
      hidden.add(assertHidden(10));
    }
    assertEquals(1, hidden.size(), "every hidden answer has the same shape: " + hidden);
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
    assertEquals(total, answer.get("total"));
    assertNull(answer.get("reachable"));
    return answer.keySet();
  }

  @Test
  void theAnswerHasThreeFieldsAndNothingElse() {
    riders("rider", 10, 5);
    assertEquals(Set.of("available", "total", "reachable"), reachAs(user1).keySet());
  }

  @Test
  void onlyWhoeverMayCancelReadsIt() {
    riders("rider", 10, 5);
    dataService.setTeamGroupToggles(team1, false, true);
    dataService.setRideGroupLeader(group, user3);

    for (User allowed : List.of(user1, user2)) {
      assertEquals(5, reachAs(allowed).get("reachable"));
    }
    User platformAdmin = dataService.createPlatformAdminUser("root@example.com", "Root");
    assertEquals(5, reachAs(platformAdmin).get("reachable"));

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
    riders("rider", 10, 5);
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
    riders("rider", 10, 5);
    when(fcm.isConfigured()).thenReturn(false);

    Map<String, Object> answer = reachAs(user1);
    assertEquals(false, answer.get("available"));
    assertNull(answer.get("reachable"));
  }

  @Test
  void aRideThatIsNotPublishedOrHasLeft_concernsNobody() {
    riders("rider", 10, 5);
    assertReach(10, 5);

    setStatus(Status.DRAFT);
    assertReach(0, null);
    setStatus(Status.CANCELLED);
    assertReach(0, null);
    setStatus(Status.PUBLISHED);
    dataService.setRideGroupStart(group, Instant.now().minus(1, ChronoUnit.HOURS));
    assertReach(0, null);
    dataService.setRideGroupStart(group, nextWeek);
    assertReach(10, 5);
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
    riders("rider", 10, 5);
    var ten = queryStats.measureAll("cancellation-reach [10 riders]", () -> assertReach(10, 5));
    riders("more", 30, 15);
    var forty = queryStats.measureAll("cancellation-reach [40 riders]", () -> assertReach(40, 20));

    assertEquals(ten.statements(), forty.statements());
  }

  @Test
  void anotherDomainIsNeverCounted() {
    riders("rider", 10, 5);
    Domain other = dataService.createDomain("other.test", "Other", "https://other.test");
    User stranger = dataService.createUser(other, "stranger@example.com", "Stranger");
    Team sameSlug = dataService.createTeam(other, stranger, "Team 1", team1Slug, Visibility.PUBLIC);
    Ride theirs = dataService.createRide(sameSlug, stranger, "Sortie", SLUG, nextWeek);
    RideGroup theirGroup = dataService.createRideGroup(stranger, theirs, "G1");
    register(theirs, theirGroup, List.of(stranger));
    withDevice(List.of(stranger));

    assertReach(10, 5);
  }
}
