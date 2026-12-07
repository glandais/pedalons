package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.service.security.DomainResolver;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The data migration that removed the route of a ride: {@code V102__ride_route_to_groups.sql} gives
 * each group without a route the one its ride had, then clears the ride's. Run here against rows
 * written the way the previous release left them (the column is no longer mapped on {@code Ride},
 * so it is set in SQL); the trips, which keep the column, are left alone.
 */
@QuarkusTest
class RideRouteToGroupsMigrationTest extends AbstractResourceTest {

  private static final String MIGRATION = "/db/migration/V102__ride_route_to_groups.sql";

  @Inject EntityManager em;
  @Inject DomainResolver domainResolver;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
  }

  private void sql(String statement, Object... params) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          var query = em.createNativeStatement(statement);
          for (int i = 0; i < params.length; i++) {
            query.setParameter(i + 1, params[i]);
          }
          query.execute();
        });
  }

  private Long routeIdOf(Long entityId, String table) {
    Object value =
        QuarkusTransaction.requiringNew()
            .call(() ->
                em.createNativeQuery(
                        "select route_id from " + table + " where id = ?1", Object.class)
                    .setParameter(1, entityId)
                    .getSingleResult());
    return value == null ? null : ((Number) value).longValue();
  }

  private void migrate() throws IOException {
    String script;
    try (InputStream in = getClass().getResourceAsStream(MIGRATION)) {
      script = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String statements =
        Arrays.stream(script.split("\n"))
            .filter(line -> !line.trim().startsWith("--"))
            .reduce("", (a, b) -> a + b + "\n");
    for (String statement : statements.split(";")) {
      if (!statement.isBlank()) {
        sql(statement);
      }
    }
  }

  @Test
  void aGroupWithoutRoute_takesItsRides_aGroupWithOneKeepsIt_andTheRideLosesIt()
      throws IOException {
    Instant soon = Instant.now().plus(3, ChronoUnit.DAYS);
    Route rideRoute = dataService.createRoute(team1, user1, "De la sortie");
    Route ownRoute = dataService.createRoute(team1, user1, "Du groupe");
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", soon);
    RideGroup bare = dataService.createRideGroup(user1, ride, "Sans parcours", 0);
    RideGroup own = dataService.createRideGroup(user1, ride, "Avec parcours", 1);
    dataService.setRideGroupRoute(own, ownRoute);
    sql("update team_entities set route_id = ?1 where id = ?2", rideRoute.getId(), ride.getId());

    migrate();

    assertEquals(rideRoute.getId(), routeIdOf(bare.getId(), "ride_groups"));
    assertEquals(ownRoute.getId(), routeIdOf(own.getId(), "ride_groups"));
    assertNull(routeIdOf(ride.getId(), "team_entities"));
  }

  /**
   * Every group already rides a route of its own: the thumbnail still drew the ride's, so the ride
   * is put back behind the drawing; one whose groups take the ride's route is left as it is.
   */
  @Test
  void aRideNoGroupRidesTheRouteOf_isRedrawn_theOthersAreNot() throws IOException {
    Instant soon = Instant.now().plus(3, ChronoUnit.DAYS);
    Route rideRoute = dataService.createRoute(team1, user1, "Ancienne de la sortie");
    Route ownRoute = dataService.createRoute(team1, user1, "Propre au groupe");
    Ride stale = dataService.createRide(team1, user1, "Carte périmée", "carte-perimee", soon);
    dataService.setRideGroupRoute(
        dataService.createRideGroup(user1, stale, "Avec parcours", 0), ownRoute);
    Ride kept = dataService.createRide(team1, user1, "Carte gardée", "carte-gardee", soon);
    dataService.createRideGroup(user1, kept, "Sans parcours", 0);
    for (Ride ride : new Ride[] {stale, kept}) {
      sql(
          "update team_entities set route_id = ?1, thumbnail_version = 3 where id = ?2",
          rideRoute.getId(),
          ride.getId());
    }

    migrate();

    assertNull(thumbnailVersionOf(stale.getId()));
    assertEquals(3, thumbnailVersionOf(kept.getId()));
  }

  private Integer thumbnailVersionOf(Long entityId) {
    Object value =
        QuarkusTransaction.requiringNew()
            .call(() ->
                em.createNativeQuery(
                        "select thumbnail_version from team_entities where id = ?1", Object.class)
                    .setParameter(1, entityId)
                    .getSingleResult());
    return value == null ? null : ((Number) value).intValue();
  }

  @Test
  void aRideWithoutGroup_losesTheLink() throws IOException {
    Route route = dataService.createRoute(team1, user1, "Orpheline");
    Ride ride =
        dataService.createRide(
            team1, user1, "Sans groupe", "sans-groupe", Instant.now().plus(3, ChronoUnit.DAYS));
    sql("update team_entities set route_id = ?1 where id = ?2", route.getId(), ride.getId());

    migrate();

    assertNull(routeIdOf(ride.getId(), "team_entities"));
  }

  @Test
  void aTrip_keepsItsRoute() throws IOException {
    Route route = dataService.createRoute(team1, user1, "Du voyage");
    Trip trip =
        dataService.createTrip(team1, user1, "Voyage", Instant.now().plus(5, ChronoUnit.DAYS));
    dataService.setTripRoute(trip, route);

    migrate();

    assertEquals(route.getId(), routeIdOf(trip.getId(), "team_entities"));
  }
}
