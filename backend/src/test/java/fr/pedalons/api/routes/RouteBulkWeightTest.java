package fr.pedalons.api.routes;

import static io.restassured.RestAssured.given;
import static io.restassured.config.DecoderConfig.decoderConfig;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.util.QueryStats;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.RestAssured;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * What a full {@code GET …/routes/bulk} batch with geometry weighs — docs/LEDGER_*.md API-27.
 *
 * <p>Nothing decimates a track on read since 2.0.0: a batch hands back every stored point of every
 * route it names, and the stored track sits at roughly one point every 90 m. The weight of a batch
 * therefore grows with the routes' length times the number of slugs, and {@link
 * RouteService#MAX_BULK_GEOMETRIES} is the only bound on the second factor. This test seeds a full
 * batch of 100 km routes shaped like stored ones (one point every 90 m, coordinates with the seven
 * decimals of a GPX) and asserts the shape, not a magic number: a full batch weighs the cap times
 * one route, one point costs a bounded number of bytes (a serialization change that fattens every
 * point shows), and the SQL of a full batch is the SQL of one route (the per-page rule of the
 * lookups, also kept by {@code RouteQueryCountTest}).
 */
@QuarkusTest
class RouteBulkWeightTest extends AbstractResourceTest {

  /** The stored spacing after the import's Douglas-Peucker, in metres. */
  private static final double SPACING_M = 90.0;

  /** 100 km at one point every 90 m. */
  private static final int POINTS = (int) Math.round(100_000 / SPACING_M) + 1;

  /**
   * Upper bound of one serialized point, {@code [-1.553214,47.218371,112.5,12345.6],}: about 40
   * bytes once {@code TrackDto} rounds the coordinates to the microdegree and the elevation and
   * distance to the decimetre. 50 leaves room for a longer elevation or distance, not for a format
   * that would carry every digit of a double again.
   */
  private static final int MAX_BYTES_PER_POINT = 50;

  /** Headroom of a full batch over cap × one route: the envelope, the extent, rounding. */
  private static final double BATCH_HEADROOM = 1.1;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void fullBatchWithGeometry_weighsTheCapTimesOneRoute() {
    int cap = RouteService.MAX_BULK_GEOMETRIES;
    List<String> slugs = new ArrayList<>();
    for (int i = 0; i < cap; i++) {
      slugs.add(
          dataService
              .createRoute(
                  team1,
                  user1,
                  "Weight " + i,
                  Visibility.PUBLIC,
                  lineOf(i),
                  storedLikeTrack(POINTS, i))
              .getSlug());
    }

    Measure one = measure(slugs.subList(0, 1));
    Measure full = measure(slugs);

    double bytesPerPoint = (double) one.rawBytes / POINTS;
    assertTrue(
        bytesPerPoint <= MAX_BYTES_PER_POINT,
        "one point serializes to " + bytesPerPoint + " bytes, over " + MAX_BYTES_PER_POINT);
    long budget = Math.round(cap * one.rawBytes * BATCH_HEADROOM);
    assertTrue(
        full.rawBytes <= budget,
        "a batch of " + cap + " weighs " + full.rawBytes + " bytes, over " + budget);
    assertTrue(
        full.statements - one.statements < 2,
        "the bulk must read per batch, not per route: "
            + one.statements
            + " statements for 1 route, "
            + full.statements
            + " for "
            + cap);
  }

  private record Measure(long rawBytes, long statements) {}

  private Measure measure(List<String> slugs) {
    byte[][] body = new byte[1][];
    QueryStats.Counters counters =
        queryStats.measureAll(
            "GET routes/bulk [API-27 weight, " + slugs.size() + " routes]",
            () ->
                body[0] =
                    given()
                        // The raw size: without content decoders RestAssured neither asks for
                        // gzip nor inflates it, so the body is what the server serialized.
                        .config(
                            RestAssured.config().decoderConfig(decoderConfig().noContentDecoders()))
                        .queryParam("slug", slugs)
                        .queryParam("geometry", true)
                        .when()
                        .get("/api/teams/" + team1Slug + "/routes/bulk")
                        .then()
                        .statusCode(200)
                        .extract()
                        .asByteArray());
    int routes =
        given()
            .queryParam("slug", slugs)
            .queryParam("geometry", false)
            .when()
            .get("/api/teams/" + team1Slug + "/routes/bulk")
            .then()
            .statusCode(200)
            .extract()
            .path("routes.size()");
    assertEquals(slugs.size(), routes);
    return new Measure(body[0].length, counters.statements());
  }

  /**
   * A serpentine around Nantes, inside the test tiles' box: rows of 100 points eastward then
   * westward, one spacing apart, each route shifted north of the previous one. The elevation wavers
   * and carries every digit of a double, as stored.
   */
  private static List<GpxTrack.TrackPoint> storedLikeTrack(int points, int routeIndex) {
    double metresPerDegreeLat = 111_320.0;
    double baseLat = 47.10 + routeIndex * 0.01;
    double baseLon = -1.70;
    double metresPerDegreeLon = metresPerDegreeLat * Math.cos(Math.toRadians(baseLat));
    List<GpxTrack.TrackPoint> track = new ArrayList<>(points);
    for (int i = 0; i < points; i++) {
      int row = i / 100;
      int col = row % 2 == 0 ? i % 100 : 99 - i % 100;
      double lat = gpx(baseLat + row * SPACING_M / metresPerDegreeLat);
      double lon = gpx(baseLon + col * SPACING_M / metresPerDegreeLon);
      double ele = 40 + 30 * Math.sin(i / 37.0) + i % 7 / 3.0;
      track.add(new GpxTrack.TrackPoint(lat, lon, ele, i * SPACING_M + i % 3 / 7.0));
    }
    return track;
  }

  /** Seven decimals, as a GPX file writes them. */
  private static double gpx(double degrees) {
    return Math.round(degrees * 1e7) / 1e7;
  }

  /** The stored simplified line only feeds the bounds and the thumbnail; two points suffice here. */
  private static String lineOf(int routeIndex) {
    double lat = 47.10 + routeIndex * 0.01;
    return String.format(Locale.ROOT, "LINESTRING(-1.70 %f,-1.60 %f)", lat, lat + 0.01);
  }
}
