package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.Route;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.repository.route.GpxTrackRepository.TrackRevision;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@link RouteSampleLookup#samples}: the HD recompute rewrites a route's tracks in place, same ids
 * ({@code GpxProcessingService#applyRecompute}); the cache key carries each track's version, so the
 * samples read after it are the HD ones, not the fast profile's kept under the same ids
 * (docs/LEDGER_*.md API-241).
 */
@QuarkusTest
class RouteSampleLookupRevisionTest extends AbstractResourceTest {

  @Inject RouteSampleLookup lookup;
  @Inject GpxTrackRepository trackRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private static List<TrackPoint> north(double ele) {
    return WeatherTestFixtures.northbound(
        WeatherTestFixtures.LYON_LAT, WeatherTestFixtures.LYON_LON, 40, ele);
  }

  private List<TrackRevision> revisions(Route route) {
    return QuarkusTransaction.requiringNew()
        .call(() -> trackRepository.findRevisionsByRouteIds(List.of(route.getId())))
        .get(route.getId());
  }

  /**
   * Each read in a session of its own, as each request has: the test's request-scoped session would
   * otherwise hand back the track it loaded first, whatever the database now holds.
   */
  private RouteSamples samplesOf(List<TrackRevision> tracks) {
    return QuarkusTransaction.requiringNew().call(() -> lookup.samples(tracks));
  }

  /** What the HD write does to a track: new points on the same row. */
  private void rewriteInPlace(Route route, List<TrackPoint> points) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          for (GpxTrack track : trackRepository.list("route.id", route.getId())) {
            track.setTrackPoints(points);
          }
        });
  }

  @Test
  void samples_afterAnInPlaceRewrite_areTheNewOnes() {
    Route route =
        dataService.createRouteWithTracks(
            team1, user1, "Nord", Visibility.PUBLIC, List.of(north(170)));
    List<TrackRevision> fast = revisions(route);
    assertEquals(170, samplesOf(fast).samples().getFirst().elevation(), 1e-6);

    rewriteInPlace(route, north(470));
    List<TrackRevision> hd = revisions(route);

    assertEquals(fast.getFirst().id(), hd.getFirst().id());
    assertNotEquals(fast.getFirst().version(), hd.getFirst().version());
    RouteSamples samples = samplesOf(hd);
    assertEquals(470, samples.samples().getFirst().elevation(), 1e-6);
    assertEquals(RouteSampleLookup.sample(List.of(north(470)), 15_000), samples);
  }

  @Test
  void samples_ofAnUnchangedRoute_costNoQueryTheSecondTime() {
    Route route =
        dataService.createRouteWithTracks(
            team1, user1, "Nord", Visibility.PUBLIC, List.of(north(170)));
    List<TrackRevision> tracks = revisions(route);
    lookup.samples(tracks);

    long statements = queryStats.measure("route samples [cached]", () -> lookup.samples(tracks));

    assertEquals(0, statements);
  }
}
