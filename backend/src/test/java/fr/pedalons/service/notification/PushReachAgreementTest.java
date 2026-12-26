package fr.pedalons.service.notification;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractPushReachTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.Status;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * The count behind the figure of a cancellation, before rounding, is the number of people the
 * cancellation is then pushed to (docs/LEDGER_*.md NOTIF-34).
 */
@QuarkusTest
class PushReachAgreementTest extends AbstractPushReachTest {

  @Inject PushReachService reachService;
  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;

  private final List<User> everyone = new ArrayList<>();

  private Ride ride;
  private RideGroup group;

  /** {@code count} registered members, the first {@code withDevice} of them with a device. */
  private List<User> riders(String prefix, int count, int withDevice) {
    List<User> users = members(team1, prefix, count);
    withDevice(users.subList(0, withDevice));
    register(ride, group, users);
    everyone.addAll(users);
    return users;
  }

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private ExtractableResponse<Response> reach() {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/sortie/cancellation-reach")
        .then()
        .statusCode(200)
        .extract();
  }

  @Test
  void theExactCountIsTheNumberOfPeopleTheCancellationIsPushedTo() throws Exception {
    ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", Instant.now().plus(7, ChronoUnit.DAYS));
    group = dataService.createRideGroup(user1, ride, "G1");
    List<User> plain = riders("plain", 11, 11);
    User twoDevices = riders("two", 1, 1).getFirst();
    devices.seed(twoDevices, PushPlatform.IOS, token(twoDevices) + "-ipad");
    User muted = riders("muted", 1, 1).getFirst();
    muteTeam(muted, team1);
    riders("nodevice", 2, 0);
    riders("off", 2, 2).forEach(this::cancellationsPushOff);
    // Registered, but not told: they cancel, or they left the team.
    withDevice(List.of(user1));
    register(ride, group, List.of(user1));
    everyone.add(user1);
    User gone = riders("gone", 1, 1).getFirst();
    notifications.removeFromTeam(gone, team1);

    assertEquals(17, reach().jsonPath().getInt("total"));
    assertEquals(10, reach().jsonPath().getInt("reachable"));

    // Nor is someone whose group has left, and no number is given from then on.
    User departed = members(team1, "departed", 1).getFirst();
    withDevice(List.of(departed));
    RideGroup early = dataService.createRideGroup(user1, ride, "Early", 1);
    dataService.setRideGroupStart(early, Instant.now().minus(1, ChronoUnit.HOURS));
    register(ride, early, List.of(departed));
    everyone.add(departed);
    assertEquals(17, reach().jsonPath().getInt("total"));
    assertNull(reach().jsonPath().get("reachable"));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(Map.of("status", Status.CANCELLED.name()))
        .when()
        .patch("/api/teams/" + team1Slug + "/rides/sortie/status")
        .then()
        .statusCode(200);
    notifications.makeEventsDue();
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
    while (deliveryService.sendDue(NotificationChannel.PUSH) > 0) {
      // send everything queued
    }

    List<User> told =
        everyone.stream()
            .filter(u ->
                notifications.notificationTypesFor(u).contains(NotificationType.RIDE_CANCELLED))
            .toList();
    assertEquals(17, told.size());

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
    assertEquals(13, reachService.countReachable(told.stream().map(User::getId).toList(), null));
  }
}
