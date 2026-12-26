package fr.pedalons.service.weather;

import static org.geolatte.geom.builder.DSL.g;
import static org.geolatte.geom.builder.DSL.point;
import static org.geolatte.geom.crs.CoordinateReferenceSystems.WGS84;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.route.GpxTrackRepository.TrackRevision;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.trip.TripStageRepository;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherNeedRepository;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.hibernate.Session;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-315: a planning pass over thousands of rides, and one that loses a batch.
 *
 * <p>The volume is judged on its cause, not on a duration: Hibernate checks every managed entity
 * before each query, and a pass makes one query per route missing from the sample cache, so the
 * entities managed at that moment must not grow with the number of rides.
 */
@QuarkusTest
class WeatherPlannerVolumeTest extends AbstractResourceTest {

  private static final Logger LOG = Logger.getLogger(WeatherPlannerVolumeTest.class);

  private static final int MANY_RIDES = 3_000;

  /** Far under what 3,000 rides bring together (a ride, its group and its route each). */
  private static final int MAX_MANAGED_ENTITIES = 1_000;

  @InjectSpy RouteSampleLookup sampleLookup;

  @Inject WeatherPlanner planner;
  @Inject WeatherObjectIndex index;
  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherNeedRepository needRepository;
  @Inject RideRepository rideRepository;
  @Inject TripRepository tripRepository;
  @Inject TripStageRepository tripStageRepository;
  @Inject PlaceRepository placeRepository;
  @Inject DomainResolver domainResolver;
  @Inject EntityManager entityManager;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(dataService.getOrCreateDefaultDomain());
  }

  /** A ride with one group on a route of its own, held by one cell. */
  private record RoutedRide(long id, long trackId, CellKey cell) {

    ObjectRef ref() {
      return new ObjectRef(ChangeType.RIDE, id);
    }
  }

  /** 200 m from the centre of a cell: every sample falls in that cell, in the 200 m band. */
  private static List<TrackPoint> shortTrack(double lat, double lon) {
    return WeatherTestFixtures.northbound(lat, lon, 0.2, 170);
  }

  private static CellKey trackCell(double lat, double lon) {
    return CellKey.of(lat, lon, 170.0);
  }

  /** The {@code i}-th latitude, two cells from the previous one. */
  private static double lat(int i) {
    return 40.0 + i * 0.1;
  }

  private Route route(String name, double lat, double lon) {
    return dataService.createRouteWithTracks(
        team1, user1, name, Visibility.PUBLIC, List.of(shortTrack(lat, lon)));
  }

  private RoutedRide routedRide(String slug, double lat, Instant dateTime) {
    return QuarkusTransaction.joiningExisting()
        .call(() -> {
          Route route = route("Route " + slug, lat, 4.0);
          Ride ride =
              dataService.createRide(
                  team1,
                  user1,
                  "Ride " + slug,
                  slug,
                  dateTime,
                  Visibility.PUBLIC,
                  Status.PUBLISHED);
          RideGroup group = dataService.createRideGroup(user1, ride, "Groupe");
          dataService.setRideGroupRoute(group, route);
          return new RoutedRide(
              ride.getId(), route.getTracks().iterator().next().getId(), trackCell(lat, 4.0));
        });
  }

  /** Reading the points of this track fails from now on, as a row the code cannot read would. */
  private void failOnTrack(long trackId) {
    doAnswer(
            invocation -> {
              List<TrackRevision> tracks = invocation.getArgument(0);
              if (tracks.stream().anyMatch(track -> track.id() == trackId)) {
                throw new IllegalStateException("unreadable track");
              }
              return invocation.callRealMethod();
            })
        .when(sampleLookup)
        .samples(any());
  }

  private @Nullable WeatherCell cell(CellKey key) {
    return QuarkusTransaction.requiringNew()
        .call(() -> WeatherTestFixtures.cell(cellRepository, key));
  }

  @Test
  void plan_thousandsOfRides_neverHoldsThemAllInOneSession() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    Instant tomorrow = now.plus(Duration.ofDays(1));
    List<RoutedRide> rides = new ArrayList<>(MANY_RIDES);
    while (rides.size() < MANY_RIDES) {
      QuarkusTransaction.requiringNew()
          .run(() -> {
            for (int i = 0; i < 100; i++) {
              rides.add(routedRide("volume-" + rides.size(), 44.0, tomorrow));
            }
          });
    }
    AtomicInteger reads = new AtomicInteger();
    AtomicInteger mostManaged = new AtomicInteger();
    doAnswer(
            invocation -> {
              reads.incrementAndGet();
              int managed = entityManager.unwrap(Session.class).getStatistics().getEntityCount();
              mostManaged.accumulateAndGet(managed, Math::max);
              return invocation.callRealMethod();
            })
        .when(sampleLookup)
        .samples(any());

    long start = System.nanoTime();
    planner.plan(now);
    LOG.infof(
        "Weather pass over %d rides: %d ms, at most %d managed entities",
        MANY_RIDES, (System.nanoTime() - start) / 1_000_000, mostManaged.get());

    assertEquals(MANY_RIDES, reads.get());
    assertTrue(
        mostManaged.get() <= MAX_MANAGED_ENTITIES,
        () -> mostManaged.get() + " managed entities while a track was read");
    assertNotNull(cell(trackCell(44.0, 4.0)));
    Set<ObjectRef> planned = index.objectsAt(trackCell(44.0, 4.0));
    assertTrue(rides.stream().allMatch(ride -> planned.contains(ride.ref())));
  }

  @Test
  void plan_aRideThatFails_costsOnlyItsBatch() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    List<RoutedRide> rides = new ArrayList<>();
    for (int i = 0; i < 150; i++) {
      rides.add(routedRide("batch-" + i, lat(i), now.plus(Duration.ofDays(1))));
    }
    // The planner cuts its batches in the ids, ascending.
    rides.sort(Comparator.comparingLong(RoutedRide::id));
    failOnTrack(rides.getFirst().trackId());

    planner.plan(now);

    for (RoutedRide lost : rides.subList(0, WeatherPlanner.BATCH_SIZE)) {
      assertNull(cell(lost.cell()));
    }
    for (RoutedRide kept : rides.subList(WeatherPlanner.BATCH_SIZE, rides.size())) {
      assertNotNull(cell(kept.cell()));
      assertTrue(index.objectsAt(kept.cell()).contains(kept.ref()));
    }
  }

  @Test
  void plan_afterALostBatch_theIndexKeepsItsRides() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    RoutedRide ride = routedRide("kept", 44.0, now.plus(Duration.ofDays(1)));
    planner.plan(now);
    assertEquals(Set.of(ride.ref()), index.objectsAt(ride.cell()));
    failOnTrack(ride.trackId());

    planner.plan(now.plus(Duration.ofMinutes(5)));

    assertEquals(Set.of(ride.ref()), index.objectsAt(ride.cell()));
  }

  /**
   * The preview is all the second pass knows of the cell: written as it is, its later passage and
   * its rank would replace the ride's (docs/LEDGER_*.md API-211, API-154).
   */
  @Test
  void plan_afterALostBatch_aSharedCellKeepsItsNearerPassageAndItsRank() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    Instant tomorrow = now.plus(Duration.ofDays(1));
    RoutedRide ride = routedRide("shared", 44.0, tomorrow);
    dataService.createGpxPreview(
        domain,
        user1,
        UUID.randomUUID(),
        shortTrack(44.0, 4.0),
        1L,
        now.plus(Duration.ofDays(2)),
        "Europe/Paris",
        null);
    planner.plan(now);
    failOnTrack(ride.trackId());

    Instant later = now.plus(Duration.ofMinutes(5));
    planner.plan(later);

    WeatherCell shared = cell(ride.cell());
    assertNotNull(shared);
    assertEquals(later, shared.getLastDemandAt(), "the second pass asked for the cell");
    assertEquals(tomorrow, shared.getNearestNeedAt());
    assertFalse(shared.isPreviewOnly());
  }

  @Test
  void plan_ridesStagesAndTripsBeyondOneBatch_areAllPlanned() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    Instant tomorrow = now.plus(Duration.ofDays(1));
    int each = WeatherPlanner.BATCH_SIZE + 1;
    // Out of the window itself: only its stages are planned.
    Trip staged = dataService.createTrip(team1, user1, "Staged", now.minus(Duration.ofDays(1)));
    for (int i = 0; i < each; i++) {
      int n = i;
      QuarkusTransaction.requiringNew()
          .run(() -> {
            Ride ride =
                rideRepository.findById(
                    dataService
                        .createRide(team1, user1, "Ride " + n, "ride-" + n, tomorrow)
                        .getId());
            Place place = new Place(ride.getCreatedBy(), ride.getTeam(), "RDV " + n, true, true);
            place.setGeometry(point(WGS84, g(4.0, lat(n))));
            placeRepository.persist(place);
            ride.setStart(place);

            TripStage stage = dataService.createTripStage(user1, staged, "Stage " + n, n, tomorrow);
            tripStageRepository
                .findById(stage.getId())
                .setRoute(route("Stage route " + n, lat(n), 5.0));

            Trip trip = dataService.createTrip(team1, user1, "Trip " + n, tomorrow);
            tripRepository.findById(trip.getId()).setRoute(route("Trip route " + n, lat(n), 6.0));
          });
    }

    assertEquals(3 * each, planner.plan(now));

    for (int i = 0; i < each; i++) {
      assertNotNull(cell(CellKey.of(lat(i), 4.0)), "ride " + i);
      assertNotNull(cell(trackCell(lat(i), 5.0)), "stage " + i);
      assertNotNull(cell(trackCell(lat(i), 6.0)), "trip " + i);
      assertEquals(
          Set.of(new ObjectRef(ChangeType.TRIP, staged.getId())),
          index.objectsAt(trackCell(lat(i), 5.0)));
    }
    // The needs are written by batches too: one per ride, stage and trip without stage.
    assertEquals(3L * each, QuarkusTransaction.requiringNew().call(() -> needRepository.count()));
  }
}
