package fr.pedalons.service.thumbnail;

import fr.pedalons.infrastructure.staticmap.StaticMapClient;
import fr.pedalons.infrastructure.staticmap.StaticMapRenderRequest;
import io.github.glandais.engine.path.Path;
import io.quarkus.rest.client.reactive.QuarkusRestClientBuilder;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.ProcessingException;
import jakarta.ws.rs.WebApplicationException;
import java.io.File;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * The one way to draw a track on the map: every thumbnail (route, ride, trip, GPX preview) goes
 * through here, to the internal {@code static-map} service (docs/LEDGER_*.md API-238).
 *
 * <p>The service draws the full map or nothing: when one of its tiles, sprites or glyphs fails it
 * answers 502 and no image, and so does this class (an {@link IOException}, no file left). A
 * thumbnail is either a whole map or nothing, never a track over holes in the background.
 */
@ApplicationScoped
public class MapThumbnailRenderer {

  /** The basemap tone: picks the style and the track colours of the service. */
  public enum Tone {
    LIGHT("light"),
    DARK("dark");

    private final String wire;

    Tone(String wire) {
      this.wire = wire;
    }

    public String wire() {
      return wire;
    }
  }

  /**
   * The track colours, from {@code contracts/map-colors.yaml}: {@link #TRACK} is one route (and the
   * GPX preview), {@link #MULTI_TRACK} a ride or a trip, one colour per track.
   */
  public enum Palette {
    TRACK("track"),
    MULTI_TRACK("multiTrack");

    private final String wire;

    Palette(String wire) {
      this.wire = wire;
    }

    public String wire() {
      return wire;
    }
  }

  /**
   * The version of the thumbnails' drawing: the map style, the track colours. 1 was VersaTiles
   * colorful v7 (never stored: null), 2 cycling-road v1 through tileserver-gl, 3 static-map
   * (VersaTiles renderer, BRAND-12 palette, fractional zoom). Bump it with any change to what a
   * thumbnail looks like; the catch-up ({@code ThumbnailBackfill}) then redraws the fleet. The
   * partial index of its migration ({@code team_entities_thumbnail_behind}, V94, recreated by V101)
   * inlines it.
   */
  public static final int VERSION = 3;

  private static final int SIZE = 512;
  private static final double MARGIN = 0.1;
  private static final int CONNECT_TIMEOUT_MS = 3_000;
  private static final int READ_TIMEOUT_MS = 30_000;
  private static final int MAX_TRACKS = 1_000;
  private static final int MAX_POINTS = 100_000;
  private static final int MAX_ERROR_BODY = 500;
  private static final byte[] PNG_SIGNATURE = {
    (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
  };

  @ConfigProperty(name = "static-map.url")
  String url;

  private volatile @Nullable StaticMapClient client;

  /**
   * Renders {@code paths} over the {@code tone} map into a 512×512 PNG at {@code output}, coloured
   * by {@code palette}.
   *
   * @throws IOException when the map could not be drawn in full; {@code output} is then deleted.
   */
  public void render(File output, List<Path> paths, Tone tone, Palette palette) throws IOException {
    try {
      if (paths.isEmpty()) {
        throw new IOException("nothing to draw");
      }
      List<List<double[]>> tracks = toTracks(paths);
      var request =
          new StaticMapRenderRequest(tone.wire(), palette.wire(), SIZE, SIZE, 1, MARGIN, tracks);
      byte[] png = call(request);
      if (png == null || !hasPngSignature(png)) {
        throw new IOException("static-map answered 200 without a PNG");
      }
      Files.write(output.toPath(), png);
    } catch (IOException | RuntimeException e) {
      Files.deleteIfExists(output.toPath());
      throw e;
    }
  }

  /**
   * The paths as contract tracks, thinned so the request always stays inside the service's bounds
   * (at most {@value #MAX_TRACKS} tracks and {@value #MAX_POINTS} points: a longer request would be
   * refused with a 422 and the entity would never get a thumbnail). A 512 px thumbnail cannot show
   * more than that, and the service simplifies the track again anyway. Tracks are picked evenly
   * when there are too many; the points of a track are sampled at a uniform step that keeps its
   * first and last point.
   */
  static List<List<double[]>> toTracks(List<Path> paths) {
    int count = Math.min(paths.size(), MAX_TRACKS);
    List<Path> kept = new ArrayList<>(count);
    for (int i = 0; i < count; i++) {
      kept.add(paths.get((int) ((long) i * paths.size() / count)));
    }
    long total = 0;
    for (Path path : kept) {
      total += path.getSize();
    }
    double ratio = total > MAX_POINTS ? (double) MAX_POINTS / total : 1.0;
    List<List<double[]>> tracks = new ArrayList<>(count);
    for (Path path : kept) {
      int size = path.getSize();
      int n = ratio < 1.0 ? Math.min(size, Math.max(2, (int) (size * ratio))) : size;
      List<double[]> points = new ArrayList<>(n);
      for (int k = 0; k < n; k++) {
        int i = n == 1 ? 0 : (int) Math.round((double) k * (size - 1) / (n - 1));
        points.add(new double[] {round6(path.longitudeDeg(i)), round6(path.latitudeDeg(i))});
      }
      tracks.add(points);
    }
    return tracks;
  }

  private byte @Nullable [] call(StaticMapRenderRequest request) throws IOException {
    try {
      return client().render(request);
    } catch (WebApplicationException e) {
      throw new IOException(
          "static-map answered " + e.getResponse().getStatus() + ": " + errorBody(e), e);
    } catch (ProcessingException e) {
      throw new IOException("static-map unreachable: " + e.getMessage(), e);
    }
  }

  private static String errorBody(WebApplicationException e) {
    try {
      String body = e.getResponse().readEntity(String.class);
      if (body == null) {
        return "";
      }
      return body.length() > MAX_ERROR_BODY ? body.substring(0, MAX_ERROR_BODY) : body;
    } catch (RuntimeException unreadable) {
      return "(body unreadable)";
    }
  }

  private static boolean hasPngSignature(byte[] png) {
    if (png.length < PNG_SIGNATURE.length) {
      return false;
    }
    for (int i = 0; i < PNG_SIGNATURE.length; i++) {
      if (png[i] != PNG_SIGNATURE[i]) {
        return false;
      }
    }
    return true;
  }

  private static double round6(double v) {
    return Math.round(v * 1e6) / 1e6;
  }

  private StaticMapClient client() {
    StaticMapClient c = client;
    if (c == null) {
      synchronized (this) {
        c = client;
        if (c == null) {
          c =
              QuarkusRestClientBuilder.newBuilder()
                  .baseUri(URI.create(url))
                  .connectTimeout(CONNECT_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                  .readTimeout(READ_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                  .build(StaticMapClient.class);
          client = c;
        }
      }
    }
    return c;
  }
}
