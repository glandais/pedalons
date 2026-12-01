package fr.pedalons.service.weather;

import static org.geolatte.geom.builder.DSL.g;
import static org.geolatte.geom.builder.DSL.point;
import static org.geolatte.geom.crs.CoordinateReferenceSystems.WGS84;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-243: the cell to objects index {@link WeatherPlanner} keeps for the WEATHER
 * signal — rebuilt by a full pass, completed by the single-object plans.
 */
@QuarkusTest
class WeatherPlannerIndexTest extends AbstractResourceTest {

  @Inject WeatherPlanner planner;
  @Inject WeatherObjectIndex index;
  @Inject RideRepository rideRepository;
  @Inject PlaceRepository placeRepository;
  @Inject DomainResolver domainResolver;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(dataService.getOrCreateDefaultDomain());
  }

  private Ride publishedRide(String slug, double lat, double lon) {
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            "Ride " + slug,
            slug,
            Instant.now().plus(Duration.ofDays(1)),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          Ride managed = rideRepository.findById(ride.getId());
          Place place = new Place(managed.getCreatedBy(), managed.getTeam(), "RDV", true, true);
          place.setGeometry(point(WGS84, g(lon, lat)));
          placeRepository.persist(place);
          managed.setStart(place);
        });
    return ride;
  }

  @Test
  void plan_indexesThePublishedRideByItsCells_andALaterPlanWithoutItDropsIt() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    Ride ride = publishedRide("indexed", 44.0, 4.0);
    ObjectRef ref = new ObjectRef(ChangeType.RIDE, ride.getId());
    CellKey cell = CellKey.of(44.0, 4.0);

    planner.plan(now);
    assertTrue(index.objectsAt(cell).contains(ref));

    dataService.deleteRide(ride);
    planner.plan(now);
    assertEquals(Set.of(), index.objectsAt(cell));
  }

  @Test
  void planRide_addsTheRideToTheIndexWithoutAFullPass() {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    planner.plan(now);
    Ride ride = publishedRide("added", 46.0, 5.0);
    CellKey cell = CellKey.of(46.0, 5.0);
    assertEquals(Set.of(), index.objectsAt(cell));

    planner.planRide(ride.getId(), now);

    assertEquals(Set.of(new ObjectRef(ChangeType.RIDE, ride.getId())), index.objectsAt(cell));
  }
}
