package fr.pedalons.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.GpsSyncTestData;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The participation queries feeding the GPS devices and the GPS sync follow the team's modules
 * (docs/LEDGER_*.md API-285): a ride needs {@code enableRides} and {@code enableRoutes}, a trip
 * {@code enableTrips} and {@code enableRoutes}. One test per query, each with its control (the
 * module on) so an empty result cannot come from a broken fixture.
 */
@QuarkusTest
class ParticipationQueriesModuleTest extends AbstractResourceTest {

  @Inject DomainResolver domainResolver;
  @Inject GpsSyncTestData sync;
  @Inject RideParticipationRepository rideParticipations;
  @Inject TripParticipationRepository tripParticipations;

  private Instant now;
  private Instant from;
  private Instant to;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    from = now.minus(1, ChronoUnit.DAYS);
    to = now.plus(7, ChronoUnit.DAYS);
    sync.connect(user3, GpsServiceType.HAMMERHEAD, true);
  }

  private void seedRide() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Sortie du jeudi", "jeudi", now.plus(2, ChronoUnit.DAYS));
    Route route = sync.routeWithGpx(ride, user1, "Boucle des étangs");
    RideGroup group = dataService.createRideGroup(user1, ride, "Groupe A", 0);
    sync.setGroupRoute(group, route);
    dataService.createParticipation(group, user3);
  }

  private void seedTrip() {
    Trip trip = dataService.createTrip(team1, user1, "Traversée", now.plus(1, ChronoUnit.DAYS));
    TripStage stage =
        dataService.createTripStage(user1, trip, "Étape 1", 0, now.plus(1, ChronoUnit.DAYS));
    sync.setStageRoute(stage, sync.routeWithGpx(team1, user1, "Col du Galibier"));
    dataService.createTripParticipation(trip, user3);
  }

  private void setModules(boolean rides, boolean trips, boolean routes) {
    team1.setEnableRides(rides);
    team1.setEnableTrips(trips);
    team1.setEnableRoutes(routes);
    team1 = dataService.updateTeam(team1);
  }

  private int registeredGroups() {
    return rideParticipations
        .findUpcomingRegisteredGroups(domain.getId(), user3.getId(), null, from, to, 50, false)
        .size();
  }

  private int rideSyncTargets() {
    return rideParticipations.findGpsSyncTargets(domain.getId(), from, to).size();
  }

  private int registeredStages() {
    return tripParticipations
        .findUpcomingRegisteredStages(domain.getId(), user3.getId(), null, from, to, 50)
        .size();
  }

  private int stageSyncTargets() {
    return tripParticipations.findGpsSyncStageTargets(domain.getId(), from, to).size();
  }

  @Test
  void findUpcomingRegisteredGroups_followsTheRidesAndRoutesModules() {
    seedRide();
    assertEquals(1, registeredGroups());

    setModules(false, true, true);
    assertEquals(0, registeredGroups());

    setModules(true, true, false);
    assertEquals(0, registeredGroups());

    setModules(true, false, true);
    assertTrue(registeredGroups() > 0, "the trips module has nothing to do with rides");
  }

  @Test
  void findGpsSyncTargets_followsTheRidesAndRoutesModules() {
    seedRide();
    assertEquals(1, rideSyncTargets());

    setModules(false, true, true);
    assertEquals(0, rideSyncTargets());

    setModules(true, true, false);
    assertEquals(0, rideSyncTargets());

    setModules(true, false, true);
    assertEquals(1, rideSyncTargets());
  }

  @Test
  void findUpcomingRegisteredStages_followsTheTripsAndRoutesModules() {
    seedTrip();
    assertEquals(1, registeredStages());

    setModules(true, false, true);
    assertEquals(0, registeredStages());

    setModules(true, true, false);
    assertEquals(0, registeredStages());

    setModules(false, true, true);
    assertEquals(1, registeredStages());
  }

  @Test
  void findGpsSyncStageTargets_followsTheTripsAndRoutesModules() {
    seedTrip();
    assertEquals(1, stageSyncTargets());

    setModules(true, false, true);
    assertEquals(0, stageSyncTargets());

    setModules(true, true, false);
    assertEquals(0, stageSyncTargets());

    setModules(false, true, true);
    assertEquals(1, stageSyncTargets());
  }
}
