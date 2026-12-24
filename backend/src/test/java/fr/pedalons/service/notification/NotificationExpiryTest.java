package fr.pedalons.service.notification;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.Notification;
import fr.pedalons.domain.notification.NotificationDelivery;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.notifications.request.NotificationPreferenceUpdate;
import fr.pedalons.dto.notifications.request.NotificationPreferencesRequest;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationDeliveryStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md NOTIF-15: a notification about a rendezvous expires at its start — frozen at the
 * fan-out, no e-mail sent after it, the reminder purged a day later. The inbox side (unread count,
 * filter, row) is in {@code NotificationResourceTest}.
 *
 * <p>Fixture: team1 has user1 (admin), user2 (organizer) and user3 (member).
 */
@QuarkusTest
class NotificationExpiryTest extends AbstractResourceTest {

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;
  @Inject NotificationDigestService digestService;
  @Inject NotificationRetentionService retentionService;
  @Inject RideReminderScheduler reminderScheduler;
  @Inject NotificationTestData notifications;
  @Inject MockMailbox mailbox;

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    mailbox.clear();
  }

  private void drain() {
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
  }

  private RideRequest ride(Status status, String groupId) {
    return new RideRequest(
        "Sortie du dimanche",
        MediaDto.builder().build(),
        wall(nextWeek),
        status,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(new GroupRequest(groupId, "G1", null, null, null, null)),
        null);
  }

  private void createRide() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(ride(Status.PUBLISHED, null))
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(201);
  }

  /** A published ride created by user1, user3 registered to its only group, then cancelled. */
  private void cancelARideUser3RidesIn() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    dataService.createParticipation(group, user3);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(ride(Status.CANCELLED, TsidUtils.toString(group.getId())))
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + ride.getSlug())
        .then()
        .statusCode(200);
  }

  // ------------------------------------------------------------------ fan-out

  @Test
  void fanOut_freezesTheExpiry_atTheStartTheRecipientIsGiven() {
    createRide();
    drain();

    List<Instant> starts = notifications.subjectDateTimesFor(user3);
    assertEquals(1, starts.size());
    assertNotNull(starts.getFirst());
    assertEquals(List.of(Optional.of(starts.getFirst())), notifications.expiresAtFor(user3));
  }

  @Test
  void fanOut_ofAReminder_expiresAtTheRidesStart() {
    Instant start = Instant.now().plus(22, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MINUTES);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", start);
    dataService.createParticipation(dataService.createRideGroup(user1, ride, "G1"), user3);
    reminderScheduler.queueReminders(Instant.now());
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_REMINDER), notifications.notificationTypesFor(user3));
    assertEquals(notifications.subjectDateTimesFor(user3), expiries(user3));
  }

  private List<Instant> expiries(User user) {
    return notifications.expiresAtFor(user).stream().map(Optional::orElseThrow).toList();
  }

  // ------------------------------------------------------------------ e-mail

  /** A cancellation e-mail retried after the ride's start tells of a ride already gone: dropped. */
  @Test
  void anEmailDueAfterTheRendezvous_isSkipped_notSent() {
    cancelARideUser3RidesIn();
    drain();
    notifications.pastEveryRendezvous();

    deliveryService.sendDue(NotificationChannel.EMAIL);

    NotificationDelivery delivery = notifications.deliveriesFor(user3).getFirst();
    assertEquals(NotificationChannel.EMAIL, delivery.getChannel());
    assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getStatus());
    assertTrue(mailbox.getMailsSentTo(EMAIL3).isEmpty());
  }

  @Test
  void anEmailDueBeforeTheRendezvous_isStillSent() {
    cancelARideUser3RidesIn();
    drain();

    deliveryService.sendDue(NotificationChannel.EMAIL);

    assertEquals(
        NotificationDeliveryStatus.SENT, notifications.deliveriesFor(user3).getFirst().getStatus());
    assertEquals(1, mailbox.getMailsSentTo(EMAIL3).size());
  }

  /** A ride announced at night that left before the morning digest is not in it. */
  @Test
  void aDigestItemPastItsRendezvous_isSkipped_andNoDigestLeavesForNothing() {
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(
            new NotificationPreferencesRequest(
                List.of(
                    new NotificationPreferenceUpdate(
                        NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
                null,
                true))
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(200);
    createRide();
    drain();
    assertTrue(notifications.deliveriesFor(user3).getFirst().isDigest());
    notifications.pastEveryRendezvous();
    notifications.makeDeliveriesDue();

    assertEquals(0, digestService.sendDue());

    assertEquals(
        NotificationDeliveryStatus.SKIPPED,
        notifications.deliveriesFor(user3).getFirst().getStatus());
    assertTrue(mailbox.getMailsSentTo(EMAIL3).isEmpty());
  }

  /** docs/LEDGER_*.md NOTIF-30: the digest reads the expiry of the row, like the other sender. */
  @Test
  void aDigestItemWhoseNotificationExpiredSince_isSkipped() {
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(
            new NotificationPreferencesRequest(
                List.of(
                    new NotificationPreferenceUpdate(
                        NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
                null,
                true))
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(200);
    createRide();
    drain();
    // As an answered or revoked invitation: only the row says so, the ride itself is still ahead.
    notifications.expire(
        notifications.deliveriesFor(user3).getFirst().getNotification(),
        Instant.now().minus(1, ChronoUnit.HOURS));
    notifications.makeDeliveriesDue();

    assertEquals(0, digestService.sendDue());

    assertEquals(
        NotificationDeliveryStatus.SKIPPED,
        notifications.deliveriesFor(user3).getFirst().getStatus());
    assertTrue(mailbox.getMailsSentTo(EMAIL3).isEmpty());
  }

  // ------------------------------------------------------------------ retention

  @Test
  void retention_deletesRemindersADayPastTheirRendezvous_andKeepsTheRest() {
    Instant now = Instant.now();
    List<Notification> reminders =
        notifications.seedInbox(user3, team1, 3, NotificationType.RIDE_REMINDER);
    Notification longGone = reminders.get(0);
    Notification justGone = reminders.get(1);
    Notification noExpiry = reminders.get(2);
    notifications.expire(longGone, now.minus(25, ChronoUnit.HOURS));
    notifications.expire(justGone, now.minus(1, ChronoUnit.HOURS));
    notifications.seedDelivery(longGone, NotificationChannel.PUSH);
    Notification announcement =
        notifications.seedInbox(user3, team1, 1, NotificationType.RIDE_PUBLISHED).getFirst();
    notifications.expire(announcement, now.minus(25, ChronoUnit.HOURS));

    assertEquals(1, retentionService.purgeExpiredReminders());

    assertNull(notifications.reload(longGone), "a day past its ride");
    assertEquals(0, notifications.deliveryCount(), "with its deliveries");
    assertNotNull(notifications.reload(justGone), "still the day of the ride");
    assertNotNull(notifications.reload(noExpiry), "from before the column: the global window");
    assertNotNull(notifications.reload(announcement), "an announcement stays as history");
    assertEquals(4, notifications.events().size(), "the events wait for the global window");
  }
}
