package fr.pedalons.service.notification;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.NotificationDelivery;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.notifications.request.NotificationPreferenceUpdate;
import fr.pedalons.dto.notifications.request.NotificationPreferencesRequest;
import fr.pedalons.dto.notifications.request.NotificationTeamPreferenceUpdate;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.teams.request.TeamWebhookRequest;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationDeliveryStatus;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.notification.event.TripPublished;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.WallTimes;
import io.quarkus.mailer.Mail;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Phase 5 of the notifications: the five new types, team mutes, the daily digest and the team
 * webhook. Same fixture as {@link NotificationPipelineTest}: team1 has user1 (admin), user2
 * (organizer) and user3 (member); user4 and user5 are outsiders.
 */
@QuarkusTest
class NotificationPhase5Test extends AbstractResourceTest {

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;
  @Inject NotificationDigestService digestService;
  @Inject TeamWebhookDeliveryService webhookDeliveryService;
  @Inject RideReminderScheduler reminderScheduler;
  @Inject NotificationTestData notifications;
  @Inject NotificationPublisher publisher;
  @Inject NotificationRecipientResolver recipientResolver;
  @Inject MockMailbox mailbox;

  @InjectMock WebhookHttpClient webhookHttp;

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

  private RideRequest ride(
      Status status, Instant dateTime, @Nullable String groupId, @Nullable String startPlaceId) {
    return new RideRequest(
        "Sortie du dimanche",
        MediaDto.builder().build(),
        wall(dateTime),
        status,
        Visibility.PUBLIC,
        startPlaceId,
        null,
        null,
        List.of(new GroupRequest(groupId, "G1", null, null, null, null)),
        null);
  }

  private void createRide(String token) {
    given()
        .auth()
        .oauth2(getAccessToken(token))
        .contentType("application/json")
        .body(ride(Status.PUBLISHED, nextWeek, null, null))
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(201);
  }

  private void updateRide(String slug, RideRequest request) {
    updateRideAs(USER1, slug, request);
  }

  private void updateRideAs(String user, String slug, RideRequest request) {
    given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(request)
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + slug)
        .then()
        .statusCode(200);
  }

  private void putPreferences(String token, NotificationPreferencesRequest request) {
    given()
        .auth()
        .oauth2(getAccessToken(token))
        .contentType("application/json")
        .body(request)
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(200);
  }

  /** A published ride created by user1, user3 registered to its only group. */
  private record RegisteredRide(Ride ride, RideGroup group) {
    String groupId() {
      return TsidUtils.toString(group.getId());
    }
  }

  private RegisteredRide registeredRide(Instant when) {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", when);
    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    dataService.createParticipation(group, user3);
    return new RegisteredRide(ride, group);
  }

  // ------------------------------------------------------------------ RIDE_REMINDER

  @Test
  void reminder_reachesRegisteredRiders_theDayBefore_once() {
    registeredRide(Instant.now().plus(22, ChronoUnit.HOURS));
    Ride later = dataService.createRide(team1, user1, "Plus tard", "plus-tard", nextWeek);
    dataService.createParticipation(dataService.createRideGroup(user1, later, "G1"), user3);

    assertEquals(1, reminderScheduler.queueReminders(Instant.now()));
    reminderScheduler.queueReminders(Instant.now()); // the next tick, same window
    drain();

    assertEquals(1, notifications.events().size());
    assertEquals(
        List.of(NotificationType.RIDE_REMINDER), notifications.notificationTypesFor(user3));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "not registered");
  }

  @Test
  void reminder_ofARideMovedSince_isSkipped() {
    RegisteredRide registered = registeredRide(Instant.now().plus(22, ChronoUnit.HOURS));
    reminderScheduler.queueReminders(Instant.now());
    updateRide(
        registered.ride().getSlug(), ride(Status.PUBLISHED, nextWeek, registered.groupId(), null));
    drain();

    assertFalse(notifications.notificationTypesFor(user3).contains(NotificationType.RIDE_REMINDER));
  }

  /** A second group of {@code ride}, leaving at {@code startAt}, {@code rider} registered. */
  private void laterGroup(Ride ride, Instant startAt, User rider) {
    RideGroup group = dataService.createRideGroup(user1, ride, "G2", 1);
    dataService.setRideGroupStart(group, startAt);
    dataService.createParticipation(group, rider);
  }

  /** docs/LEDGER_*.md API-343: each departure has its reminder, with its own riders. */
  @Test
  void reminder_isPerDeparture_whenItsGroupIsDue() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    RegisteredRide registered = registeredRide(now.plus(22, ChronoUnit.HOURS));
    laterGroup(registered.ride(), now.plus(26, ChronoUnit.HOURS), user2);

    assertEquals(1, reminderScheduler.queueReminders(now));
    drain();
    assertEquals(
        List.of(NotificationType.RIDE_REMINDER), notifications.notificationTypesFor(user3));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "not due yet");

    assertEquals(1, reminderScheduler.queueReminders(now.plus(4, ChronoUnit.HOURS)));
    drain();
    assertEquals(
        List.of(NotificationType.RIDE_REMINDER), notifications.notificationTypesFor(user2));
    assertEquals(1, notifications.notificationTypesFor(user3).size(), "told once");
    assertEquals(List.of(now.plus(26, ChronoUnit.HOURS)), notifications.subjectDateTimesFor(user2));
  }

  /** docs/LEDGER_*.md API-343: once a group has left, only the others hear the ride is off. */
  @Test
  void cancellation_afterAGroupLeft_tellsTheOthersOnly() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    RegisteredRide registered = registeredRide(now.minus(1, ChronoUnit.HOURS));
    laterGroup(registered.ride(), now.plus(2, ChronoUnit.HOURS), user2);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("status", Status.CANCELLED.name()))
        .when()
        .patch("/api/teams/" + team1Slug + "/rides/sortie/status")
        .then()
        .statusCode(200);
    notifications.makeEventsDue();
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_CANCELLED), notifications.notificationTypesFor(user2));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "their group has left");
  }

  /** The ride answers 404 once its team has turned rides or routes off (API-286). */
  @Test
  void reminder_ofATeamWithoutRidesOrRoutes_isNotQueued() {
    registeredRide(Instant.now().plus(22, ChronoUnit.HOURS));

    dataService.setTeamFeatureFlags(team1, false, true, true, true, true);
    assertEquals(0, reminderScheduler.queueReminders(Instant.now()), "rides off");

    dataService.setTeamFeatureFlags(team1, true, false, true, true, true);
    assertEquals(0, reminderScheduler.queueReminders(Instant.now()), "routes off");

    dataService.setTeamFeatureFlags(team1, true, true, false, true, true);
    assertEquals(1, reminderScheduler.queueReminders(Instant.now()), "only trips off");
  }

  // ------------------------------------------------------------------ RIDE_GROUP_REMOVED

  /** The ride of {@code registered}, its only group replaced by a new one. */
  private RideRequest withNewGroupOnly() {
    return new RideRequest(
        "Sortie du dimanche",
        MediaDto.builder().build(),
        wall(nextWeek),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(new GroupRequest(null, "G2", null, null, null, null)),
        null);
  }

  @Test
  void removingAGroup_tellsItsRiders_theirRegistrationWentWithIt() {
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(registered.ride().getSlug(), withNewGroupOnly());

    notifications.makeEventsDue();
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_GROUP_REMOVED), notifications.notificationTypesFor(user3));
    assertTrue(notifications.notificationTypesFor(user1).isEmpty(), "the organiser who removed it");
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].type", equalTo("RIDE_GROUP_REMOVED"))
        .body("items[0].excerpt", equalTo("G1"));
  }

  @Test
  void removingAGroupNobodyJoined_notifiesNobody() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    dataService.createRideGroup(user1, ride, "G1");
    updateRide(ride.getSlug(), withNewGroupOnly());

    notifications.makeEventsDue();
    drain();

    assertTrue(
        notifications.events().stream()
            .noneMatch(event -> event.type() == NotificationType.RIDE_GROUP_REMOVED),
        String.valueOf(notifications.events()));
  }

  // ------------------------------------------------------------------ RIDE_UPDATED

  @Test
  void rideMoved_notifiesRegisteredRiders_afterTheDelay_withWhatChanged() {
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(1, ChronoUnit.HOURS), registered.groupId(), null));

    drain();
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "still waiting");

    notifications.makeEventsDue();
    drain();

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].type", equalTo("RIDE_UPDATED"))
        .body("items[0].changes", contains(NotificationChange.DATE_TIME.name()));
  }

  @Test
  void editsInQuickSuccession_foldIntoOne_thatComparesFirstAndLast() {
    RegisteredRide registered = registeredRide(nextWeek);
    String place = TsidUtils.toString(dataService.createPlace(team1, user1, "Parking").getId());
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(1, ChronoUnit.HOURS), registered.groupId(), null));
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(1, ChronoUnit.HOURS), registered.groupId(), place));
    notifications.makeEventsDue();
    drain();

    assertEquals(1, notifications.events().size());
    NotificationEventEntry entry = notifications.eventEntries().getFirst();
    assertEquals(
        List.of(NotificationChange.DATE_TIME, NotificationChange.START_PLACE), entry.changeList());
    assertEquals(1, notifications.notificationTypesFor(user3).size());
  }

  @Test
  void editUndoneBeforeTheDelay_notifiesNobody() {
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(1, ChronoUnit.HOURS), registered.groupId(), null));
    updateRide(
        registered.ride().getSlug(), ride(Status.PUBLISHED, nextWeek, registered.groupId(), null));
    notifications.makeEventsDue();
    drain();

    assertEquals(NotificationEventStatus.SKIPPED, notifications.events().getFirst().status());
    assertEquals(0, notifications.notificationCount());
  }

  @Test
  void aLaterEdit_afterTheFirstWentOut_notifiesAgain() {
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(1, ChronoUnit.HOURS), registered.groupId(), null));
    notifications.makeEventsDue();
    drain();
    updateRide(
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(2, ChronoUnit.HOURS), registered.groupId(), null));
    notifications.makeEventsDue();
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_UPDATED, NotificationType.RIDE_UPDATED),
        notifications.notificationTypesFor(user3));
  }

  // ------------------------------------------------------------------ RIDE_JOINED

  @Test
  void join_notifiesTheRideCreator_withTheGroupName() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    RideGroup group = dataService.createRideGroup(user1, ride, "Les rapides");
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .when()
        .post(
            "/api/teams/"
                + team1Slug
                + "/rides/sortie/groups/"
                + TsidUtils.toString(group.getId())
                + "/join")
        .then()
        .statusCode(201);
    drain();

    assertEquals(List.of(NotificationType.RIDE_JOINED), notifications.notificationTypesFor(user1));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "the rider themselves");
    assertEquals("Les rapides", notifications.eventEntries().getFirst().getExcerpt());
  }

  /** The capitaine hears of a join only when the team has capitaines (docs/LEDGER_*.md API-237). */
  @Test
  void join_notifiesTheCapitaine_onlyWhenTheTeamHasCapitaines() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    RideGroup group = dataService.createRideGroup(user1, ride, "Les rapides");
    dataService.setRideGroupLeader(group, user2);
    dataService.setTeamGroupToggles(team1, true, false);

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .when()
        .post(
            "/api/teams/"
                + team1Slug
                + "/rides/sortie/groups/"
                + TsidUtils.toString(group.getId())
                + "/join")
        .then()
        .statusCode(201);
    drain();

    assertEquals(List.of(NotificationType.RIDE_JOINED), notifications.notificationTypesFor(user1));
    assertTrue(
        notifications.notificationTypesFor(user2).isEmpty(), "the capitaine nobody sees as one");
  }

  // ------------------------------------------------------------------ the rider's own start

  /** 08:00 a week from now, in the zone of a team that has none — on a whole second. */
  private static Instant atEight() {
    return LocalDate.now(WallTimes.DEFAULT_ZONE)
        .plusDays(7)
        .atTime(8, 0)
        .atZone(WallTimes.DEFAULT_ZONE)
        .toInstant();
  }

  /** The wall time of {@code instant} in that zone, as a group request carries it. */
  private static LocalTime timeOf(Instant instant) {
    return instant.atZone(WallTimes.DEFAULT_ZONE).toLocalTime();
  }

  /**
   * A published ride created by user1, at {@code when}: user3 in group A, which leaves with it,
   * user2 in group B, which leaves at {@code groupB}.
   */
  private record TwoGroups(Ride ride, RideGroup a, RideGroup b) {}

  private TwoGroups twoGroups(Instant when, Instant groupB) {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", when);
    RideGroup a = dataService.createRideGroup(user1, ride, "A", 0);
    RideGroup b = dataService.createRideGroup(user1, ride, "B", 1);
    dataService.setRideGroupStart(b, groupB);
    dataService.createParticipation(a, user3);
    dataService.createParticipation(b, user2);
    return new TwoGroups(ride, a, b);
  }

  /** The ride of {@code groups}, at {@code when}, group B at {@code groupB}. */
  private static RideRequest twoGroupsRequest(
      TwoGroups groups, Status status, Instant when, LocalTime groupB) {
    return new RideRequest(
        "Sortie",
        MediaDto.builder().build(),
        wall(when),
        status,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(
            new GroupRequest(TsidUtils.toString(groups.a().getId()), "A", null, null, null, null),
            new GroupRequest(
                TsidUtils.toString(groups.b().getId()), "B", groupB, null, null, null)),
        null);
  }

  /** docs/LEDGER_*.md NOTIF-13: each rider is reminded of the time their own group leaves. */
  @Test
  void reminder_givesEachRiderTheStartOfTheirOwnGroup() {
    Instant rideStart = Instant.now().plus(22, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    twoGroups(rideStart, groupB);

    reminderScheduler.queueReminders(Instant.now());
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_REMINDER), notifications.notificationTypesFor(user2));
    assertEquals(List.of(groupB), notifications.subjectDateTimesFor(user2));
    assertEquals(List.of(rideStart), notifications.subjectDateTimesFor(user3));
    // One event per departure, each about its own (API-343).
    assertEquals(
        Set.of(rideStart, groupB),
        notifications.eventEntries().stream()
            .map(e -> Objects.requireNonNull(e.getSubjectDateTime()))
            .collect(java.util.stream.Collectors.toSet()));
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].subjectDateTime", equalTo(groupB.toString()));
  }

  /** The cancellation e-mail gives each rider their group's time, not the ride's. */
  @Test
  void cancellation_emailsEachRiderTheStartOfTheirOwnGroup() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(150, ChronoUnit.MINUTES); // 10:30
    TwoGroups groups = twoGroups(rideStart, groupB);

    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.CANCELLED, rideStart, timeOf(groupB)));
    drain();
    deliveryService.sendDue(NotificationChannel.EMAIL);

    List<Mail> toB = mailbox.getMailsSentTo(EMAIL2);
    assertEquals(1, toB.size());
    assertTrue(toB.getFirst().getText().contains("10:30"), toB.getFirst().getText());
    assertFalse(toB.getFirst().getText().contains("08:00"), toB.getFirst().getText());
    List<Mail> toA = mailbox.getMailsSentTo(EMAIL3);
    assertEquals(1, toA.size());
    assertTrue(toA.getFirst().getText().contains("08:00"), toA.getFirst().getText());
  }

  /**
   * docs/LEDGER_*.md NOTIF-14: the subject, the bold title and the preheader lead with the date —
   * the rider's own group's — and the name; the time reads « 10:30 », never « 10h30 ».
   */
  @Test
  void cancellationEmail_leadsWithTheDate_inSubjectTitleAndPreheader() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(150, ChronoUnit.MINUTES);
    TwoGroups groups = twoGroups(rideStart, groupB);

    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.CANCELLED, rideStart, timeOf(groupB)));
    drain();
    deliveryService.sendDue(NotificationChannel.EMAIL);

    String when = NotificationTexts.formatDateTime(groupB, "fr", "Europe/Paris");
    assertTrue(when.endsWith(" · 10:30"), when);
    Mail mail = mailbox.getMailsSentTo(EMAIL2).getFirst();
    assertEquals("Annulée, " + when + " : Sortie", mail.getSubject());
    assertTrue(
        mail.getHtml().contains("<strong>Annulée, " + when + " : Sortie</strong>"), mail.getHtml());
    assertTrue(
        mail.getHtml().contains("display:none")
            && mail.getHtml().contains(">" + when + " : Sortie — La sortie du "),
        mail.getHtml());
    assertFalse(mail.getHtml().contains("10h30"), mail.getHtml());
  }

  /** The riders of a removed group are told the time that group was to leave. */
  @Test
  void removingAGroupWithItsOwnTime_givesItsRidersThatTime() {
    RegisteredRide registered = registeredRide(nextWeek);
    Instant groupStart = nextWeek.plus(90, ChronoUnit.MINUTES).truncatedTo(ChronoUnit.SECONDS);
    dataService.setRideGroupStart(registered.group(), groupStart);
    updateRide(registered.ride().getSlug(), withNewGroupOnly());

    notifications.makeEventsDue();
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_GROUP_REMOVED), notifications.notificationTypesFor(user3));
    assertEquals(List.of(groupStart), notifications.subjectDateTimesFor(user3));
  }

  /** Whoever organises the ride hears when the group joined leaves. */
  @Test
  void join_givesTheStartOfTheGroupJoined() {
    Instant rideStart = nextWeek.truncatedTo(ChronoUnit.SECONDS);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", rideStart);
    RideGroup group = dataService.createRideGroup(user1, ride, "Les tardifs");
    Instant groupStart = rideStart.plus(1, ChronoUnit.HOURS);
    dataService.setRideGroupStart(group, groupStart);
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .when()
        .post(
            "/api/teams/"
                + team1Slug
                + "/rides/sortie/groups/"
                + TsidUtils.toString(group.getId())
                + "/join")
        .then()
        .statusCode(201);
    drain();

    assertEquals(List.of(NotificationType.RIDE_JOINED), notifications.notificationTypesFor(user1));
    assertEquals(List.of(groupStart), notifications.subjectDateTimesFor(user1));
  }

  /**
   * A group's own time moved alone is a change for its riders — and for them only, with the new
   * time; the ride the team's webhook announced has not moved.
   */
  @Test
  void groupTimeMovedAlone_notifiesItsRidersOnly_withTheNewTime() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    saveWebhook(USER1, "https://example.org/hook", 200);
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS)); // B at 10h00
    Instant newGroupB = rideStart.plus(3, ChronoUnit.HOURS); // B at 11h00

    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.PUBLISHED, rideStart, timeOf(newGroupB)));
    notifications.makeEventsDue();
    drain();

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user2));
    assertEquals(List.of(newGroupB), notifications.subjectDateTimesFor(user2));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "group A did not move");
    NotificationEventEntry entry = notifications.eventEntries().getFirst();
    assertEquals(List.of(NotificationChange.DATE_TIME), entry.changeList());
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty(), "the ride itself did not move");
  }

  /**
   * The ride moved: the group leaving with it moved, a group with its own time did not — only the
   * first one's riders are told, with the ride's new time.
   */
  @Test
  void rideMoved_doesNotNotifyAGroupThatKeepsItsOwnTime() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    Instant newRideStart = rideStart.plus(30, ChronoUnit.MINUTES);

    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.PUBLISHED, newRideStart, timeOf(groupB)));
    notifications.makeEventsDue();
    drain();

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
    assertEquals(List.of(newRideStart), notifications.subjectDateTimesFor(user3));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "group B leaves at 10h00");
  }

  /** Queues a RideUpdated as a save would, for a state before the change the test chooses. */
  private void queueRideUpdated(RideUpdated event) {
    QuarkusTransaction.requiringNew()
        .run(() -> publisher.publish(event, team1, user1, Duration.ZERO));
    notifications.makeEventsDue();
    drain();
  }

  @Test
  void routeArrived_notifiesTheRidersOfThatGroupOnly() {
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS));
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));

    queueRideUpdated(
        new RideUpdated(
            groups.ride().getId(),
            rideStart,
            null,
            Map.of(
                groups.a().getId(),
                rideStart,
                groups.b().getId(),
                rideStart.plus(2, ChronoUnit.HOURS)),
            Set.of(groups.a().getId(), groups.b().getId())));

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "group B still has none");
    assertEquals(
        List.of(NotificationChange.ROUTE), notifications.eventEntries().getFirst().changeList());
  }

  /**
   * A time that moved and a route that arrived are one event, each rider told once and only of
   * what concerns their group: the one whose group got the route is not told of a time change, the
   * one whose group was retimed is not told a route arrived (NOTIF-20).
   */
  @Test
  void routeArrived_withATimeChange_tellsEachRiderOnlyWhatConcernsTheirGroup() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));

    // Group B was at 9h00 before: its rider is retimed; group A's rider gets the route.
    queueRideUpdated(
        new RideUpdated(
            groups.ride().getId(),
            rideStart,
            null,
            Map.of(groups.a().getId(), rideStart, groups.b().getId(), groupB.minusSeconds(3600)),
            Set.of(groups.a().getId(), groups.b().getId())));

    assertEquals(1, notifications.events().size());
    assertEquals(
        List.of(NotificationChange.DATE_TIME, NotificationChange.ROUTE),
        notifications.eventEntries().getFirst().changeList());
    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user2));
    // user3 rides in A (the route arrived), user2 in B (retimed).
    assertEquals(List.of(List.of(NotificationChange.ROUTE)), notifications.changesFor(user3));
    assertEquals(List.of(List.of(NotificationChange.DATE_TIME)), notifications.changesFor(user2));
  }

  /**
   * The meeting point moved and group A got its first route: everyone is told of the place, only
   * group A's rider of the route (NOTIF-20).
   */
  @Test
  void routeArrived_withAPlaceChange_carriesTheRouteOnlyToTheGroupThatGotIt() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));
    // The ride had another meeting point before the event; it has none now
    Long previousPlace = dataService.createPlace(team1, user1, "Ancien parking").getId();

    queueRideUpdated(
        new RideUpdated(
            groups.ride().getId(),
            rideStart,
            previousPlace,
            Map.of(groups.a().getId(), rideStart, groups.b().getId(), groupB),
            Set.of(groups.a().getId(), groups.b().getId())));

    assertEquals(1, notifications.events().size());
    assertEquals(
        List.of(NotificationChange.START_PLACE, NotificationChange.ROUTE),
        notifications.eventEntries().getFirst().changeList());
    assertEquals(
        List.of(List.of(NotificationChange.START_PLACE, NotificationChange.ROUTE)),
        notifications.changesFor(user3));
    assertEquals(List.of(List.of(NotificationChange.START_PLACE)), notifications.changesFor(user2));
  }

  /** A route that was already there, or an event queued without the groups' routes, tells nobody. */
  @Test
  void routeAlreadyThere_orNotCarriedByTheEvent_notifiesNobody() {
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS));
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));
    Map<Long, Instant> starts =
        Map.of(
            groups.a().getId(), rideStart, groups.b().getId(), rideStart.plus(2, ChronoUnit.HOURS));

    // Only B had none before: A's route is not an arrival, and B still has none.
    queueRideUpdated(
        new RideUpdated(
            groups.ride().getId(), rideStart, null, starts, Set.of(groups.b().getId())));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty());
    assertTrue(notifications.notificationTypesFor(user2).isEmpty());

    // An older release's event carries no routes at all.
    queueRideUpdated(new RideUpdated(groups.ride().getId(), rideStart, null, starts, null));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty());
  }

  /** Both groups as they are, group A given {@code routeA} and group B leaving at {@code groupB}. */
  private static RideRequest routeToGroupA(
      TwoGroups groups, Instant when, Route routeA, Instant groupB) {
    return new RideRequest(
        "Sortie",
        MediaDto.builder().build(),
        wall(when),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(
            new GroupRequest(
                TsidUtils.toString(groups.a().getId()),
                "A",
                null,
                null,
                null,
                routeA.getSlug(),
                null,
                null),
            new GroupRequest(
                TsidUtils.toString(groups.b().getId()),
                "B",
                timeOf(groupB),
                null,
                null,
                null,
                null,
                null)),
        null);
  }

  /**
   * On by default (API-247): saving a published ride with a group's first route tells the riders of
   * that group; saving it again with the same route tells nobody more.
   */
  @Test
  void routeGivenToAGroup_notifiesItsRiders_once() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    RideRequest request =
        routeToGroupA(groups, rideStart, dataService.createRoute(team1, user1, "Boucle"), groupB);

    updateRide(groups.ride().getSlug(), request);
    notifications.makeEventsDue();
    drain();

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
    assertEquals(
        List.of(NotificationChange.ROUTE), notifications.eventEntries().getFirst().changeList());
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "group B still has none");

    updateRide(groups.ride().getSlug(), request);
    notifications.makeEventsDue();
    drain();

    assertEquals(List.of(NotificationType.RIDE_UPDATED), notifications.notificationTypesFor(user3));
  }

  /** One save that retimes group B and gives group A its route: one event, each told their own. */
  @Test
  void timeChangeWithARoute_inOneSave_tellsEachRiderTheirOwnChange() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);

    updateRide(
        groups.ride().getSlug(),
        routeToGroupA(
            groups,
            rideStart,
            dataService.createRoute(team1, user1, "Boucle"),
            groupB.plus(1, ChronoUnit.HOURS)));
    notifications.makeEventsDue();
    drain();

    assertEquals(
        List.of(NotificationChange.DATE_TIME, NotificationChange.ROUTE),
        notifications.eventEntries().getFirst().changeList());
    assertEquals(List.of(List.of(NotificationChange.ROUTE)), notifications.changesFor(user3));
    assertEquals(List.of(List.of(NotificationChange.DATE_TIME)), notifications.changesFor(user2));
  }

  /** The switch turned off: an event queued while it was on is dispatched without its route. */
  @Test
  void routeArrived_whileTheSwitchIsOff_notifiesNobody() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));
    NotificationRecipientResolver resolver =
        (NotificationRecipientResolver)
            ((io.quarkus.arc.ClientProxy) recipientResolver).arc_contextualInstance();

    resolver.routeChangeNotifications = false;
    try {
      queueRideUpdated(
          new RideUpdated(
              groups.ride().getId(),
              rideStart,
              null,
              Map.of(groups.a().getId(), rideStart, groups.b().getId(), groupB),
              Set.of(groups.a().getId(), groups.b().getId())));
    } finally {
      resolver.routeChangeNotifications = true;
    }

    assertTrue(notifications.notificationTypesFor(user3).isEmpty());
  }

  // ------------------------------------------------------------------ route replaced (NOTIF-31)

  /** Saves the ride with {@code routeA} on group A, and dispatches what that queued. */
  private void giveGroupA(TwoGroups groups, Instant rideStart, Route routeA) {
    updateRide(
        groups.ride().getSlug(),
        routeToGroupA(groups, rideStart, routeA, rideStart.plus(2, ChronoUnit.HOURS)));
  }

  /**
   * docs/LEDGER_*.md NOTIF-31: the riders of the group whose route is replaced by another are told,
   * in their own words, and they alone; the team's channel is not.
   */
  @Test
  void routeReplaced_tellsTheRidersOfThatGroupOnly_andIsNotRelayed() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    saveWebhook(USER1, "https://example.org/hook", 200);
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS));
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));

    giveGroupA(groups, rideStart, dataService.createRoute(team1, user1, "Autre boucle"));
    dispatchNow();
    deliveryService.sendDue(NotificationChannel.EMAIL);

    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user3));
    assertEquals(
        List.of(List.of(NotificationChange.ROUTE_CHANGED)), notifications.changesFor(user3));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "group B");
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty(), "a matter for its riders");
    String text = mailbox.getMailsSentTo(EMAIL3).getFirst().getText();
    assertTrue(text.contains("le parcours de votre groupe a chang"), text);
    assertTrue(text.contains("GPX"), text);
  }

  /** docs/LEDGER_*.md NOTIF-31: replaced then put back within the window, nobody is told. */
  @Test
  void routeReplacedAndPutBack_beforeTheDispatch_notifiesNobody() {
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS));
    Route first = dataService.createRoute(team1, user1, "Boucle");
    dataService.setRideGroupRoute(groups.a(), first);

    giveGroupA(groups, rideStart, dataService.createRoute(team1, user1, "Autre boucle"));
    giveGroupA(groups, rideStart, first);
    dispatchNow();

    assertTrue(notifications.notificationTypesFor(user3).isEmpty());
  }

  @Test
  void routeRemoved_notifiesNobody() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));

    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.PUBLISHED, rideStart, timeOf(groupB)));
    dispatchNow();

    assertTrue(notifications.events().isEmpty());
  }

  /**
   * An event queued by an older release carries no replaced routes; with the switch off, one that
   * does is dispatched without them.
   */
  @Test
  void routeReplaced_notCarriedByTheEvent_orSwitchOff_notifiesNobody() {
    Instant rideStart = atEight();
    TwoGroups groups = twoGroups(rideStart, rideStart.plus(2, ChronoUnit.HOURS));
    dataService.setRideGroupRoute(groups.a(), dataService.createRoute(team1, user1, "Boucle"));
    Long previousRoute = dataService.createRoute(team1, user1, "Ancienne").getId();

    queueRideUpdated(new RideUpdated(groups.ride().getId(), rideStart, null, null, Set.of()));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty());

    NotificationRecipientResolver resolver =
        (NotificationRecipientResolver)
            ((io.quarkus.arc.ClientProxy) recipientResolver).arc_contextualInstance();
    resolver.routeChangeNotifications = false;
    try {
      queueRideUpdated(
          new RideUpdated(
              groups.ride().getId(),
              rideStart,
              null,
              null,
              Set.of(),
              Map.of(groups.a().getId(), previousRoute)));
    } finally {
      resolver.routeChangeNotifications = true;
    }
    assertTrue(notifications.notificationTypesFor(user3).isEmpty());
  }

  // ------------------------------------------------------------------ folded edits, several actors

  /** {@code registered} moved by {@code user}, {@code shift} after its original start. */
  private void moveRide(String user, RegisteredRide registered, Duration shift) {
    updateRideAs(
        user,
        registered.ride().getSlug(),
        ride(Status.PUBLISHED, nextWeek.plus(shift), registered.groupId(), null));
  }

  private void dispatchNow() {
    notifications.makeEventsDue();
    drain();
  }

  private static final List<NotificationType> UPDATED_ONCE = List.of(NotificationType.RIDE_UPDATED);

  /** docs/LEDGER_*.md NOTIF-27: a rider who edited still hears of what someone else changed next. */
  @Test
  void riderWhoEdited_isToldOfTheNextEditByAnother_whoIsNot() {
    RegisteredRide registered = registeredRide(nextWeek);
    dataService.createParticipation(registered.group(), user2);
    dataService.createParticipation(registered.group(), user1);

    moveRide(USER2, registered, Duration.ofHours(1));
    moveRide(USER1, registered, Duration.ofHours(2));
    dispatchNow();

    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user2));
    assertTrue(notifications.notificationTypesFor(user1).isEmpty(), "made the last edit");
    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user3));
    assertNull(notifications.eventEntries().getFirst().getActorName(), "two authors");
  }

  /**
   * docs/LEDGER_*.md NOTIF-27: an edit undone by someone else is news to its author alone; the
   * ride the team's webhook announced has not moved.
   */
  @Test
  void editUndoneByAnother_tellsItsAuthorOnly_andIsNotRelayed() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    saveWebhook(USER1, "https://example.org/hook", 200);
    RegisteredRide registered = registeredRide(nextWeek);
    dataService.createParticipation(registered.group(), user2);

    moveRide(USER2, registered, Duration.ofHours(1));
    moveRide(USER1, registered, Duration.ZERO);
    dispatchNow();

    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user2));
    assertEquals(List.of(List.of(NotificationChange.DATE_TIME)), notifications.changesFor(user2));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "nothing moved for them");
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty(), "the ride did not move");
  }

  /** docs/LEDGER_*.md NOTIF-27: whoever made the last edit has seen the ride as it is. */
  @Test
  void authorOfTheFirstAndLastEdits_isNotTold() {
    RegisteredRide registered = registeredRide(nextWeek);
    dataService.createParticipation(registered.group(), user2);
    dataService.createParticipation(registered.group(), user1);

    moveRide(USER2, registered, Duration.ofHours(1));
    moveRide(USER1, registered, Duration.ofHours(2));
    moveRide(USER2, registered, Duration.ofHours(3));
    dispatchNow();

    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "made the last edit");
    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user1));
  }

  /** docs/LEDGER_*.md NOTIF-28: joining between an edit and its undo, one saw the edited time. */
  @Test
  void joinedBetweenAnEditAndItsUndo_isTold() {
    RegisteredRide registered = registeredRide(nextWeek);

    moveRide(USER1, registered, Duration.ofHours(1));
    dataService.createParticipation(registered.group(), user2);
    moveRide(USER1, registered, Duration.ZERO);
    dispatchNow();

    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user2));
    assertTrue(notifications.notificationTypesFor(user3).isEmpty(), "there from the start");
  }

  /** docs/LEDGER_*.md NOTIF-28: joining once the edit is undone, one never saw the edited time. */
  @Test
  void joinedAfterAnEditAndItsUndo_isNotTold() {
    RegisteredRide registered = registeredRide(nextWeek);

    moveRide(USER1, registered, Duration.ofHours(1));
    moveRide(USER1, registered, Duration.ZERO);
    dataService.createParticipation(registered.group(), user2);
    dispatchNow();

    assertTrue(notifications.notificationTypesFor(user2).isEmpty());
  }

  /** docs/LEDGER_*.md NOTIF-27: the event's list, which the team's webhook reads, is the net effect. */
  @Test
  void placeMoved_andATimeEditUndone_theEventSaysThePlaceOnly() {
    RegisteredRide registered = registeredRide(nextWeek);
    dataService.createParticipation(registered.group(), user2);
    String slug = registered.ride().getSlug();
    String place = TsidUtils.toString(dataService.createPlace(team1, user1, "Parking").getId());
    Instant later = nextWeek.plus(1, ChronoUnit.HOURS);

    updateRide(slug, ride(Status.PUBLISHED, nextWeek, registered.groupId(), place));
    updateRideAs(USER2, slug, ride(Status.PUBLISHED, later, registered.groupId(), place));
    updateRide(slug, ride(Status.PUBLISHED, nextWeek, registered.groupId(), place));
    dispatchNow();

    assertEquals(
        List.of(NotificationChange.START_PLACE),
        notifications.eventEntries().getFirst().changeList());
    assertEquals(List.of(List.of(NotificationChange.DATE_TIME)), notifications.changesFor(user2));
    assertEquals(List.of(List.of(NotificationChange.START_PLACE)), notifications.changesFor(user3));
  }

  /** docs/LEDGER_*.md NOTIF-28: a group the first state did not have, retimed once joined. */
  @Test
  void groupCreatedMeanwhile_thenRetimed_tellsItsRider() {
    Instant rideStart = atEight();
    Instant groupB = rideStart.plus(2, ChronoUnit.HOURS);
    TwoGroups groups = twoGroups(rideStart, groupB);
    Instant newGroupB = groupB.plus(1, ChronoUnit.HOURS);
    updateRide(
        groups.ride().getSlug(),
        twoGroupsRequest(groups, Status.PUBLISHED, rideStart, timeOf(newGroupB)));
    RideGroup c = dataService.createRideGroup(user1, groups.ride(), "C", 2);
    dataService.setRideGroupStart(c, groupB);
    dataService.createParticipation(c, user4);
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);

    List<GroupRequest> requested =
        new ArrayList<>(
            twoGroupsRequest(groups, Status.PUBLISHED, rideStart, timeOf(newGroupB)).groups());
    requested.add(
        new GroupRequest(TsidUtils.toString(c.getId()), "C", timeOf(newGroupB), null, null, null));
    updateRide(
        groups.ride().getSlug(),
        new RideRequest(
            "Sortie",
            MediaDto.builder().build(),
            wall(rideStart),
            Status.PUBLISHED,
            Visibility.PUBLIC,
            null,
            null,
            null,
            requested,
            null));
    dispatchNow();

    assertEquals(UPDATED_ONCE, notifications.notificationTypesFor(user4));
    assertEquals(List.of(newGroupB), notifications.subjectDateTimesFor(user4));
  }

  // ------------------------------------------------------------------ COMMENT_ON_MY_PUBLICATION

  @Test
  void topLevelComment_notifiesTheAuthor_butAReplyDoesNotTellThemAgain() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    String rootId =
        given()
            .auth()
            .oauth2(getAccessToken(USER3))
            .contentType("application/json")
            .body(new CommentRequest("On part à quelle heure ?", null))
            .when()
            .post("/api/teams/" + team1Slug + "/rides/" + ride.getSlug() + "/comments")
            .then()
            .statusCode(201)
            .extract()
            .path("id");
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(new CommentRequest("8h30", rootId))
        .when()
        .post("/api/teams/" + team1Slug + "/rides/" + ride.getSlug() + "/comments")
        .then()
        .statusCode(201);
    drain();

    assertEquals(
        List.of(NotificationType.COMMENT_ON_MY_PUBLICATION),
        notifications.notificationTypesFor(user1));
    assertEquals(
        List.of(NotificationType.COMMENT_REPLY), notifications.notificationTypesFor(user3));
  }

  /**
   * A stage's thread is its trip's (docs/LEDGER_*.md API-11): the trip's author is told, the subject
   * is the trip, and the stage is named beside it so that the links open it (MOB-273). A reply on
   * the same thread names it too.
   */
  @Test
  void commentsOnAStage_areAboutTheTrip_andNameTheStage() {
    Trip trip = dataService.createTrip(team1, user1, "Voyage commente", nextWeek);
    TripStage stage = dataService.createTripStage(user2, trip, "Etape commentee");
    String rootId = commentOnStage(USER3, stage, "On dort où ?", null);
    drain();

    assertEquals(
        List.of(NotificationType.COMMENT_ON_MY_PUBLICATION),
        notifications.notificationTypesFor(user1));
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "the stage's creator");
    NotificationEventEntry event = notifications.eventEntries().getFirst();
    assertEquals(NotificationSubjectType.TRIP, event.getSubjectType());
    assertEquals(trip.getSlug(), event.getSubjectSlug());
    assertEquals("On dort où ?", event.getExcerpt());
    assertEquals(stage.getSlug(), event.getStageSlug());

    commentOnStage(USER1, stage, "Au gîte", rootId);
    drain();

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items.size()", equalTo(1))
        .body("items[0].type", equalTo("COMMENT_REPLY"))
        .body("items[0].subjectType", equalTo("TRIP"))
        .body("items[0].subjectSlug", equalTo(trip.getSlug()))
        .body("items[0].stageSlug", equalTo(stage.getSlug()));
  }

  /** A comment on the trip itself names no stage: the notification opens the trip. */
  @Test
  void topLevelCommentOnATrip_namesNoStage() {
    Trip trip = dataService.createTrip(team1, user1, "Voyage commente", nextWeek);
    dataService.createTripStage(user1, trip, "Etape");
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(new CommentRequest("Je viens", null))
        .when()
        .post("/api/teams/" + team1Slug + "/trips/" + trip.getSlug() + "/comments")
        .then()
        .statusCode(201);
    drain();

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].subjectSlug", equalTo(trip.getSlug()))
        .body("items[0].stageSlug", nullValue());
  }

  private String commentOnStage(
      String email, TripStage stage, String text, @Nullable String parentId) {
    return given()
        .auth()
        .oauth2(getAccessToken(email))
        .contentType("application/json")
        .body(new CommentRequest(text, parentId))
        .when()
        .post("/api/teams/" + team1Slug + "/stages/" + stage.getSlug() + "/comments")
        .then()
        .statusCode(201)
        .extract()
        .path("id");
  }

  // ------------------------------------------------------------------ TEAM_INVITATION

  @Test
  void invitation_reachesTheAccountOfTheAddress_andOpensTheTeamList() {
    dataService.markEmailVerified(user4);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("email", EMAIL4))
        .when()
        .post("/api/teams/" + team1Slug + "/invitations")
        .then()
        .statusCode(201);
    drain();

    assertEquals(
        List.of(NotificationType.TEAM_INVITATION), notifications.notificationTypesFor(user4));
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("items[0].subjectType", equalTo(NotificationSubjectType.TEAM.name()))
        .body("items[0].subjectSlug", equalTo(team1Slug));
  }

  private String inviteUser4() {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("email", EMAIL4))
        .when()
        .post("/api/teams/" + team1Slug + "/invitations")
        .then()
        .statusCode(201)
        .extract()
        .path("id");
  }

  private void assertUnread(int expected) {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/notifications")
        .then()
        .statusCode(200)
        .body("unreadCount", equalTo(expected));
  }

  /** docs/LEDGER_*.md NOTIF-18. */
  @Test
  void invitationAccepted_stopsCountingAsUnread() {
    dataService.markEmailVerified(user4);
    String id = inviteUser4();
    drain();
    assertUnread(1);

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .when()
        .post("/api/users/me/invitations/" + id + "/accept")
        .then()
        .statusCode(200);

    assertUnread(0);
  }

  @Test
  void invitationReplacedThenRevoked_onlyTheLiveOneCounts() {
    dataService.markEmailVerified(user4);
    inviteUser4();
    drain();
    String second = inviteUser4();
    drain();
    assertUnread(1);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/invitations/" + second)
        .then()
        .statusCode(204);

    assertUnread(0);
  }

  /** An unverified account may be someone else's claim on the address. */
  @Test
  void invitation_toAnUnverifiedAccount_notifiesNobody() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("email", EMAIL4))
        .when()
        .post("/api/teams/" + team1Slug + "/invitations")
        .then()
        .statusCode(201);
    drain();

    assertEquals(0, notifications.notificationCount());
  }

  @Test
  void invitation_toAnAddressWithoutAccount_notifiesNobody() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(Map.of("email", "nobody-yet@example.com"))
        .when()
        .post("/api/teams/" + team1Slug + "/invitations")
        .then()
        .statusCode(201);
    drain();

    assertEquals(NotificationEventStatus.DONE, notifications.events().getFirst().status());
    assertEquals(0, notifications.notificationCount());
  }

  // ------------------------------------------------------------------ team mutes

  @Test
  void mutedTeam_silencesItsAnnouncements_butNotWhatConcernsTheMember() {
    putPreferences(
        USER3,
        new NotificationPreferencesRequest(
            List.of(), List.of(new NotificationTeamPreferenceUpdate(team1Slug, true)), null));
    createRide(USER1);
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(
        registered.ride().getSlug(), ride(Status.CANCELLED, nextWeek, registered.groupId(), null));
    drain();

    assertEquals(
        List.of(NotificationType.RIDE_CANCELLED), notifications.notificationTypesFor(user3));
    assertEquals(
        List.of(NotificationType.RIDE_PUBLISHED), notifications.notificationTypesFor(user2));
  }

  @Test
  void preferences_listTheMembersTeams_andRefuseSomeoneElses() {
    putPreferences(
        USER3,
        new NotificationPreferencesRequest(
            List.of(), List.of(new NotificationTeamPreferenceUpdate(team1Slug, true)), true));
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/notifications/preferences")
        .then()
        .statusCode(200)
        .body("teams.find { it.teamSlug == '" + team1Slug + "' }.muted", equalTo(true))
        .body("emailDigest", equalTo(true));

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .contentType("application/json")
        .body(
            new NotificationPreferencesRequest(
                List.of(), List.of(new NotificationTeamPreferenceUpdate(team1Slug, true)), null))
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(404);
  }

  // ------------------------------------------------------------------ daily digest

  @Test
  void digestReader_getsOneEmailAtDigestTime_butUrgentOnesAtOnce() {
    putPreferences(
        USER3,
        new NotificationPreferencesRequest(
            List.of(
                new NotificationPreferenceUpdate(
                    NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
            null,
            true));
    createRide(USER1);
    createRide(USER2);
    drain();

    List<NotificationDelivery> held = notifications.deliveriesFor(user3);
    assertEquals(2, held.size());
    assertTrue(held.stream().allMatch(NotificationDelivery::isDigest));
    assertTrue(held.getFirst().getNextAttemptAt().isAfter(Instant.now()));

    deliveryService.sendDue(NotificationChannel.EMAIL);
    assertTrue(mailbox.getMailsSentTo(EMAIL3).isEmpty(), "the ordinary sender leaves them");

    notifications.makeDeliveriesDue();
    assertEquals(1, digestService.sendDue());
    List<Mail> mails = mailbox.getMailsSentTo(EMAIL3);
    assertEquals(1, mails.size(), "one e-mail for both");
    assertTrue(mails.getFirst().getSubject().contains("2"), mails.getFirst().getSubject());
    assertTrue(
        notifications.deliveriesFor(user3).stream()
            .allMatch(d -> d.getStatus() == NotificationDeliveryStatus.SENT));

    // A cancellation cannot wait for tomorrow morning.
    mailbox.clear();
    RegisteredRide registered = registeredRide(nextWeek);
    updateRide(
        registered.ride().getSlug(), ride(Status.CANCELLED, nextWeek, registered.groupId(), null));
    drain();
    deliveryService.sendDue(NotificationChannel.EMAIL);
    assertEquals(1, mailbox.getMailsSentTo(EMAIL3).size());
  }

  /**
   * docs/LEDGER_*.md NOTIF-14: each digest item is headed by the ride's date and name, not « Nouvelle
   * sortie dans {team} », and the preview text lists them.
   */
  @Test
  void digestItem_isHeadedByTheRidesDateAndName() {
    putPreferences(
        USER3,
        new NotificationPreferencesRequest(
            List.of(
                new NotificationPreferenceUpdate(
                    NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
            null,
            true));
    createRide(USER1);
    drain();
    notifications.makeDeliveriesDue();
    assertEquals(1, digestService.sendDue());

    Instant start =
        Objects.requireNonNull(notifications.eventEntries().getFirst().getSubjectDateTime());
    String heading =
        NotificationTexts.formatDateTime(start, "fr", "Europe/Paris") + " : Sortie du dimanche";
    Mail mail = mailbox.getMailsSentTo(EMAIL3).getFirst();
    assertTrue(mail.getHtml().contains("<strong>" + heading + "</strong>"), mail.getHtml());
    assertFalse(mail.getHtml().contains("Nouvelle sortie dans"), mail.getHtml());
    assertTrue(mail.getHtml().contains("display:none"), mail.getHtml());
    assertTrue(mail.getHtml().contains(">" + heading + "</div>"), mail.getHtml());
    assertTrue(mail.getText().contains(heading), mail.getText());
  }

  // ------------------------------------------------------------------ team webhook

  private void saveWebhook(String token, @Nullable String url, int expectedStatus) {
    given()
        .auth()
        .oauth2(getAccessToken(token))
        .contentType("application/json")
        .body(new TeamWebhookRequest(url, "fr", true))
        .when()
        .put("/api/teams/" + team1Slug + "/webhook")
        .then()
        .statusCode(expectedStatus);
  }

  @Test
  void webhook_relaysAnnouncements_inTheFormatOfItsUrl() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    saveWebhook(USER1, "https://hooks.slack.com/services/T0/B0/secretsecret", 200);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/webhook")
        .then()
        .statusCode(200)
        .body("configured", equalTo(true))
        .body("kind", equalTo("SLACK"))
        .body("maskedUrl", equalTo("https://hooks.slack.com/…cret"));

    createRide(USER2);
    drain();
    assertEquals(1, webhookDeliveryService.sendDue());

    assertEquals(List.of(NotificationDeliveryStatus.SENT), notifications.webhookDeliveryStatuses());
    verify(webhookHttp)
        .post(
            argThat((URI url) -> url.getHost().equals("hooks.slack.com")),
            argThat((String json) ->
                json.startsWith("{\"text\":\"*")
                    && json.contains(" : Sortie du dimanche*")
                    && json.contains("Nouvelle sortie publiée.")
                    && !json.contains("publiée par")));
  }

  /**
   * The subject's zone is frozen at fan-out, carried by the generic payload, and named in the text
   * when it is not the team's — no reader's « chez vous » on a team channel (docs/LEDGER_*.md
   * API-60).
   */
  @Test
  void webhook_writesTheRideInItsZone_namedWhenNotTheTeams() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
    saveWebhook(USER1, "https://example.org/hook", 200);
    // A ride without a place takes its team's zone: Tokyo, then the team moves back to Paris.
    dataService.setTeamTimezone(team1, "Asia/Tokyo");
    createRide(USER2);
    drain();
    dataService.setTeamTimezone(team1, "Europe/Paris");

    NotificationEventEntry event =
        notifications.eventEntries().stream()
            .filter(e -> e.getType() == NotificationType.RIDE_PUBLISHED)
            .findFirst()
            .orElseThrow();
    assertEquals("Asia/Tokyo", event.getSubjectTimezone());
    // The group names are frozen with the event at the fan-out (NOTIF-22); a trip-only field is
    // not.
    assertEquals(List.of("G1"), event.groupNameList());
    assertNull(event.getSubjectEndDate());

    assertEquals(1, webhookDeliveryService.sendDue());
    verify(webhookHttp)
        .post(
            any(),
            argThat((String json) ->
                json.contains("\"timezone\":\"Asia/Tokyo\"")
                    && json.contains("heure de Tokyo")
                    && !json.contains("chez vous")));
  }

  /**
   * A trip's end is frozen at fan-out: its last live stage's day in the trip's zone, a deleted
   * stage not counting (NOTIF-22); a trip has no group names.
   */
  @Test
  void webhook_freezesATripsEndDate_atFanOut() {
    saveWebhook(USER1, "https://example.org/hook", 200);
    Trip trip = dataService.createTrip(team1, user1, "Voyage", nextWeek);
    Instant last = nextWeek.plus(3, ChronoUnit.DAYS);
    dataService.createTripStage(user1, trip, "Etape 1", nextWeek);
    dataService.createTripStage(user1, trip, "Etape 2", last);
    TripStage gone =
        dataService.createTripStage(user1, trip, "Etape 3", nextWeek.plus(9, ChronoUnit.DAYS));
    dataService.deleteTripStage(gone);
    QuarkusTransaction.requiringNew()
        .run(() -> publisher.publish(new TripPublished(trip.getId()), team1, user1, Duration.ZERO));
    notifications.makeEventsDue();
    drain();

    NotificationEventEntry event =
        notifications.eventEntries().stream()
            .filter(e -> e.getType() == NotificationType.TRIP_PUBLISHED)
            .findFirst()
            .orElseThrow();
    assertEquals(
        last.atZone(java.time.ZoneId.of(event.getSubjectTimezone())).toLocalDate(),
        event.getSubjectEndDate());
    assertTrue(event.groupNameList().isEmpty());
  }

  /** The groups are frozen in the rides's display order, not alphabetical (NOTIF-22). */
  @Test
  void webhook_freezesGroupNames_inDisplayOrder() {
    saveWebhook(USER1, "https://example.org/hook", 200);
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType("application/json")
        .body(
            new RideRequest(
                "Sortie",
                MediaDto.builder().build(),
                wall(nextWeek),
                Status.PUBLISHED,
                Visibility.PUBLIC,
                null,
                null,
                null,
                List.of(
                    new GroupRequest(null, "Zèbres", null, null, null, null),
                    new GroupRequest(null, "Alpha", null, null, null, null)),
                null))
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(201);
    drain();
    NotificationEventEntry event =
        notifications.eventEntries().stream()
            .filter(e -> e.getType() == NotificationType.RIDE_PUBLISHED)
            .findFirst()
            .orElseThrow();
    assertEquals(List.of("Zèbres", "Alpha"), event.groupNameList());
  }

  @Test
  void webhook_ignoresPersonalTypes_andRejectedPostsAreNotRetried() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(404);
    saveWebhook(USER1, "https://example.org/hook", 200);

    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(new CommentRequest("Super", null))
        .when()
        .post("/api/teams/" + team1Slug + "/rides/" + ride.getSlug() + "/comments")
        .then()
        .statusCode(201);
    drain();
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty(), "a comment is not news");

    createRide(USER2);
    drain();
    webhookDeliveryService.sendDue();
    assertEquals(
        List.of(NotificationDeliveryStatus.FAILED), notifications.webhookDeliveryStatuses());
  }

  @Test
  void webhook_refusesLocalOrPlainHttpUrls_andNonAdministrators() throws Exception {
    saveWebhook(USER1, "http://hooks.slack.com/services/x", 400);
    saveWebhook(USER1, "https://localhost/hook", 400);
    saveWebhook(USER1, "https://169.254.169.254/latest/meta-data", 400);
    saveWebhook(USER1, "https://10.0.0.5/hook", 400);
    saveWebhook(USER1, null, 400); // no webhook yet, so a URL is required
    saveWebhook(USER3, "https://example.org/hook", 403);

    createRide(USER2);
    drain();
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  // ------------------------------------------------------------------ deactivated domain (API-313)

  @Test
  void deactivatedDomain_isNotRemindedOfItsRides_untilItsReactivation() {
    registeredRide(Instant.now().plus(22, ChronoUnit.HOURS));

    dataService.setDomainActive(domain, false);
    assertEquals(0, reminderScheduler.queueReminders(Instant.now()));

    dataService.setDomainActive(domain, true);
    assertEquals(1, reminderScheduler.queueReminders(Instant.now()));
  }

  @Test
  void deactivatedDomain_dropsItsQueuedEvents_forGood() {
    createRide(USER1);

    dataService.setDomainActive(domain, false);
    drain();
    dataService.setDomainActive(domain, true);
    drain();

    assertEquals(
        List.of(NotificationEventStatus.SKIPPED),
        notifications.events().stream().map(NotificationTestData.EventView::status).toList());
    assertEquals(0, notifications.notificationCount());
  }

  @Test
  void deactivatedDomain_sendsNothingAlreadyFannedOut() throws Exception {
    saveWebhook(USER1, "https://hooks.slack.com/services/T0/B0/secretsecret", 200);
    putPreferences(
        USER2,
        new NotificationPreferencesRequest(
            List.of(
                new NotificationPreferenceUpdate(
                    NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
            null,
            false));
    putPreferences(
        USER3,
        new NotificationPreferencesRequest(
            List.of(
                new NotificationPreferenceUpdate(
                    NotificationType.RIDE_PUBLISHED, NotificationChannel.EMAIL, true)),
            null,
            true));
    createRide(USER1);
    drain();
    mailbox.clear();

    dataService.setDomainActive(domain, false);
    notifications.makeDeliveriesDue();
    assertEquals(1, deliveryService.sendDue(NotificationChannel.EMAIL), "user2, at once");
    assertEquals(0, digestService.sendDue(), "user3, in the digest");
    assertEquals(1, webhookDeliveryService.sendDue());

    assertEquals(0, mailbox.getTotalMessagesSent());
    verify(webhookHttp, never()).post(any(), anyString());
    assertEquals(
        List.of(NotificationDeliveryStatus.SKIPPED), notifications.webhookDeliveryStatuses());
    for (User reader : List.of(user2, user3)) {
      assertEquals(
          List.of(NotificationDeliveryStatus.SKIPPED),
          notifications.deliveriesFor(reader).stream()
              .map(NotificationDelivery::getStatus)
              .toList());
    }
  }
}
