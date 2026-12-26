package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.routes.response.ClimbDto;
import fr.pedalons.dto.routes.response.TrackDto;
import fr.pedalons.enums.ClimbNameSource;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WaypointType;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import fr.pedalons.service.route.ClimbNaming.NamedPoint;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.github.glandais.engine.gpx.GpxDocument;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A route imported from a GPX that crosses a pass gets its climb named after the OSM pass the
 * service finds there, unless the author's waypoint says otherwise (docs/LEDGER_*.md API-281), and a
 * service that cannot name anything never fails the import. The fake service serves api 1.18 and a
 * pass at the top of the only climb.
 */
@QuarkusTest
class RouteClimbNamesTest extends AbstractBaseTest {

  /** The route climbs for {@value #UP_M} m at 8 %, then goes down for {@value #DOWN_M} m. */
  private static final double UP_M = 5_000;

  private static final double DOWN_M = 3_000;
  private static final double M_PER_DEG = 111_195.0;
  private static final double LAT0 = 45.0;
  private static final double LON = 6.0;

  @Inject PedalonsQueryContext context;
  @Inject GpxProcessingService gpxProcessingService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;

  private User user;
  private Route route;
  private Path gpxFile;

  /** The relief the fake serves and the GPX carries, so that a failed call still climbs. */
  private static double ele(double d) {
    return d <= UP_M ? 100 + 0.08 * d : 100 + 0.08 * UP_M - 0.08 * (d - UP_M);
  }

  private static double topLat() {
    return LAT0 + UP_M / M_PER_DEG;
  }

  @BeforeEach
  void setUp() throws IOException {
    dataCleaner.cleanAll();
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createUser("admin@example.com", "Admin");
    Team team = dataService.createTeam(user, "Test Team", "test-team", Visibility.PUBLIC);
    route = dataService.createRoute(team, user, "route", Visibility.PUBLIC);
    route.getTracks().clear();
    dataService.updateRoute(route);
    context.setUserForTest(user);

    StringBuilder gpx =
        new StringBuilder(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?><gpx version=\"1.1\" creator=\"test\""
                + " xmlns=\"http://www.topografix.com/GPX/1/1\"><trk><name>Col"
                + " test</name><trkseg>");
    for (double d = 0; d <= UP_M + DOWN_M; d += 100) {
      double lat = d <= UP_M ? LAT0 + d / M_PER_DEG : LAT0 + (UP_M + (UP_M - d)) / M_PER_DEG;
      // Out and back on the same road would be one stretch: the descent goes down a parallel one
      double lon = d <= UP_M ? LON : LON + 0.002;
      gpx.append(
          String.format(
              Locale.ROOT,
              "<trkpt lat=\"%.7f\" lon=\"%.7f\"><ele>%.1f</ele></trkpt>",
              lat,
              lon,
              ele(d)));
    }
    gpx.append("</trkseg></trk></gpx>");
    gpxFile = Files.createTempFile("climb-names-", ".gpx");
    Files.writeString(gpxFile, gpx.toString());
  }

  @AfterEach
  void cleanup() throws IOException {
    gpxProcessingService.deleteRouteFiles(route);
    Files.deleteIfExists(gpxFile);
  }

  private void serveThePass() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    FakeRouteDetailsClient.terrain = RouteClimbNamesTest::ele;
    FakeRouteDetailsClient.namedFeaturesOf =
        request ->
            List.of(
                new NamedFeature(
                    "pass",
                    "Col du Test",
                    null,
                    ele(UP_M),
                    ele(UP_M),
                    "mapterhorn",
                    "node",
                    4242L,
                    null,
                    topLat(),
                    LON + 0.0003,
                    UP_M,
                    20,
                    true,
                    true));
  }

  private GpxTrack importRoute() {
    GpxDocument gpx = gpxProcessingService.parseGpx(gpxFile);
    gpxProcessingService.createTracks(route, gpx);
    return route.getTracks().getFirst();
  }

  private static ClimbDto onlyClimb(TrackDto dto) {
    assertEquals(1, dto.climbs().size(), "one climb: " + dto.climbs());
    return dto.climbs().getFirst();
  }

  @Test
  void importedRoute_climbNamedAfterTheOsmPass() {
    serveThePass();

    GpxTrack track = importRoute();

    NamedFeaturesDocument stored = track.getNamedFeatures();
    assertNotNull(stored, "the candidates are stored with the track");
    assertEquals(NamedFeaturesDocument.STATUS_OK, stored.status());
    assertEquals(1, stored.features().size());
    ClimbDto climb = onlyClimb(TrackDto.from(track, List.of()));
    assertEquals("Col du Test", climb.name());
    assertEquals(ClimbNameSource.OSM, climb.nameSource());
  }

  @Test
  void summitWaypointAddedAfterImport_wins() {
    serveThePass();
    GpxTrack track = importRoute();
    assertEquals("Col du Test", onlyClimb(TrackDto.from(track, List.of())).name());

    // The author puts a point at the top afterwards: nothing is recomputed, the read decides
    NamedPoint summit = new NamedPoint("Mon sommet", topLat(), LON + 0.0005, WaypointType.SUMMIT);
    ClimbDto climb = onlyClimb(TrackDto.from(track, List.of(summit)));

    assertEquals("Mon sommet", climb.name());
    assertEquals(ClimbNameSource.WAYPOINT, climb.nameSource());
  }

  @Test
  void serviceWithoutNamedFeatures_importSucceeds_climbUnnamed() {
    // Api 1.7: the option is never sent, and the profile is the usual one
    FakeRouteDetailsClient.terrain = RouteClimbNamesTest::ele;

    GpxTrack track = importRoute();

    assertNull(track.getNamedFeatures());
    ClimbDto climb = onlyClimb(TrackDto.from(track, List.of()));
    assertNull(climb.name());
    assertNull(climb.nameSource());
    assertFalse(FakeRouteDetailsClient.REQUESTS.isEmpty());
    assertTrue(
        FakeRouteDetailsClient.REQUESTS.stream().noneMatch(r -> r.options().wantsNamedFeatures()));
  }

  @Test
  void failingCall_importSucceeds_climbUnnamed() {
    serveThePass();
    FakeRouteDetailsClient.failFast = true;
    FakeRouteDetailsClient.failFull = true;

    GpxTrack track = importRoute();

    assertNull(track.getNamedFeatures());
    assertFalse(track.getTrackPoints().isEmpty(), "the import went through");
    ClimbDto climb = onlyClimb(TrackDto.from(track, List.of()));
    assertNull(climb.name());
    assertNull(climb.nameSource());
  }
}
