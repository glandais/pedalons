package fr.pedalons.repository.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The weight of the heat tile, joined once ({@link RouteRideCount}), counts exactly what the former
 * per-route expression counted ({@link LegacyRouteRideCount}) — docs/LEDGER_*.md API-216. Each named
 * case states the value it expects, then both forms are compared route by route, for both teams;
 * the drawn set catches the combinations nobody thought of naming.
 *
 * <p>The HTTP side (403, 404, tile token, filters, the tile itself) stays with the {@code
 * heatTile_*} tests of {@code RouteResourceTest}.
 */
@QuarkusTest
class RouteRideCountEquivalenceTest extends AbstractBaseTest {

  private static final Instant NOW = Instant.now();
  private static final Instant PAST = NOW.minus(30, ChronoUnit.DAYS);
  private static final Instant FUTURE = NOW.plus(30, ChronoUnit.DAYS);

  @Inject EntityManager em;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  private User user;
  private Team team;
  private Team otherTeam;
  private int names;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    dataService.getOrCreateDefaultDomain();
    user = dataService.createUser("weights@example.com", "Weights");
    team = dataService.createTeam(user, "Weights", "weights", Visibility.PUBLIC);
    otherTeam = dataService.createTeam(user, "Other Weights", "other-weights", Visibility.PUBLIC);
    names = 0;
  }

  // ==================== Named cases ====================

  @Test
  void tripRouteAlsoOnOneStage_countsOnce() {
    Route route = route(team);
    Trip trip = trip(team, PAST, route);
    stage(trip, PAST, route);

    assertCounts(Map.of(route.getId(), 1L));
  }

  @Test
  void tripRouteAlsoOnTwoStages_countsOnce() {
    Route route = route(team);
    Trip trip = trip(team, PAST, route);
    stage(trip, PAST, route);
    stage(trip, PAST.plus(1, ChronoUnit.DAYS), route);

    assertCounts(Map.of(route.getId(), 1L));
  }

  @Test
  void twoStagesOnTheRoute_tripWithoutRoute_countsOnce() {
    Route route = route(team);
    Trip trip = trip(team, PAST, null);
    stage(trip, PAST, route);
    stage(trip, PAST.plus(1, ChronoUnit.DAYS), route);

    assertCounts(Map.of(route.getId(), 1L));
  }

  /** The stage's own day decides, not the trip's — both ways. */
  @Test
  void futureTripWithAPastStage_countsOnce_andPastTripWithAFutureStage_doesNot() {
    Route ridden = route(team);
    Route upcoming = route(team);
    stage(trip(team, FUTURE, null), PAST, ridden);
    stage(trip(team, PAST, null), FUTURE, upcoming);

    assertCounts(Map.of(ridden.getId(), 1L));
  }

  /** A future trip on the route, with a past stage on it too: the stage is enough. */
  @Test
  void futureTripOnTheRouteWithAPastStageOnIt_countsOnce() {
    Route route = route(team);
    stage(trip(team, FUTURE, route), PAST, route);

    assertCounts(Map.of(route.getId(), 1L));
  }

  /**
   * A stage given no date takes its trip's ({@code TripStage}'s convenience constructor): {@code
   * date_time} is not nullable, so the {@code coalesce} of the weight never meets a null in the
   * database. It is kept as written.
   */
  @Test
  void stageGivenNoDate_followsItsTrip() {
    Route ridden = route(team);
    Route upcoming = route(team);
    undatedStage(trip(team, PAST, null), ridden);
    undatedStage(trip(team, FUTURE, null), upcoming);

    assertCounts(Map.of(ridden.getId(), 1L));
  }

  @Test
  void draftCancelledHiddenOrDeletedStage_doesNotCount() {
    Route route = route(team);
    Trip trip = trip(team, PAST, null);
    dataService.setTeamEntityStatus(stage(trip, PAST, route), Status.DRAFT);
    dataService.setTeamEntityStatus(stage(trip, PAST, route), Status.CANCELLED);
    dataService.hideForModeration(stage(trip, PAST, route));
    dataService.deleteTripStage(stage(trip, PAST, route));

    assertCounts(Map.of());
  }

  /** A trip that is not live counts neither through its route nor through a live stage. */
  @Test
  void deletedDraftCancelledOrHiddenTrip_doesNotCount() {
    Route route = route(team);
    Trip deleted = trip(team, PAST, route);
    stage(deleted, PAST, route);
    delete(deleted);
    Trip draft = trip(team, PAST, route);
    stage(draft, PAST, route);
    dataService.setTeamEntityStatus(draft, Status.DRAFT);
    Trip cancelled = trip(team, PAST, route);
    stage(cancelled, PAST, route);
    dataService.setTeamEntityStatus(cancelled, Status.CANCELLED);
    Trip hidden = trip(team, PAST, route);
    stage(hidden, PAST, route);
    dataService.hideForModeration(hidden);

    assertCounts(Map.of());
  }

  @Test
  void rideAndTripOnTheRoute_countTwo() {
    Route route = route(team);
    group(ride(team, PAST), route);
    trip(team, PAST, route);

    assertCounts(Map.of(route.getId(), 2L));
  }

  @Test
  void twoGroupsOnTwoRoutes_countOneEach_andThreeGroupsOnOneRoute_countOnce() {
    Route first = route(team);
    Route second = route(team);
    Route shared = route(team);
    Ride split = ride(team, PAST);
    group(split, first);
    group(split, second);
    Ride together = ride(team, PAST);
    group(together, shared);
    group(together, shared);
    group(together, shared);

    assertCounts(Map.of(first.getId(), 1L, second.getId(), 1L, shared.getId(), 1L));
  }

  /**
   * The start of the group on the route decides, neither the ride's own time nor its first
   * departure: a group still to leave has not ridden its route yet (docs/LEDGER_*.md API-345).
   */
  @Test
  void rideGroups_eachCountAtTheirOwnStart() {
    Route ridden = route(team);
    Route upcoming = route(team);
    Ride ride = ride(team, FUTURE);
    dataService.setRideGroupStart(group(ride, ridden), PAST);
    group(ride, upcoming);

    assertCounts(Map.of(ridden.getId(), 1L));
  }

  /** Same team required: neither a trip, a stage nor a ride of another team weighs on a route. */
  @Test
  void publicationsOfAnotherTeamOnATeamRoute_doNotCount() {
    Route route = route(team);
    trip(otherTeam, PAST, route);
    stage(trip(otherTeam, PAST, null), PAST, route);
    group(ride(otherTeam, PAST), route);

    assertCounts(Map.of());
  }

  /** A route nothing rode, and a group with no route, give no row at all. */
  @Test
  void routeNeverRidden_hasNoRow() {
    Route ridden = route(team);
    Route idle = route(team);
    Ride ride = ride(team, PAST);
    group(ride, ridden);
    group(ride, null);
    trip(team, PAST, null);

    Map<Long, Long> counts = assertCounts(Map.of(ridden.getId(), 1L));
    assertFalse(counts.containsKey(idle.getId()));
  }

  // ==================== Drawn set ====================

  /**
   * A few hundred publications drawn with a fixed seed, every switch of the rule flipped at random,
   * routes shared between rides, trips and stages, and across the two teams.
   */
  @Test
  void drawnSet_bothFormsAgreeOnEveryRoute() {
    Random random = new Random(20261220L);
    List<Route> routes = new ArrayList<>();
    for (int i = 0; i < 24; i++) {
      routes.add(route(team));
    }
    for (int i = 0; i < 6; i++) {
      routes.add(route(otherTeam));
    }
    for (int i = 0; i < 70; i++) {
      Ride ride = ride(random.nextInt(6) == 0 ? otherTeam : team, drawnDate(random));
      int groups = 1 + random.nextInt(3);
      for (int g = 0; g < groups; g++) {
        RideGroup group = group(ride, drawnRoute(random, routes, null));
        if (random.nextInt(4) == 0) {
          dataService.setRideGroupStart(group, drawnDate(random));
        }
      }
      spoil(random, ride);
    }
    for (int i = 0; i < 60; i++) {
      Route own = drawnRoute(random, routes, null);
      Trip trip = trip(random.nextInt(6) == 0 ? otherTeam : team, drawnDate(random), own);
      int stages = random.nextInt(5);
      for (int s = 0; s < stages; s++) {
        Route stageRoute = drawnRoute(random, routes, own);
        TripStage stage =
            random.nextInt(4) == 0
                ? undatedStage(trip, stageRoute)
                : stage(trip, drawnDate(random), stageRoute);
        spoil(random, stage);
      }
      spoil(random, trip);
    }

    Map<Long, Long> counts = assertBothFormsAgree(team);
    assertBothFormsAgree(otherTeam);
    // The draw must exercise the rule: several routes ridden, and some more than once.
    assertTrue(counts.size() >= 10, "ridden routes: " + counts.size());
    assertTrue(counts.values().stream().anyMatch(n -> n > 1), "no route ridden twice");
  }

  private static Instant drawnDate(Random random) {
    return random.nextInt(3) == 0
        ? FUTURE.plus(random.nextInt(20), ChronoUnit.DAYS)
        : PAST.minus(random.nextInt(300), ChronoUnit.DAYS);
  }

  /** One of {@code routes}, none one time in five, {@code favourite} one time in three when given. */
  private static @Nullable Route drawnRoute(
      Random random, List<Route> routes, @Nullable Route favourite) {
    if (favourite != null && random.nextInt(3) == 0) {
      return favourite;
    }
    return random.nextInt(5) == 0 ? null : routes.get(random.nextInt(routes.size()));
  }

  /** One time in four, takes {@code entity} out of the count by one of the four ways. */
  private void spoil(Random random, TeamEntity entity) {
    if (random.nextInt(4) != 0) {
      return;
    }
    switch (random.nextInt(4)) {
      case 0 -> dataService.setTeamEntityStatus(entity, Status.DRAFT);
      case 1 -> dataService.setTeamEntityStatus(entity, Status.CANCELLED);
      case 2 -> dataService.hideForModeration(entity);
      default -> delete(entity);
    }
  }

  // ==================== The two forms ====================

  /**
   * Asserts the joined weights of {@link #team} are {@code expected}, that the former expression
   * agrees, and that both still agree seen from the other team.
   */
  private Map<Long, Long> assertCounts(Map<Long, Long> expected) {
    Map<Long, Long> counts = assertBothFormsAgree(team);
    assertEquals(new TreeMap<>(expected), counts);
    assertBothFormsAgree(otherTeam);
    return counts;
  }

  private Map<Long, Long> assertBothFormsAgree(Team of) {
    Map<Long, Long> legacy = legacyCounts(of);
    Map<Long, Long> joined = joinedCounts(of);
    assertEquals(legacy, joined, "former per-route count vs joined weights, team " + of.getSlug());
    return joined;
  }

  /** The former expression, for each route of the team; a route nothing rode (0) left out. */
  private Map<Long, Long> legacyCounts(Team of) {
    return counts(
        "select te.id, "
            + LegacyRouteRideCount.of("te")
            + " from Route te where te.team.id = :team",
        merge(LegacyRouteRideCount.params(NOW), Map.of("team", of.getId())));
  }

  /** The joined weights, as the heat tile reads them. */
  private Map<Long, Long> joinedCounts(Team of) {
    return counts(
        "select te.id, " + RouteRideCount.COUNT + " from Route te" + RouteRideCount.join("te"),
        RouteRideCount.params(of.getId(), NOW));
  }

  private Map<Long, Long> counts(String hql, Map<String, Object> params) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          TypedQuery<Object[]> query = em.createQuery(hql, Object[].class);
          params.forEach(query::setParameter);
          Map<Long, Long> counts = new TreeMap<>();
          for (Object[] row : query.getResultList()) {
            long n = ((Number) row[1]).longValue();
            if (n > 0) {
              counts.put((Long) row[0], n);
            }
          }
          return counts;
        });
  }

  private static Map<String, Object> merge(Map<String, Object> a, Map<String, Object> b) {
    Map<String, Object> merged = new TreeMap<>(a);
    merged.putAll(b);
    return merged;
  }

  // ==================== Data ====================

  private Route route(Team of) {
    return dataService.createRoute(of, user, "Route " + ++names, Visibility.PUBLIC);
  }

  private Ride ride(Team of, Instant dateTime) {
    int n = ++names;
    return dataService.createRide(of, user, "Ride " + n, "ride-" + n, dateTime);
  }

  private RideGroup group(Ride ride, @Nullable Route route) {
    RideGroup group = dataService.createRideGroup(user, ride, "Group " + ++names);
    dataService.setRideGroupRoute(group, route);
    return group;
  }

  private Trip trip(Team of, Instant dateTime, @Nullable Route route) {
    Trip trip = dataService.createTrip(of, user, "Trip " + ++names, dateTime);
    if (route != null) {
      dataService.setTripRoute(trip, route);
    }
    return trip;
  }

  private TripStage stage(Trip trip, Instant dateTime, @Nullable Route route) {
    return routed(dataService.createTripStage(user, trip, "Stage " + ++names, dateTime), route);
  }

  /** A stage given no date: it takes its trip's. */
  private TripStage undatedStage(Trip trip, @Nullable Route route) {
    return routed(dataService.createTripStage(user, trip, "Stage " + ++names), route);
  }

  private TripStage routed(TripStage stage, @Nullable Route route) {
    if (route != null) {
      dataService.setTripStageRoute(stage, route);
    }
    return stage;
  }

  /** Soft-deletes on the managed instance: the caller's copy may be stale after a merge. */
  private void delete(TeamEntity entity) {
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(TeamEntity.class, entity.getId()).setDeleted(true));
  }
}
