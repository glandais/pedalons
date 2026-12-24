package fr.pedalons.service.notification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Bug found by the TLA+ model of the notification queue (RIDE_UPDATED coalescing vs. the
 * dispatcher's claim / fan-out): an edit whose {@code RideUpdated} folds into an event that the
 * dispatcher has already claimed is lost.
 *
 * <p>At the time, {@code claimNextPending} committed the event PROCESSING and kept its dedup key, as
 * it does again, but nothing made an edit and the fan-out wait for each other: {@code fanOut}
 * reads the ride, snapshots its date, and only releases the key ({@code dedupKey#id}) when it
 * commits. An organiser's edit B landing in between has its {@code insertIfAbsent} ({@code ON
 * CONFLICT (dedup_key) DO NOTHING}) see the committed key and do nothing, while {@code fanOut}
 * announces the ride at its pre-B date. Once B commits nothing is pending: the riders keep "moved
 * to 10:00" while the ride is at 10:30.
 *
 * <p>The interleaving is driven explicitly: the event is claimed; thread B saves edit B (ride
 * date, then {@code publish(RideUpdated)} as {@code RideService.updateRide} does) and keeps its
 * transaction open; the main thread runs {@code fanOut} and commits; B then commits. Grace
 * timeouts keep a fix that adds a lock (B or the fan-out waiting on the other) from deadlocking
 * the test.
 */
@QuarkusTest
class RideUpdatedFoldIntoClaimedEventRaceTest extends AbstractResourceTest {

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationPublisher publisher;
  @Inject NotificationTestData notifications;
  @Inject RideRepository rideRepository;
  @Inject UserRepository userRepository;
  @Inject DomainResolver domainResolver;

  private ExecutorService executor;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    executor = Executors.newSingleThreadExecutor();
  }

  @AfterEach
  void tearDown() {
    executor.shutdownNow();
  }

  @Test
  void editFoldedIntoAClaimedEvent_isStillAnnounced() throws Exception {
    Instant t0 = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    Instant t1 = t0.plus(1, ChronoUnit.HOURS); // edit A: 9:00 -> 10:00
    Instant t2 = t1.plus(30, ChronoUnit.MINUTES); // edit B: 10:00 -> 10:30

    Ride created = dataService.createRide(team1, user1, "Sortie", "sortie", t0);
    RideGroup group = dataService.createRideGroup(user1, created, "G1");
    dataService.createParticipation(group, user3);
    long rideId = created.getId();

    // Edit A commits and queues K = RIDE_UPDATED:<ride>, prev = t0, after the coalescing delay.
    editRide(rideId, t0, t1);
    notifications.makeEventsDue();

    // The dispatcher claims K: PROCESSING, dedup key still held.
    Optional<Long> claimed = dispatchService.claimNextPending();
    assertTrue(claimed.isPresent(), "edit A's event is due and claimed");
    long eventId = claimed.get();

    CountDownLatch bPublished = new CountDownLatch(1);
    CountDownLatch fanOutDone = new CountDownLatch(1);

    // Edit B: moves the ride to t2 and publishes its RideUpdated, transaction kept open.
    Future<?> editB =
        executor.submit(() ->
            inRequest(() ->
                QuarkusTransaction.requiringNew()
                    .run(() -> {
                      applyEdit(rideId, t1, t2);
                      bPublished.countDown();
                      try {
                        // Unfixed, the fan-out never waits on B; a fix that makes it
                        // wait gets B's commit after the grace delay.
                        fanOutDone.await(3, TimeUnit.SECONDS);
                      } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                      }
                    })));

    // A fix that makes B's insert wait on the dispatcher must not hang the test either.
    bPublished.await(3, TimeUnit.SECONDS);
    try {
      QuarkusTransaction.requiringNew()
          .call(() -> {
            dispatchService.fanOut(eventId);
            return null;
          });
    } finally {
      fanOutDone.countDown();
    }
    editB.get(60, TimeUnit.SECONDS);

    // Whatever is still queued is given its chance, delay skipped.
    notifications.makeEventsDue();
    while (dispatchService.dispatchOne()) {
      // drain
    }

    List<NotificationEventEntry> rideUpdates =
        notifications.eventEntries().stream()
            .filter(e -> e.getType() == NotificationType.RIDE_UPDATED)
            .toList();
    Optional<NotificationEventEntry> lastAnnounced =
        rideUpdates.stream()
            .filter(e -> e.getStatus() == NotificationEventStatus.DONE)
            .max(Comparator.comparing(NotificationEventEntry::getProcessedAt));

    assertTrue(lastAnnounced.isPresent(), "edit A at least was announced: " + rideUpdates);
    assertEquals(
        t2,
        lastAnnounced.get().getSubjectDateTime(),
        "the ride is at "
            + t2
            + " but the last RIDE_UPDATED told the riders "
            + lastAnnounced.get().getSubjectDateTime()
            + ", and nothing is queued to correct it (edit B folded into the claimed event"
            + " and was lost): "
            + rideUpdates.stream()
                .map(e -> e.getStatus() + " " + e.getDedupKey() + " " + e.getSubjectDateTime())
                .toList());
  }

  /**
   * NOTIF-11: B lands between the claim and the fan-out's read, so the first announcement already
   * gives B's date; C then brings the ride back to its date before B. An event of B's own, carrying
   * that date as "before", would find nothing changed and leave the riders at B's date.
   */
  @Test
  void editBroughtBackAfterTheFanOutReadIt_isStillAnnounced() throws Exception {
    Instant t0 = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    Instant t1 = t0.plus(1, ChronoUnit.HOURS);
    Instant t2 = t1.plus(30, ChronoUnit.MINUTES);

    assertEquals(List.of(t2, t1), announcedWhenBLandsBeforeTheRead(t0, t1, t2));
  }

  /** NOTIF-11: A undone before the fan-out reads it notifies nobody; made again, it must. */
  @Test
  void editUndoneBeforeTheReadThenRedone_isStillAnnounced() throws Exception {
    Instant t0 = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    Instant t1 = t0.plus(1, ChronoUnit.HOURS);

    assertEquals(List.of(t1), announcedWhenBLandsBeforeTheRead(t0, t1, t0));
  }

  /** NOTIF-11: an edit made while the fan-out holds its event waits, then queues its own. */
  @Test
  void editDuringTheFanOut_waitsForItThenQueuesItsOwn() throws Exception {
    Instant t0 = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    Instant t1 = t0.plus(1, ChronoUnit.HOURS);
    Instant t2 = t1.plus(30, ChronoUnit.MINUTES);
    long rideId = rideWithARider(t0);
    editRide(rideId, t0, t1);
    notifications.makeEventsDue();
    long eventId = dispatchService.claimNextPending().orElseThrow();

    Future<?> editB =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              dispatchService.fanOut(eventId);
              Future<?> edit = executor.submit(() -> inRequest(() -> editRide(rideId, t1, t2)));
              assertThrows(
                  TimeoutException.class,
                  () -> edit.get(1, TimeUnit.SECONDS),
                  "the edit waits for the fan-out in progress");
              return edit;
            });
    editB.get(60, TimeUnit.SECONDS);
    drain();

    assertEquals(List.of(t1, t2), announcedDates());
  }

  /** NOTIF-11: an edit does not inherit the failed attempts of the event it folds into. */
  @Test
  void editFoldedIntoAnEventOnItsLastAttempt_startsTheAttemptsOver() {
    Instant t0 = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    Instant t1 = t0.plus(1, ChronoUnit.HOURS);
    Instant t2 = t1.plus(30, ChronoUnit.MINUTES);
    long rideId = rideWithARider(t0);
    editRide(rideId, t0, t1);
    for (int i = 1; i < dispatchService.maxAttempts(); i++) {
      failOnce();
    }
    editRide(rideId, t1, t2);
    failOnce();
    drain();

    assertEquals(List.of(t2), announcedDates());
  }

  private void failOnce() {
    notifications.makeEventsDue();
    dispatchService.markFailed(
        dispatchService.claimNextPending().orElseThrow(), new IllegalStateException("test"));
  }

  /**
   * A moves the ride from t0 to t1 and is claimed; B moves it to t2 before the fan-out; C brings it
   * back to t1 after. Returns the dates the rider was told, in order.
   */
  private List<Instant> announcedWhenBLandsBeforeTheRead(Instant t0, Instant t1, Instant t2)
      throws Exception {
    long rideId = rideWithARider(t0);
    editRide(rideId, t0, t1);
    notifications.makeEventsDue();
    long eventId = dispatchService.claimNextPending().orElseThrow();
    editRide(rideId, t1, t2);
    QuarkusTransaction.requiringNew()
        .call(() -> {
          dispatchService.fanOut(eventId);
          return null;
        });
    editRide(rideId, t2, t1);
    drain();
    return announcedDates();
  }

  /** The ride's date in each RIDE_UPDATED that went out, in order. */
  private List<Instant> announcedDates() {
    return notifications.eventEntries().stream()
        .filter(e -> e.getType() == NotificationType.RIDE_UPDATED)
        .filter(e -> e.getStatus() == NotificationEventStatus.DONE)
        .sorted(Comparator.comparing(NotificationEventEntry::getProcessedAt))
        .map(NotificationEventEntry::getSubjectDateTime)
        .toList();
  }

  private long rideWithARider(Instant dateTime) {
    Ride created = dataService.createRide(team1, user1, "Sortie", "sortie", dateTime);
    dataService.createParticipation(dataService.createRideGroup(user1, created, "G1"), user3);
    return created.getId();
  }

  private void drain() {
    notifications.makeEventsDue();
    while (dispatchService.dispatchOne()) {
      // drain
    }
  }

  /** One committed edit, as {@code RideService.updateRide}. */
  private void editRide(long rideId, Instant from, Instant to) {
    QuarkusTransaction.requiringNew().run(() -> applyEdit(rideId, from, to));
  }

  /**
   * The part of {@code RideService.updateRide} that matters here: the managed ride moved (flushed
   * at commit), then the {@code RideUpdated} carrying the state before, with the coalescing delay.
   */
  private void applyEdit(long rideId, Instant from, Instant to) {
    Ride ride = rideRepository.findById(rideId);
    assertEquals(from, ride.getDateTime());
    ride.setDateTime(to);
    // A group without a time of its own leaves with the ride.
    ride.getGroups().forEach(group -> group.setStartAt(to));
    rideRepository.persist(ride);
    publisher.publish(
        new RideUpdated(rideId, from, null, null),
        ride.getTeam(),
        userRepository.findById(user1.getId()),
        Duration.ofMinutes(5));
  }

  /** Runs the action in a fresh request context, on the default domain. */
  private void inRequest(Runnable action) {
    ManagedContext requestContext = Arc.container().requestContext();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      action.run();
    } finally {
      requestContext.terminate();
    }
  }
}
