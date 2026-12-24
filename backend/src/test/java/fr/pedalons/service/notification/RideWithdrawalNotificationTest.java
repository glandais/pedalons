package fr.pedalons.service.notification;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.teams.request.TeamWebhookRequest;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.Status;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.service.publication.PublicationPublishScheduler;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.mailer.Mail;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.lang.reflect.Method;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A ride deleted or put back to draft tells its registered riders, and a ride called off then
 * published again tells them it is back on (docs/LEDGER_*.md NOTIF-32).
 * team1 has user1 (admin), user2 (organizer) and user3 (member); user3 is registered.
 */
@QuarkusTest
class RideWithdrawalNotificationTest extends AbstractResourceTest {

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;
  @Inject NotificationTestData notifications;
  @Inject MockMailbox mailbox;
  @Inject PublicationPublishScheduler publishScheduler;
  @Inject RideRepository rideRepository;

  @InjectMock WebhookHttpClient webhookHttp;

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    mailbox.clear();
  }

  /** A ride of user1 with one group, user3 registered to it. */
  private Ride registeredRide(Instant when, Status status) {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", when, status);
    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    dataService.createParticipation(group, user3);
    return ride;
  }

  private Ride registeredRide() {
    return registeredRide(nextWeek, Status.PUBLISHED);
  }

  private String ridePath() {
    return "/api/teams/" + team1Slug + "/rides/sortie";
  }

  private void delete() {
    given().auth().oauth2(getAccessToken(USER1)).when().delete(ridePath()).then().statusCode(204);
  }

  private void setStatus(Status status) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("status", status.name()))
        .when()
        .patch(ridePath() + "/status")
        .then()
        .statusCode(200);
  }

  private void dispatchNow() {
    notifications.makeEventsDue();
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
  }

  private long cancellationsFor(User user) {
    return notifications.notificationTypesFor(user).stream()
        .filter(type -> type == NotificationType.RIDE_CANCELLED)
        .count();
  }

  private void undelete() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .when()
        .post(ridePath() + "/undelete")
        .then()
        .statusCode(200);
  }

  /** How many times {@code user} was told the ride is back on. */
  private long backOnFor(User user) {
    return notifications.changesFor(user).stream()
        .filter(changes -> changes.equals(List.of(NotificationChange.REINSTATED)))
        .count();
  }

  private void setWebhook() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(new TeamWebhookRequest("https://example.org/hook", "fr", true))
        .when()
        .put("/api/teams/" + team1Slug + "/webhook")
        .then()
        .statusCode(200);
  }

  @Test
  void deletion_goesAtOnce_opensTheAgenda_andIsNotRelayed() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    setWebhook();
    registeredRide();

    delete();
    // No delay to skip: a deletion is due at once.
    while (dispatchService.dispatchOne()) {
      // fan out
    }
    deliveryService.sendDue(NotificationChannel.EMAIL);

    assertEquals(1, cancellationsFor(user3));
    assertEquals(0, cancellationsFor(user2), "not registered");
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
    List<Mail> mails = mailbox.getMailsSentTo(EMAIL3);
    assertEquals(1, mails.size());
    String text = mails.getFirst().getText();
    assertTrue(text.contains("/teams/" + team1Slug + "/agenda"), text);
    assertFalse(text.contains("/rides/sortie"), text);
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].type", equalTo("RIDE_CANCELLED"))
        .body("items[0].subjectType", equalTo("TEAM"))
        .body("items[0].subjectSlug", equalTo(team1Slug))
        .body("items[0].subjectName", equalTo("Sortie"));
  }

  @Test
  void deletion_restoredBeforeTheDispatch_tellsNobody() {
    registeredRide();

    delete();
    undelete();
    dispatchNow();

    assertEquals(0, cancellationsFor(user3));
    assertEquals(0, backOnFor(user3));
  }

  @Test
  void deletion_purgedOnceSent_keepsTheNotification() {
    registeredRide();

    delete();
    dispatchNow();
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete(ridePath() + "/permanent")
        .then()
        .statusCode(204);

    assertEquals(1, cancellationsFor(user3));
  }

  @Test
  void unpublish_waits_thenTells_butNotWhoeverDidIt() {
    Ride ride = registeredRide();
    dataService.createParticipation(dataService.createRideGroup(user1, ride, "G2", 1), user1);

    setStatus(Status.DRAFT);
    while (dispatchService.dispatchOne()) {
      // not due yet
    }
    assertEquals(0, cancellationsFor(user3), "waits like a ride edit");
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
    assertEquals(0, cancellationsFor(user1), "did it");
  }

  @Test
  void unpublish_publishedAgainBeforeTheDispatch_tellsNobody() {
    registeredRide();

    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    dispatchNow();

    assertEquals(0, cancellationsFor(user3));
  }

  /** The withdrawal has a key of its own: a later cancellation, or withdrawal, is still told. */
  @Test
  void unpublished_republished_thenCancelled_tellsBothTimes() {
    registeredRide();

    setStatus(Status.DRAFT);
    dispatchNow();
    setStatus(Status.PUBLISHED);
    setStatus(Status.CANCELLED);
    dispatchNow();

    assertEquals(2, cancellationsFor(user3));
  }

  @Test
  void aSecondWithdrawal_isToldToo() {
    registeredRide();

    setStatus(Status.DRAFT);
    dispatchNow();
    setStatus(Status.PUBLISHED);
    delete();
    dispatchNow();

    assertEquals(2, cancellationsFor(user3));
  }

  @Test
  void unpublish_cancelledMeanwhile_tellsOnce() {
    registeredRide();

    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    setStatus(Status.CANCELLED);
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
  }

  /** Cancelled straight from the draft, no cancellation is queued: the withdrawal says it. */
  @Test
  void unpublish_thenCancelledAsADraft_tellsOnce() {
    registeredRide();

    setStatus(Status.DRAFT);
    setStatus(Status.CANCELLED);
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
  }

  /** An earlier cancellation, told long ago, still holds its key: it does not stand for this one. */
  @Test
  void unpublish_thenCancelledAsADraft_afterAnEarlierCancellation_stillTells() {
    registeredRide();
    setStatus(Status.CANCELLED);
    dispatchNow();
    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);

    setStatus(Status.DRAFT);
    setStatus(Status.CANCELLED);
    dispatchNow();

    assertEquals(2, cancellationsFor(user3));
  }

  @Test
  void unpublish_thenDeletedAsADraft_stillTells() {
    registeredRide();

    setStatus(Status.DRAFT);
    delete();
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
  }

  @Test
  void deletingACancelledRide_tellsNobody() {
    registeredRide(nextWeek, Status.CANCELLED);
    delete();
    assertTrue(notifications.events().isEmpty());
  }

  @Test
  void deletingADraft_tellsNobody() {
    registeredRide(nextWeek, Status.DRAFT);
    delete();
    assertTrue(notifications.events().isEmpty());
  }

  @Test
  void deletingAPastRide_tellsNobody() {
    registeredRide(Instant.now().minus(1, ChronoUnit.DAYS), Status.PUBLISHED);
    delete();
    assertTrue(notifications.events().isEmpty());
  }

  // Back on.

  @Test
  void cancelled_thenPublishedAgain_tellsTheRegisteredOnly_notTheWebhook() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    registeredRide();
    setStatus(Status.CANCELLED);
    dispatchNow();
    setWebhook();

    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    dispatchNow();
    deliveryService.sendDue(NotificationChannel.EMAIL);

    assertEquals(1, backOnFor(user3));
    assertEquals(0, backOnFor(user2), "not registered");
    // The one delivery is the ride's announcement (RIDE_PUBLISHED, never queued for this ride until
    // now): the reinstatement is not relayed.
    assertEquals(1, notifications.webhookDeliveryStatuses().size());
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items.find { it.type == 'RIDE_UPDATED' }.changes", equalTo(List.of("REINSTATED")))
        .body("items.find { it.type == 'RIDE_UPDATED' }.subjectType", equalTo("RIDE"))
        .body("items.find { it.type == 'RIDE_UPDATED' }.subjectSlug", equalTo("sortie"));
  }

  @Test
  void unpublished_thenPublishedAgain_tellsItIsBackOn() {
    registeredRide();
    setStatus(Status.DRAFT);
    dispatchNow();

    setStatus(Status.PUBLISHED);
    // No delay to skip.
    while (dispatchService.dispatchOne()) {
      // fan out
    }

    assertEquals(1, backOnFor(user3));
  }

  @Test
  void deleted_thenRestored_tellsItIsBackOn() {
    registeredRide();
    delete();
    dispatchNow();

    undelete();
    dispatchNow();

    assertEquals(1, backOnFor(user3));
  }

  @Test
  void callingOffNotYetTold_thenPublishedAgain_tellsNobody() {
    registeredRide();

    setStatus(Status.CANCELLED);
    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    dispatchNow();

    assertEquals(0, cancellationsFor(user3));
    assertEquals(0, backOnFor(user3));
  }

  @Test
  void joinedAfterTheCallingOff_isNotTold() {
    Ride ride = registeredRide();
    setStatus(Status.DRAFT);
    dispatchNow();
    dataService.createParticipation(dataService.createRideGroup(user1, ride, "G2", 1), user2);

    setStatus(Status.PUBLISHED);
    dispatchNow();

    assertEquals(1, backOnFor(user3));
    assertEquals(0, backOnFor(user2));
  }

  @Test
  void aSecondCycle_tellsBothWaysAgain() {
    registeredRide();
    for (int cycle = 0; cycle < 2; cycle++) {
      setStatus(Status.CANCELLED);
      dispatchNow();
      setStatus(Status.DRAFT);
      setStatus(Status.PUBLISHED);
      dispatchNow();
    }

    assertEquals(2, cancellationsFor(user3));
    assertEquals(2, backOnFor(user3));
  }

  @Test
  void cancellationStillWaiting_thenCancelledAgain_tellsOnce() {
    registeredRide();

    setStatus(Status.CANCELLED);
    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    setStatus(Status.CANCELLED);
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
    assertEquals(0, backOnFor(user3));
  }

  @Test
  void scheduledPublication_tellsItIsBackOn_itsAuthorToo() throws Exception {
    Ride ride = registeredRide();
    dataService.createParticipation(dataService.createRideGroup(user1, ride, "G2", 1), user1);
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(Map.of("status", Status.DRAFT.name()))
        .when()
        .patch(ridePath() + "/status")
        .then()
        .statusCode(200);
    dispatchNow();
    assertEquals(1, cancellationsFor(user1), "called off by someone else");
    QuarkusTransaction.requiringNew()
        .run(() ->
            rideRepository.findById(ride.getId()).setPublishAt(Instant.now().minusSeconds(5)));

    // Package-private, in another package: called through the CDI proxy.
    Method autoPublish =
        PublicationPublishScheduler.class.getDeclaredMethod("autoPublishPublications");
    autoPublish.setAccessible(true);
    autoPublish.invoke(publishScheduler);
    dispatchNow();

    assertEquals(1, backOnFor(user3));
    assertEquals(1, backOnFor(user1), "the author published nothing by hand");
  }

  /** Restored while the deletion is being told: it waits, then tells they are back on. */
  @Test
  void restoredDuringTheFanOutOfTheDeletion_waitsThenTells() throws Exception {
    registeredRide();
    delete();
    long eventId = dispatchService.claimNextPending().orElseThrow();

    ExecutorService executor = Executors.newSingleThreadExecutor();
    try {
      Future<?> restored =
          QuarkusTransaction.requiringNew()
              .call(() -> {
                dispatchService.fanOut(eventId);
                Future<?> undelete = executor.submit(this::undelete);
                assertThrows(
                    TimeoutException.class,
                    () -> undelete.get(2, TimeUnit.SECONDS),
                    "the restoration waits for the fan-out in progress");
                return undelete;
              });
      restored.get(60, TimeUnit.SECONDS);
    } finally {
      executor.shutdownNow();
    }
    dispatchNow();

    assertEquals(1, cancellationsFor(user3));
    assertEquals(1, backOnFor(user3));
  }

  @Test
  void aRideAlreadyLeft_isNotBackOn() {
    registeredRide(Instant.now().minus(1, ChronoUnit.DAYS), Status.CANCELLED);

    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);

    assertTrue(
        notifications.events().stream()
            .noneMatch(event -> event.type() == NotificationType.RIDE_UPDATED));
  }

  @Test
  void whoeverPublishesAgain_isNotTold() {
    Ride ride = registeredRide();
    dataService.createParticipation(dataService.createRideGroup(user1, ride, "G2", 1), user1);
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(Map.of("status", Status.CANCELLED.name()))
        .when()
        .patch(ridePath() + "/status")
        .then()
        .statusCode(200);
    dispatchNow();
    assertEquals(1, cancellationsFor(user1));

    setStatus(Status.DRAFT);
    setStatus(Status.PUBLISHED);
    dispatchNow();

    assertEquals(1, backOnFor(user3));
    assertEquals(0, backOnFor(user1), "did it");
  }
}
