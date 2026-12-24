package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.moderation.request.ReportRequest;
import fr.pedalons.dto.rides.request.RideMessageRequest;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.service.notification.NotificationDeliveryService;
import fr.pedalons.service.notification.NotificationDispatchService;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.PushDeviceTestData;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A message to the people registered to a ride (docs/LEDGER_*.md NOTIF-33). team1 has user1
 * (admin), user2 (organizer) and user3 (member); user4 and user5 are added as members.
 */
@QuarkusTest
class RideMessageResourceTest extends AbstractResourceTest {

  private static final String TEXT = "Rendez-vous avancé de 10 minutes, côté parking.";

  @InjectMock FcmClient fcm;

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;
  @Inject NotificationTestData notifications;
  @Inject PushDeviceTestData devices;
  @Inject NotificationEventRepository eventRepository;
  @Inject RideGroupRepository rideGroupRepository;
  @Inject ContentReportRepository reportRepository;
  @Inject RideService rideService;
  @Inject TransactionRace race;

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);

  private Ride ride;
  private RideGroup first;
  private RideGroup second;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    when(fcm.isConfigured()).thenReturn(true);
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);
    dataService.addUserToTeam(user5, team1, TeamRole.MEMBER);
    ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek, Status.PUBLISHED);
    first = dataService.createRideGroup(user1, ride, "G1", 0);
    second = dataService.createRideGroup(user1, ride, "G2", 1);
    dataService.createParticipation(first, user3);
    dataService.createParticipation(second, user4);
  }

  private ValidatableResponse send(
      String user, String slug, String message, @Nullable String groupId) {
    Map<String, Object> body = new HashMap<>();
    body.put("message", message);
    if (groupId != null) {
      body.put("groupId", groupId);
    }
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(body)
        .when()
        .post("/api/teams/" + team1Slug + "/rides/" + slug + "/messages")
        .then();
  }

  private ValidatableResponse send(String user, String message) {
    return send(user, "sortie", message, null);
  }

  private static String id(RideGroup group) {
    return TsidUtils.toString(group.getId());
  }

  private ValidatableResponse inbox(String user) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200);
  }

  private void leave(RideGroup group) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            rideGroupRepository.update(
                "startAt = ?1 where id = ?2",
                Instant.now().minus(1, ChronoUnit.HOURS),
                group.getId()));
  }

  private long receivedBy(User user) {
    return notifications.changesFor(user).stream()
        .filter(changes -> changes.equals(List.of(NotificationChange.MESSAGE)))
        .count();
  }

  private List<NotificationChannel> channelsOf(User user) {
    return notifications.deliveriesFor(user).stream().map(d -> d.getChannel()).toList();
  }

  @Test
  void theWholeRide_receivesTheText_andNotTheSender() {
    dataService.createParticipation(first, user2);

    send(USER2, "  Rendez-vous avancé de 10 minutes,\ncôté parking.  ")
        .statusCode(200)
        .body("recipientCount", equalTo(2));

    assertEquals(1, receivedBy(user3));
    assertEquals(1, receivedBy(user4));
    assertEquals(0, receivedBy(user2));
    assertEquals(0, receivedBy(user5), "not registered");
    inbox(USER3)
        .body("items[0].type", equalTo("RIDE_UPDATED"))
        .body("items[0].changes", contains("MESSAGE"))
        .body("items[0].excerpt", equalTo(TEXT))
        .body("items[0].actorName", equalTo("Test User 2"))
        .body("items[0].actorId", equalTo(TsidUtils.toString(user2.getId())));
    NotificationEventEntry event = notifications.eventEntries().getFirst();
    assertEquals(NotificationEventStatus.DONE, event.getStatus());
    assertFalse(event.getPayload().toString().contains("parking"), "the text is in the payload");
    while (dispatchService.dispatchOne()) {
      // nothing left to fan out
    }
    assertEquals(2, notifications.notificationCount());
    assertEquals(List.of(NotificationChannel.PUSH), channelsOf(user3), "no e-mail");
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
  }

  @Test
  void oneGroup_isWrittenToAlone_andAnotherRidesGroupIsUnknown() {
    send(USER1, "sortie", TEXT, id(second)).statusCode(200).body("recipientCount", equalTo(1));
    assertEquals(0, receivedBy(user3));
    assertEquals(1, receivedBy(user4));

    Ride other = dataService.createRide(team1, user1, "Autre", "autre", nextWeek, Status.PUBLISHED);
    RideGroup elsewhere = dataService.createRideGroup(user1, other, "G1");
    send(USER1, "sortie", TEXT, id(elsewhere)).statusCode(404);
  }

  @Test
  void onePerPerson_throughAGroupStillToLeave() {
    dataService.createParticipation(second, user3);
    send(USER1, TEXT).statusCode(200).body("recipientCount", equalTo(2));
    assertEquals(1, receivedBy(user3));

    leave(first);
    send(USER1, TEXT).statusCode(200).body("recipientCount", equalTo(2));
    assertEquals(2, receivedBy(user3));
  }

  @Test
  void someoneWhoLeftTheTeam_isNeitherReachedNorCounted() {
    notifications.removeFromTeam(user3, team1);
    send(USER1, TEXT).statusCode(200).body("recipientCount", equalTo(1));
    assertEquals(0, receivedBy(user3));
  }

  @Test
  void onlyWhoMayEditTheRide_writes() {
    send(USER3, TEXT).statusCode(403);
    given()
        .contentType("application/json")
        .body(Map.of("message", TEXT))
        .when()
        .post("/api/teams/" + team1Slug + "/rides/sortie/messages")
        .then()
        .statusCode(401);
    assertEquals(0, notifications.notificationCount());
  }

  @Test
  void closedRides_takeNoMessage() {
    dataService.createRide(team1, user1, "Brouillon", "brouillon", nextWeek, Status.DRAFT);
    dataService.createRide(team1, user1, "Annulée", "annulee", nextWeek, Status.CANCELLED);
    for (String slug : List.of("brouillon", "annulee")) {
      send(USER1, slug, TEXT, null).statusCode(409).body("code", equalTo("RIDE_MESSAGE_CLOSED"));
    }

    leave(first);
    send(USER1, "sortie", TEXT, id(first))
        .statusCode(409)
        .body("code", equalTo("RIDE_MESSAGE_CLOSED"));
    send(USER1, TEXT).statusCode(200).body("recipientCount", equalTo(1));
    assertEquals(0, receivedBy(user3));

    leave(second);
    send(USER1, TEXT).statusCode(409).body("code", equalTo("RIDE_MESSAGE_CLOSED"));
  }

  @Test
  void aDeletedRide_takesNoMessage_evenFromAnAdminWhoStillFindsIt() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/sortie")
        .then()
        .statusCode(204);

    send(USER1, TEXT).statusCode(409).body("code", equalTo("RIDE_MESSAGE_CLOSED"));
    assertEquals(0, receivedBy(user3));
  }

  @Test
  void nobodyButTheSender_isRefused() {
    notifications.removeFromTeam(user4, team1);
    dataService.createParticipation(second, user2);
    send(USER2, "sortie", TEXT, id(second))
        .statusCode(409)
        .body("code", equalTo("RIDE_MESSAGE_NO_RECIPIENT"));
  }

  @Test
  void theTextIsBounded_andFiltered() {
    send(USER1, "   ").statusCode(400);
    send(USER1, "a".repeat(RideMessageRequest.MAX_LENGTH + 1)).statusCode(400);
    assertEquals(0, notifications.notificationCount());

    String longest = "a".repeat(RideMessageRequest.MAX_LENGTH);
    send(USER1, longest).statusCode(200);
    inbox(USER3).body("items[0].excerpt", equalTo(longest));
  }

  @Test
  void twoMessages_neverFold() {
    send(USER1, "Un").statusCode(200);
    send(USER1, "Deux").statusCode(200);
    inbox(USER3).body("items.excerpt", contains("Deux", "Un"));
  }

  @Test
  void theRideLimit_countsEverySender_andNotTheRefusals() {
    for (int i = 0; i < 3; i++) {
      send(USER1, TEXT).statusCode(200);
    }
    send(USER1, "   ").statusCode(400);
    for (int i = 0; i < 2; i++) {
      send(USER2, TEXT).statusCode(200);
    }
    send(USER2, TEXT)
        .statusCode(429)
        .body("code", equalTo("RIDE_MESSAGE_RATE_LIMITED"))
        .header("Retry-After", value -> Long.parseLong(value), greaterThan(0L));
    assertEquals(5, receivedBy(user3));
  }

  @Test
  void theSenderLimit_countsEveryRide() {
    for (int r = 0; r < 4; r++) {
      Ride other =
          dataService.createRide(team1, user1, "R" + r, "r" + r, nextWeek, Status.PUBLISHED);
      dataService.createParticipation(dataService.createRideGroup(user1, other, "G"), user3);
      for (int i = 0; i < 5; i++) {
        send(USER1, "r" + r, TEXT, null).statusCode(200);
      }
    }
    send(USER1, TEXT).statusCode(429).body("code", equalTo("RIDE_MESSAGE_RATE_LIMITED"));
    send(USER2, TEXT).statusCode(200);
  }

  @Test
  void twoSendsAtTheLimit_onlyOnePasses() {
    for (int i = 0; i < 4; i++) {
      send(USER1, TEXT).statusCode(200);
    }
    RideMessageRequest request = new RideMessageRequest(TEXT, null);
    assertThrows(
        TooManyRequestsException.class,
        () ->
            race.run(
                domain,
                user1,
                () -> rideService.sendMessage(team1Slug, "sortie", request),
                user2,
                () -> rideService.sendMessage(team1Slug, "sortie", request)));
    assertEquals(5, receivedBy(user3));
  }

  @Test
  void someoneWhoBlockedTheSender_getsNothing_andTheCountDoesNotTell() {
    dataService.createBlock(user3, user1);
    send(USER1, TEXT).statusCode(200).body("recipientCount", equalTo(2));
    assertEquals(0, receivedBy(user3));
    assertEquals(1, receivedBy(user4));
  }

  @Test
  void thePushCarriesTheText_evenWhenTheTeamIsMuted() throws Exception {
    devices.seed(user3, PushPlatform.ANDROID, "token");
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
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

    send(USER1, TEXT).statusCode(200);
    deliveryService.sendDue(NotificationChannel.PUSH);

    verify(fcm)
        .send(
            eq("token"), any(), startsWith("Message, "), eq("Test User 1 : " + TEXT), any(), any());
  }

  @Test
  void thePushTurnedOff_leavesTheInboxAlone() {
    notifications.seedPreference(
        user3, NotificationType.RIDE_UPDATED, NotificationChannel.PUSH, false);
    send(USER1, TEXT).statusCode(200);
    assertEquals(1, receivedBy(user3));
    assertTrue(channelsOf(user3).isEmpty());
  }

  @Test
  void anUnknownChangeName_stillListsTheRow() {
    send(USER1, TEXT).statusCode(200);
    // As a release without the name reads MESSAGE during a rolling deploy.
    QuarkusTransaction.requiringNew()
        .run(() -> eventRepository.update("changes = 'SOMETHING_NEW'"));
    inbox(USER3)
        .body("items", hasSize(1))
        .body("items[0].changes", hasSize(0))
        .body("items[0].excerpt", equalTo(TEXT))
        .body("items[0].actorId", nullValue());
  }

  private ValidatableResponse report(String user, User target, String notificationId) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(
            new ReportRequest(
                team1Slug,
                ReportTargetType.MEMBER,
                TsidUtils.toString(target.getId()),
                ReportReason.HARASSMENT,
                null,
                notificationId))
        .when()
        .post("/api/reports")
        .then();
  }

  @Test
  void aReport_quotesTheMessageReceived_andNoOther() {
    send(USER1, TEXT).statusCode(200);
    String notificationId = inbox(USER3).extract().path("items[0].id");
    inbox(USER3).body("items[0].actorId", notNullValue());

    report(USER4, user1, notificationId).statusCode(404);
    report(USER3, user2, notificationId).statusCode(404);
    report(USER3, user1, notificationId).statusCode(204);

    String excerpt =
        QuarkusTransaction.requiringNew()
            .call(() -> reportRepository.listAll().getFirst().getExcerpt());
    assertEquals("Test User 1 — " + TEXT, excerpt);
  }

  @Test
  void theSendersErasure_takesTheMessagesFromEveryInbox() {
    notifications.seedInbox(user3, team1, 1);
    send(USER2, TEXT).statusCode(200);
    assertEquals(
        1,
        QuarkusTransaction.requiringNew()
            .call(() -> eventRepository.findMessagesByActor(user2.getId()).size()));

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .delete("/api/users/me")
        .then()
        .statusCode(204);

    assertEquals(0, receivedBy(user3));
    assertEquals(0, receivedBy(user4));
    assertEquals(1, notifications.notificationTypesFor(user3).size(), "the other one stays");
  }
}
