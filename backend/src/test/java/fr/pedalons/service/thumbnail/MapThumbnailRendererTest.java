package fr.pedalons.service.thumbnail;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.infrastructure.image.ImageFormat;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@link MapThumbnailRenderer} against the real static-map service (the container of {@code
 * TestContainers}) and against a stub server for the answers the real one only gives when
 * the network fails.
 */
@QuarkusTest
class MapThumbnailRendererTest extends AbstractBaseTest {

  @Inject MapThumbnailRenderer renderer;

  /** Not {@code renderer.size}: a field read through the client proxy is never the bean's. */
  @ConfigProperty(name = "static-map.size")
  int size;

  @TempDir Path tmp;

  private HttpServer stub;

  @AfterEach
  void stopStub() {
    if (stub != null) {
      stub.stop(0);
    }
  }

  private static List<io.github.glandais.engine.path.Path> paths() {
    return ThumbnailService.buildPaths(
        List.of(
            new ThumbnailService.ThumbnailTrack(
                "track",
                List.of(
                    new GpxTrack.TrackPoint(47.2, -1.55, 500.0, 0.0),
                    new GpxTrack.TrackPoint(47.3, -1.45, 510.0, 10000.0)))));
  }

  /**
   * The track goes 0.1° north and 0.1° east: taller than wide in mercator. Its extent is then the
   * full side of a picture widened to that side × 3.5. The colours are tested in static-map.
   */
  private void assertDraws(MapThumbnailRenderer.Tone tone) throws IOException {
    File output = tmp.resolve("thumbnail.webp").toFile();

    TrackExtent extent = renderer.render(output, paths(), tone, MapThumbnailRenderer.Palette.TRACK);

    assertEquals(ImageFormat.WEBP, ImageFormat.sniff(output.toPath()));
    assertEquals(1 / MapThumbnailRenderer.MAX_RATIO, extent.height(), 1e-3);
    assertTrue(extent.width() > 0.19 && extent.width() < extent.height(), extent.toString());
    // What a save answers before the drawing is what the service then measures (OPS-78)
    TrackExtent computed =
        SquareFrame.extent(
            MapThumbnailRenderer.toTracks(paths()),
            size,
            MapThumbnailRenderer.MARGIN,
            MapThumbnailRenderer.MAX_RATIO,
            MapThumbnailRenderer.WIDEN);
    assertNotNull(computed);
    assertEquals(extent.width(), computed.width(), 1e-3);
    assertEquals(extent.height(), computed.height(), 1e-3);
  }

  @Test
  void render_light_drawsAWebpAndReturnsTheExtentOfTheTrack() throws IOException {
    assertDraws(MapThumbnailRenderer.Tone.LIGHT);
  }

  @Test
  void render_dark_drawsAWebpAndReturnsTheExtentOfTheTrack() throws IOException {
    assertDraws(MapThumbnailRenderer.Tone.DARK);
  }

  /** A service that predates the extent: no thumbnail, rather than one nobody can frame. */
  @Test
  void render_answerWithoutExtent_failsAndLeavesNoImage() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    stub(200, "image/webp", "RIFF0000WEBPVP8 ");

    IOException e = assertFails(output);

    assertTrue(e.getMessage().contains("X-Extent-Width"), e.getMessage());
    assertFalse(output.exists());
  }

  /** The service refuses the request (422): the render must fail and leave nothing behind. */
  @Test
  void render_invalidTrack_failsAndLeavesNoImage() throws IOException {
    File output = tmp.resolve("thumbnail.webp").toFile();
    Files.writeString(output.toPath(), "stale");
    stub(
        422,
        "application/json",
        "{\"error\":\"invalid-request\",\"message\":\"tracks[0][1]: lat out of range\"}");
    var r = stubbed();

    IOException e =
        assertThrows(
            IOException.class,
            () ->
                r.render(
                    output,
                    paths(),
                    MapThumbnailRenderer.Tone.LIGHT,
                    MapThumbnailRenderer.Palette.TRACK));

    assertTrue(e.getMessage().contains("422"), e.getMessage());
    assertFalse(output.exists());
  }

  @Test
  void render_incompleteRender_failsWithTheFailedUrlAndLeavesNoImage() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    stub(
        502,
        "application/json",
        "{\"error\":\"incomplete-render\",\"failures\":[{\"url\":\"https://tiles.example/1.pbf\",\"reason\":\"status"
            + " 503\"}]}");

    IOException e = assertFails(output);

    assertTrue(e.getMessage().contains("502"), e.getMessage());
    assertTrue(e.getMessage().contains("https://tiles.example/1.pbf"), e.getMessage());
    assertFalse(output.exists());
  }

  @Test
  void render_busyService_failsAndLeavesNoImage() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    stub(503, "application/json", "{\"error\":\"busy\"}");

    IOException e = assertFails(output);

    assertTrue(e.getMessage().contains("503"), e.getMessage());
    assertFalse(output.exists());
  }

  /** A 200 that is not a WebP must not become a thumbnail. */
  @Test
  void render_answerThatIsNotAWebp_failsAndLeavesNoImage() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    stub(200, "image/webp", "definitely not a webp");

    assertFails(output);

    assertFalse(output.exists());
  }

  @Test
  void render_unreachableService_failsAndLeavesNoImage() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    stub(200, "image/webp", "");
    var r = stubbed();
    stub.stop(0);
    stub = null;

    assertThrows(
        IOException.class,
        () ->
            r.render(
                output,
                paths(),
                MapThumbnailRenderer.Tone.LIGHT,
                MapThumbnailRenderer.Palette.TRACK));

    assertFalse(output.exists());
  }

  @Test
  void render_sendsTheContractBody() throws IOException {
    File output = tmp.resolve("thumbnail.webp").toFile();
    AtomicReference<String> received = new AtomicReference<>();
    stub =
        newStub((exchange, body) -> {
          received.set(body);
          reply(exchange, 500, "application/json", "{\"error\":\"internal\"}");
        });

    assertFails(output);

    JsonNode json = new ObjectMapper().readTree(received.get());
    assertEquals("light", json.get("tone").asString());
    assertEquals("track", json.get("palette").asString());
    assertEquals(512, json.get("width").asInt());
    assertEquals(512, json.get("height").asInt());
    assertEquals(1.5, json.get("scale").asDouble());
    assertEquals(0.1, json.get("margin").asDouble());
    assertEquals(3.5, json.get("maxRatio").asDouble());
    assertEquals(2.0, json.get("widen").asDouble());
    assertEquals("webp", json.get("format").asString());
    JsonNode tracks = json.get("tracks");
    assertEquals(1, tracks.size());
    assertEquals(2, tracks.get(0).size());
    // [lon, lat]
    assertEquals(-1.55, tracks.get(0).get(0).get(0).asDouble(), 1e-6);
    assertEquals(47.2, tracks.get(0).get(0).get(1).asDouble(), 1e-6);
    assertEquals(-1.45, tracks.get(0).get(1).get(0).asDouble(), 1e-6);
    assertEquals(47.3, tracks.get(0).get(1).get(1).asDouble(), 1e-6);
  }

  /** A huge input must reach the service inside its bounds (1000 tracks, 500 000 points). */
  @Test
  void render_veryManyPoints_arrivesUnderTheContractBounds() throws IOException {
    File output = tmp.resolve("thumbnail.webp").toFile();
    AtomicReference<String> received = new AtomicReference<>();
    stub =
        newStub((exchange, body) -> {
          received.set(body);
          reply(exchange, 500, "application/json", "{\"error\":\"internal\"}");
        });
    var big = new java.util.ArrayList<ThumbnailService.ThumbnailTrack>();
    for (int t = 0; t < 1200; t++) {
      var points = new java.util.ArrayList<GpxTrack.TrackPoint>();
      for (int i = 0; i < 600; i++) {
        points.add(new GpxTrack.TrackPoint(47.2 + i * 1e-4, -1.55 + t * 1e-3, 500.0, i * 10.0));
      }
      big.add(new ThumbnailService.ThumbnailTrack("track", points));
    }

    var r = stubbed();
    assertThrows(
        IOException.class,
        () ->
            r.render(
                output,
                ThumbnailService.buildPaths(big),
                MapThumbnailRenderer.Tone.LIGHT,
                MapThumbnailRenderer.Palette.MULTI_TRACK));

    JsonNode tracks = new ObjectMapper().readTree(received.get()).get("tracks");
    int points = 0;
    for (JsonNode track : tracks) {
      points += track.size();
      assertTrue(track.size() >= 2);
    }
    assertTrue(tracks.size() <= 1000, "tracks: " + tracks.size());
    assertTrue(points <= 100_000, "points: " + points);
  }

  @Test
  void render_withNothingToDraw_failsWithoutCallingTheService() {
    File output = tmp.resolve("thumbnail.webp").toFile();
    var r = new MapThumbnailRenderer();
    r.url = "http://127.0.0.1:1";

    IOException e =
        assertThrows(
            IOException.class,
            () ->
                r.render(
                    output,
                    List.of(),
                    MapThumbnailRenderer.Tone.LIGHT,
                    MapThumbnailRenderer.Palette.TRACK));

    assertEquals("nothing to draw", e.getMessage());
  }

  // --- stub server -------------------------------------------------------------------------

  private interface Handler {
    void handle(com.sun.net.httpserver.HttpExchange exchange, String body) throws IOException;
  }

  private static HttpServer newStub(Handler handler) {
    try {
      HttpServer server =
          HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      server.createContext(
          "/",
          exchange -> {
            String body =
                new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            handler.handle(exchange, body);
          });
      server.start();
      return server;
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  private static void reply(
      com.sun.net.httpserver.HttpExchange exchange, int status, String type, String body)
      throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().add("Content-Type", type);
    exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
    try (OutputStream out = exchange.getResponseBody()) {
      out.write(bytes);
    }
  }

  private void stub(int status, String type, String body) {
    if (stub != null) {
      stub.stop(0);
    }
    stub = newStub((exchange, ignored) -> reply(exchange, status, type, body));
  }

  private MapThumbnailRenderer stubbed() {
    var r = new MapThumbnailRenderer();
    r.url = "http://127.0.0.1:" + stub.getAddress().getPort();
    // Production's: the injected renderer of the tests draws smaller (API-266)
    r.size = 512;
    r.scale = 1.5;
    return r;
  }

  private IOException assertFails(File output) {
    var r = stubbed();
    return assertThrows(
        IOException.class,
        () ->
            r.render(
                output,
                paths(),
                MapThumbnailRenderer.Tone.LIGHT,
                MapThumbnailRenderer.Palette.TRACK));
  }
}
