package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.limits.PlanLimits;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.publication.PublicationEndCalculator.RouteUsers;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.trip.TripService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-240: the weather of a ride, a trip or a preview of the Illimitée plan is
 * planned and fetched at once. The wake-up is off in the tests, so they spy on {@link
 * WeatherDemandWake} — which the services call whatever the switch — and call the planner
 * themselves ({@code WeatherPlannerTest} covers the planning).
 */
@QuarkusTest
class ImmediateWeatherTest extends AbstractResourceTest {

  @Inject PlanLimits planLimits;
  @Inject jakarta.persistence.EntityManager em;
  @Inject RideService rideService;
  @Inject TripService tripService;
  @Inject PublicationEndCalculator publicationEndCalculator;
  @Inject PedalonsQueryContext queryContext;
  @Inject DomainResolver domainResolver;

  @InjectSpy WeatherDemandWake demandWake;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    queryContext.setUserForTest(user1);
  }

  @AfterEach
  void restore() {
    team1.setTier(TeamTier.FREE);
    dataService.setTeamTier(team1, TeamTier.FREE);
  }

  private Instant tomorrow() {
    return Instant.now().plus(Duration.ofDays(1));
  }

  @Test
  void immediateWeather_ofATeam_isTheIllimiteePlanAlone() {
    assertFalse(planLimits.immediateWeather(team1));

    team1.setTier(TeamTier.UNLOCKED);

    assertTrue(planLimits.immediateWeather(team1));
  }

  @Test
  void immediateWeather_ofAUser_isForWhoOrganizesAnUnlockedTeam_notAPlainMember() {
    long domainId = domain.getId();
    assertFalse(planLimits.immediateWeather(user2.getId(), domainId), "a free team");

    dataService.setTeamTier(team1, TeamTier.UNLOCKED);

    assertTrue(planLimits.immediateWeather(user2.getId(), domainId), "an organizer");
    assertFalse(planLimits.immediateWeather(user3.getId(), domainId), "a plain member");
  }

  @Test
  void publishingARide_ofAnUnlockedTeam_schedulesItsWeather() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    Ride ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", tomorrow(), Visibility.PUBLIC, Status.DRAFT);

    rideService.updateStatus(team1Slug, ride.getSlug(), Status.PUBLISHED);

    verify(demandWake).rideAfterCommit(ride.getId());
  }

  @Test
  void publishingARide_ofAFreeTeam_schedulesNothing() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", tomorrow(), Visibility.PUBLIC, Status.DRAFT);

    rideService.updateStatus(team1Slug, ride.getSlug(), Status.PUBLISHED);

    verify(demandWake, never()).rideAfterCommit(anyLong());
  }

  @Test
  void draftingARide_ofAnUnlockedTeam_schedulesNothing() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    Ride ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED);

    rideService.updateStatus(team1Slug, ride.getSlug(), Status.DRAFT);

    verify(demandWake, never()).rideAfterCommit(anyLong());
  }

  @Test
  void publishingATrip_ofAnUnlockedTeam_schedulesItsWeather_aFreeOneNot() {
    Trip free =
        dataService.createTrip(
            team1, user1, "Libre", tomorrow(), Visibility.PUBLIC, Status.DRAFT, null);
    tripService.updateStatus(team1Slug, free.getSlug(), Status.PUBLISHED);
    verify(demandWake, never()).tripAfterCommit(anyLong());

    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    Trip unlocked =
        dataService.createTrip(
            team1, user1, "Illimite", tomorrow(), Visibility.PUBLIC, Status.DRAFT, null);
    tripService.updateStatus(team1Slug, unlocked.getSlug(), Status.PUBLISHED);

    verify(demandWake).tripAfterCommit(unlocked.getId());
  }

  @Test
  void usersIdsOf_aRoute_listsItsLiveRidesAndTrips_andNoOthers() {
    Route route =
        dataService.createRouteWithTracks(
            team1,
            user1,
            "Route",
            Visibility.PUBLIC,
            List.of(WeatherTestFixtures.northbound(44.0, 4.0, 10, 100)));
    Ride direct = dataService.createRide(team1, user1, "Direct", "direct", tomorrow());
    dataService.setRideRoute(direct, route);
    Ride viaGroup = dataService.createRide(team1, user1, "Groupe", "groupe", tomorrow());
    var group = dataService.createRideGroup(user1, viaGroup, "G1");
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.find(fr.pedalons.domain.ride.RideGroup.class, group.getId())
                .setRoute(em.find(Route.class, route.getId())));
    Ride unrelated = dataService.createRide(team1, user1, "Autre", "autre", tomorrow());
    Ride deleted = dataService.createRide(team1, user1, "Supprimee", "supprimee", tomorrow());
    dataService.setRideRoute(deleted, route);
    dataService.deleteRide(deleted);
    Trip trip =
        dataService.createTrip(
            team1, user1, "Voyage", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);
    TripStage stage = dataService.createTripStage(user1, trip, "Etape", 0);
    dataService.setTripStageRoute(stage, route);
    Trip otherTrip =
        dataService.createTrip(
            team1, user1, "Autre voyage", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);

    RouteUsers users =
        QuarkusTransaction.requiringNew()
            .call(() -> publicationEndCalculator.usersIdsOf(em.find(Route.class, route.getId())));

    assertEquals(
        java.util.Set.of(direct.getId(), viaGroup.getId()), java.util.Set.copyOf(users.rideIds()));
    assertFalse(users.rideIds().contains(unrelated.getId()));
    assertEquals(List.of(trip.getId()), users.tripIds());
    assertFalse(users.tripIds().contains(otherTrip.getId()));
  }
}
