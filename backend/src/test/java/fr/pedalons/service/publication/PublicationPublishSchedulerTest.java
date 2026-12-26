package fr.pedalons.service.publication;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.post.PostRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.trip.TripStageRepository;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class PublicationPublishSchedulerTest extends AbstractBaseTest {

  @Inject PublicationPublishScheduler publishScheduler;
  @Inject RideRepository rideRepository;
  @Inject PostRepository postRepository;
  @Inject TripRepository tripRepository;
  @Inject TripStageRepository tripStageRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject NotificationTestData notifications;

  private Team team;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    user = dataService.createUser("test@example.com", "Test User");
    team = dataService.createTeam(user, "Test Team", "test-team", Visibility.PUBLIC);
  }

  // ========== Ride Tests ==========

  @Test
  void autoPublish_shouldPublishRideWithPastPublishAt() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Auto Publish Ride",
            "auto-publish-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertNull(updated.getPublishAt());
  }

  /** A ride an older backend wrote has no end: publishing it stores one (API-85). */
  @Test
  void autoPublish_storesTheEndOfARideThatHadNone() {
    Instant start = LocalDate.of(2030, 6, 15).atTime(7, 0).toInstant(ZoneOffset.UTC);
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Programmée",
            "programmee",
            start,
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(60));
    assertNull(dataService.getEndDateTime(ride.getId()), "written without the calculator");

    publishScheduler.autoPublishPublications();

    assertEquals(
        start.plus(PublicationEndCalculator.DEFAULT_DURATION),
        dataService.getEndDateTime(ride.getId()));
  }

  @Test
  void autoPublish_shouldNotPublishRideWithFuturePublishAt() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Future Publish Ride",
            "future-publish-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().plusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.DRAFT, updated.getStatus());
    assertNotNull(updated.getPublishAt());
  }

  @Test
  void autoPublish_shouldNotPublishAlreadyPublishedRide() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Already Published Ride",
            "already-published-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.PUBLISHED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
  }

  @Test
  void autoPublish_shouldNotPublishCancelledRide() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Cancelled Ride",
            "cancelled-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.CANCELLED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.CANCELLED, updated.getStatus());
  }

  // ========== Post Tests ==========

  @Test
  void autoPublish_shouldPublishPostWithPastPublishAt() {
    Post post =
        dataService.createPost(
            team,
            user,
            "Auto Publish Post",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertNull(updated.getPublishAt());
  }

  @Test
  void autoPublish_shouldNotPublishPostWithFuturePublishAt() {
    Post post =
        dataService.createPost(
            team,
            user,
            "Future Publish Post",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().plusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.DRAFT, updated.getStatus());
    assertNotNull(updated.getPublishAt());
  }

  @Test
  void autoPublish_shouldNotPublishAlreadyPublishedPost() {
    Post post =
        dataService.createPost(
            team,
            user,
            "Already Published Post",
            Instant.now(),
            Visibility.PUBLIC,
            Status.PUBLISHED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
  }

  @Test
  void autoPublish_shouldNotPublishCancelledPost() {
    Post post =
        dataService.createPost(
            team,
            user,
            "Cancelled Post",
            Instant.now(),
            Visibility.PUBLIC,
            Status.CANCELLED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.CANCELLED, updated.getStatus());
  }

  @Test
  void autoPublish_shouldUpdatePostDateTimeToPublishAt() {
    Instant originalDateTime = Instant.now().minusSeconds(86400); // yesterday
    Instant publishAt = Instant.now().minusSeconds(3600).truncatedTo(ChronoUnit.MICROS);
    Post post =
        dataService.createPost(
            team,
            user,
            "DateTime Update Post",
            originalDateTime,
            Visibility.PUBLIC,
            Status.DRAFT,
            publishAt);

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertEquals(publishAt, updated.getDateTime());
    assertTrue(updated.isEverPublished());
  }

  /** Withdrawn to draft, then scheduled again: it keeps the date it had (API-323). */
  @Test
  void autoPublish_ofAPostAlreadyPublishedOnce_keepsItsDate() {
    Instant firstPublished = Instant.now().minusSeconds(86400).truncatedTo(ChronoUnit.MICROS);
    Post post =
        dataService.createPost(
            team,
            user,
            "Republished Post",
            firstPublished,
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(60));
    post.setEverPublished(true);
    dataService.updatePost(post);

    publishScheduler.autoPublishPublications();

    Post updated = postRepository.findById(post.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertEquals(firstPublished, updated.getDateTime());
  }

  // ========== Modules switched off (API-287) ==========

  /** A draft of a module switched off stays scheduled, then goes out once the module is back. */
  @Test
  void autoPublish_leavesTheDraftsOfASwitchedOffModuleScheduled() {
    Instant publishAt = Instant.now().minusSeconds(3600).truncatedTo(ChronoUnit.MICROS);
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Sortie",
            "sortie-off",
            Instant.now().plusSeconds(86400),
            Visibility.PUBLIC,
            Status.DRAFT,
            publishAt);
    Trip trip =
        dataService.createTrip(
            team, user, "Voyage", Instant.now(), Visibility.PUBLIC, Status.DRAFT, publishAt);
    Post post =
        dataService.createPost(
            team, user, "Billet", Instant.now(), Visibility.PUBLIC, Status.DRAFT, publishAt);
    dataService.setTeamFeatureFlags(team, false, true, false, false, true);

    publishScheduler.autoPublishPublications();

    assertEquals(Status.DRAFT, rideRepository.findById(ride.getId()).getStatus());
    assertEquals(publishAt, rideRepository.findById(ride.getId()).getPublishAt());
    assertEquals(Status.DRAFT, tripRepository.findById(trip.getId()).getStatus());
    assertEquals(Status.DRAFT, postRepository.findById(post.getId()).getStatus());

    dataService.setTeamFeatureFlags(team, true, true, true, true, true);
    publishScheduler.autoPublishPublications();

    // The test thread's session still holds the drafts read above.
    rideRepository.getEntityManager().clear();
    assertEquals(Status.PUBLISHED, rideRepository.findById(ride.getId()).getStatus());
    assertEquals(Status.PUBLISHED, tripRepository.findById(trip.getId()).getStatus());
    assertEquals(Status.PUBLISHED, postRepository.findById(post.getId()).getStatus());
  }

  /**
   * Published past {@code NOTIFY_GRACE}, a draft goes out without its notification; one just due
   * is still announced (API-287).
   */
  @Test
  void autoPublish_announcesOnlyTheDraftsWithinTheGrace() {
    Instant late = Instant.now().minus(PublicationPublishScheduler.NOTIFY_GRACE).minusSeconds(60);
    Instant due = Instant.now().minusSeconds(30);
    Post latePost =
        dataService.createPost(
            team, user, "En retard", Instant.now(), Visibility.PUBLIC, Status.DRAFT, late);
    Ride dueRide =
        dataService.createRide(
            team,
            user,
            "À l'heure",
            "a-l-heure",
            Instant.now().plusSeconds(86400),
            Visibility.PUBLIC,
            Status.DRAFT,
            due);

    publishScheduler.autoPublishPublications();

    assertEquals(Status.PUBLISHED, postRepository.findById(latePost.getId()).getStatus());
    assertEquals(Status.PUBLISHED, rideRepository.findById(dueRide.getId()).getStatus());
    List<NotificationType> types =
        notifications.events().stream().map(NotificationTestData.EventView::type).toList();
    assertTrue(types.contains(NotificationType.RIDE_PUBLISHED), types.toString());
    assertFalse(types.contains(NotificationType.POST_PUBLISHED), types.toString());
  }

  // ========== Trip Tests ==========

  @Test
  void autoPublish_shouldPublishTripWithPastPublishAt() {
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Auto Publish Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Trip updated = tripRepository.findById(trip.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertNull(updated.getPublishAt());
  }

  /** The calendar reads a stage's own status: left in draft, each stage showed « Brouillon ». */
  @Test
  void autoPublish_shouldPublishTheStagesOfTheTrip() {
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Staged Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));
    TripStage stage = dataService.createTripStage(user, trip, "Stage 1");
    dataService.setTeamEntityStatus(stage, Status.DRAFT);

    publishScheduler.autoPublishPublications();

    assertEquals(Status.PUBLISHED, tripRepository.findById(trip.getId()).getStatus());
    assertEquals(Status.PUBLISHED, tripStageRepository.findById(stage.getId()).getStatus());
  }

  @Test
  void autoPublish_shouldNotPublishTripWithFuturePublishAt() {
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Future Publish Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().plusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Trip updated = tripRepository.findById(trip.getId());
    assertEquals(Status.DRAFT, updated.getStatus());
    assertNotNull(updated.getPublishAt());
  }

  @Test
  void autoPublish_shouldNotPublishAlreadyPublishedTrip() {
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Already Published Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.PUBLISHED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Trip updated = tripRepository.findById(trip.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
  }

  @Test
  void autoPublish_shouldNotPublishCancelledTrip() {
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Cancelled Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.CANCELLED,
            Instant.now().minusSeconds(3600));

    publishScheduler.autoPublishPublications();

    Trip updated = tripRepository.findById(trip.getId());
    assertEquals(Status.CANCELLED, updated.getStatus());
  }

  // ========== Mixed Publication Tests ==========

  @Test
  void autoPublish_shouldHandleMultiplePublicationsOfDifferentTypes() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Multi Ride",
            "multi-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(7200));
    Post post =
        dataService.createPost(
            team,
            user,
            "Multi Post",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Multi Trip",
            Instant.now(),
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(1800));

    publishScheduler.autoPublishPublications();

    Ride updatedRide = rideRepository.findById(ride.getId());
    Post updatedPost = postRepository.findById(post.getId());
    Trip updatedTrip = tripRepository.findById(trip.getId());

    assertEquals(Status.PUBLISHED, updatedRide.getStatus());
    assertEquals(Status.PUBLISHED, updatedPost.getStatus());
    assertEquals(Status.PUBLISHED, updatedTrip.getStatus());
    assertNull(updatedRide.getPublishAt());
    assertNull(updatedPost.getPublishAt());
    assertNull(updatedTrip.getPublishAt());
  }

  @Test
  void autoPublish_shouldDoNothingWhenNoPublications() {
    publishScheduler.autoPublishPublications();

    // Should not throw exception
    assertTrue(true);
  }

  @Test
  void autoPublish_shouldNotPublishPublicationsWithoutPublishAt() {
    Ride ride =
        dataService.createRide(
            team,
            user,
            "No PublishAt Ride",
            "no-publishat-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Status.DRAFT);
    Post post =
        dataService.createPost(
            team, user, "No PublishAt Post", Instant.now(), Visibility.PUBLIC, Status.DRAFT);
    Trip trip =
        dataService.createTrip(
            team, user, "No PublishAt Trip", Instant.now(), Visibility.PUBLIC, Status.DRAFT, null);

    publishScheduler.autoPublishPublications();

    Ride updatedRide = rideRepository.findById(ride.getId());
    Post updatedPost = postRepository.findById(post.getId());
    Trip updatedTrip = tripRepository.findById(trip.getId());

    assertEquals(Status.DRAFT, updatedRide.getStatus());
    assertEquals(Status.DRAFT, updatedPost.getStatus());
    assertEquals(Status.DRAFT, updatedTrip.getStatus());
  }

  @Test
  void autoPublish_shouldPublishAtExactPublishTime() {
    Instant publishTime = Instant.now();
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Exact Time Ride",
            "exact-time-ride",
            LocalDate.of(2025, 6, 15).atTime(0, 0).toInstant(ZoneOffset.UTC),
            Visibility.PUBLIC,
            Status.DRAFT,
            publishTime);

    // Wait a moment to ensure we're past publishTime
    try {
      Thread.sleep(10);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    assertNull(updated.getPublishAt());
  }

  @Test
  void autoPublish_shouldNotUpdateRideDateTimeToPublishAt() {
    Instant originalDateTime =
        LocalDate.of(2025, 6, 15)
            .atTime(10, 0)
            .toInstant(ZoneOffset.UTC)
            .truncatedTo(ChronoUnit.MICROS);
    Instant publishAt = Instant.now().minusSeconds(3600);
    Ride ride =
        dataService.createRide(
            team,
            user,
            "Ride DateTime Unchanged",
            "ride-datetime-unchanged",
            originalDateTime,
            Visibility.PUBLIC,
            Status.DRAFT,
            publishAt);

    publishScheduler.autoPublishPublications();

    Ride updated = rideRepository.findById(ride.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    // Ride dateTime should NOT be updated (unlike Post)
    assertEquals(originalDateTime, updated.getDateTime());
  }

  @Test
  void autoPublish_shouldNotUpdateTripDateTimeToPublishAt() {
    Instant originalDateTime = Instant.now().minusSeconds(86400).truncatedTo(ChronoUnit.MICROS);
    Instant publishAt = Instant.now().minusSeconds(3600);
    Trip trip =
        dataService.createTrip(
            team,
            user,
            "Trip DateTime Unchanged",
            originalDateTime,
            Visibility.PUBLIC,
            Status.DRAFT,
            publishAt);

    publishScheduler.autoPublishPublications();

    Trip updated = tripRepository.findById(trip.getId());
    assertEquals(Status.PUBLISHED, updated.getStatus());
    // Trip dateTime should NOT be updated (unlike Post)
    assertEquals(originalDateTime, updated.getDateTime());
  }
}
