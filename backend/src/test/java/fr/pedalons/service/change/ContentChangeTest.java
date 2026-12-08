package fr.pedalons.service.change;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.route.ElevationRefreshRepository;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.service.elevation.ElevationRefreshService;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.thumbnail.MapThumbnailRenderer;
import fr.pedalons.service.weather.WeatherDemandWake;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-242: a write announces itself through {@code ContentChanges}, and the
 * observers do the rest — the weather of the rides and trips that use a route is planned again
 * when its track changes (Illimitée plan), their thumbnails are put back behind the drawing, and a
 * ride restored is planned again. The wake-up is off in the tests, which spy on {@link
 * WeatherDemandWake}.
 */
@QuarkusTest
class ContentChangeTest extends AbstractResourceTest {

  private static final Path EXAMPLE = new File("src/test/resources/example.gpx").toPath();

  @InjectMock MapThumbnailRenderer renderer;

  @Inject RouteService routeService;
  @Inject RideService rideService;
  @Inject ElevationRefreshService elevationRefreshService;
  @Inject ElevationRefreshRepository refreshRepository;
  @Inject ThumbnailBackfillRepository thumbnailBackfillRepository;
  @Inject PedalonsQueryContext queryContext;
  @Inject DomainResolver domainResolver;
  @Inject EntityManager em;

  @InjectSpy WeatherDemandWake demandWake;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    queryContext.setUserForTest(user1);
    try {
      doAnswer(
              invocation -> {
                File output = invocation.getArgument(0);
                ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", output);
                return new TrackExtent(0.5, 0.25);
              })
          .when(renderer)
          .render(
              any(File.class),
              anyList(),
              any(MapThumbnailRenderer.Tone.class),
              any(MapThumbnailRenderer.Palette.class));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
    elevationRefreshService.setAsyncHdEnabledForTest(true);
  }

  @AfterEach
  void restore() {
    dataService.setTeamTier(team1, TeamTier.FREE);
    elevationRefreshService.setAsyncHdEnabledForTest(true);
  }

  private Instant tomorrow() {
    return Instant.now().plus(Duration.ofDays(1));
  }

  private RouteRequest request(String name) {
    return new RouteRequest(
        name,
        MediaDto.builder().markdown("Parcours").build(),
        SurfaceType.ROAD,
        Visibility.PUBLIC,
        null);
  }

  private RouteDto createRoute() {
    return routeService.createRoute(team1Slug, request("Boucle"), EXAMPLE);
  }

  private Ride publishedRideOn(RouteDto route, String slug) {
    Ride ride =
        dataService.createRide(
            team1, user1, slug, slug, tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);
    RideGroup group = dataService.createRideGroup(user1, ride, "Groupe A", 0);
    dataService.setRideGroupRoute(
        group, em.find(fr.pedalons.domain.route.Route.class, TsidUtils.toLong(route.id())));
    return ride;
  }

  private boolean hasRide(Collection<Long> rideIds, Ride ride) {
    return rideIds.contains(ride.getId());
  }

  @Test
  void newTrack_ofAnUnlockedTeam_plansTheWeatherOfItsRides_withoutWaitingForTheHdWrite() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    RouteDto route = createRoute();
    Ride ride = publishedRideOn(route, "sortie-sur-parcours");
    Ride other =
        dataService.createRide(
            team1, user1, "Autre", "autre", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);

    routeService.updateRoute(team1Slug, route.slug(), request("Boucle"), EXAMPLE);

    verify(demandWake)
        .ridesAndTripsAfterCommit(
            argThat(ids -> hasRide(ids, ride) && !hasRide(ids, other)), anyCollection());
    // The HD request is still waiting: nothing was written by the HD pass
    assertNotNull(
        QuarkusTransaction.requiringNew()
            .call(
                () -> refreshRepository.findByRouteId(TsidUtils.toLong(route.id())).orElse(null)));
  }

  @Test
  void newTrack_ofAFreeTeam_plansNothingNow() {
    RouteDto route = createRoute();
    publishedRideOn(route, "sortie-sur-parcours");

    routeService.updateRoute(team1Slug, route.slug(), request("Boucle"), EXAMPLE);

    verify(demandWake, never()).ridesAndTripsAfterCommit(anyCollection(), anyCollection());
  }

  @Test
  void restoringARide_ofAnUnlockedTeam_plansItsWeather_aFreeOneNot() {
    Ride free =
        dataService.createRide(
            team1, user1, "Libre", "libre", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);
    rideService.deleteRide(team1Slug, free.getSlug());
    rideService.undeleteRide(team1Slug, free.getSlug());
    verify(demandWake, never()).rideAfterCommit(anyLong());

    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    Ride unlocked =
        dataService.createRide(
            team1,
            user1,
            "Illimitee",
            "illimitee",
            tomorrow(),
            Visibility.PUBLIC,
            Status.PUBLISHED,
            null);
    rideService.deleteRide(team1Slug, unlocked.getSlug());
    verify(demandWake, never()).rideAfterCommit(unlocked.getId());

    rideService.undeleteRide(team1Slug, unlocked.getSlug());

    verify(demandWake).rideAfterCommit(unlocked.getId());
  }

  @Test
  void newTrack_putsTheThumbnailsOfItsRidesBehind_andNoOthers() {
    RouteDto route = createRoute();
    Ride ride = publishedRideOn(route, "sortie-sur-parcours");
    Ride other =
        dataService.createRide(
            team1, user1, "Autre", "autre", tomorrow(), Visibility.PUBLIC, Status.PUBLISHED, null);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          thumbnailBackfillRepository.stamp(ride.getId());
          thumbnailBackfillRepository.stamp(other.getId());
        });
    assertEquals((short) MapThumbnailRenderer.VERSION, thumbnailVersion(ride.getId()).shortValue());

    routeService.updateRoute(team1Slug, route.slug(), request("Boucle"), EXAMPLE);

    assertNull(thumbnailVersion(ride.getId()), "the ride follows its route");
    assertEquals(
        (short) MapThumbnailRenderer.VERSION,
        thumbnailVersion(other.getId()).shortValue(),
        "a ride that does not use the route is left alone");
  }

  private Short thumbnailVersion(long id) {
    Object value =
        QuarkusTransaction.requiringNew()
            .call(() ->
                em.createNativeQuery(
                        "select thumbnail_version from team_entities where id = ?1", Object.class)
                    .setParameter(1, id)
                    .getSingleResult());
    return value == null ? null : ((Number) value).shortValue();
  }
}
