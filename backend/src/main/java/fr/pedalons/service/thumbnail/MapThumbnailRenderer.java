package fr.pedalons.service.thumbnail;

import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.infrastructure.image.ImageFormat;
import fr.pedalons.infrastructure.staticmap.StaticMapClient;
import fr.pedalons.infrastructure.staticmap.StaticMapRenderRequest;
import io.github.glandais.engine.path.Path;
import io.quarkus.rest.client.reactive.QuarkusRestClientBuilder;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.ProcessingException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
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
   * (VersaTiles renderer, BRAND-12 palette, fractional zoom), 4 a square with map around the tracks
   * for every box up to {@link #MAX_RATIO} and its {@link TrackExtent} (API-255). Bump it with any change to what a
   * thumbnail looks like; the catch-up ({@code ThumbnailBackfill}) then redraws the fleet. The
   * partial index of its migration ({@code team_entities_thumbnail_behind}, V94, recreated by V101 and V114)
   * inlines it.
   */
  public static final int VERSION = 4;

  /**
   * The widest box (width / height) a thumbnail fills while showing its tracks whole. The clients
   * hold their boxes to it ({@code MAX_MAP_RATIO} on the site, {@code kMaxMapRatio} in the app).
   */
  public static final double MAX_RATIO = 3.5;

  private static final double MARGIN = 0.1;

  /** Half of the width is free beside the tracks: a card keeps them clear of its day box. */
  private static final double WIDEN = 2;

  private static final int CONNECT_TIMEOUT_MS = 3_000;
  private static final int READ_TIMEOUT_MS = 30_000;
  private static final int MAX_TRACKS = 1_000;
  private static final int MAX_POINTS = 100_000;
  private static final int MAX_ERROR_BODY = 500;

  @ConfigProperty(name = "static-map.url")
  String url;

  /**
   * The tracks' longer side, in map pixels, and the pixels of the picture per map pixel: 512 and
   * 1.5, so 768 px, a card on a 2x screen (imgproxy serves the smaller sizes). Less in the tests
   * only, whose time a full-size render dominates (docs/LEDGER_*.md API-266).
   */
  @ConfigProperty(name = "static-map.size", defaultValue = "512")
  int size;

  @ConfigProperty(name = "static-map.scale", defaultValue = "1.5")
  double scale;

  private volatile @Nullable StaticMapClient client;

  /**
   * Renders {@code paths} over the {@code tone} map into a square WebP at {@code output},
   * coloured by {@code palette}.
   *
   * @return where the tracks are in the picture
   * @throws IOException when the map could not be drawn in full; {@code output} is then deleted.
   */
  public TrackExtent render(File output, List<Path> paths, Tone tone, Palette palette)
      throws IOException {
    try {
      if (paths.isEmpty()) {
        throw new IOException("nothing to draw");
      }
      List<List<double[]>> tracks = toTracks(paths);
      var request =
          new StaticMapRenderRequest(
              tone.wire(),
              palette.wire(),
              size,
              size,
              scale,
              MARGIN,
              MAX_RATIO,
              WIDEN,
              "webp",
              tracks);
      try (Response response = call(request)) {
        byte[] image = response.readEntity(byte[].class);
        if (image == null || ImageFormat.sniff(image) != ImageFormat.WEBP) {
          throw new IOException("static-map answered 200 without a WebP");
        }
        TrackExtent extent =
            new TrackExtent(
                fraction(response, "X-Extent-Width"), fraction(response, "X-Extent-Height"));
        Files.write(output.toPath(), image);
        return extent;
      }
    } catch (IOException | RuntimeException e) {
      Files.deleteIfExists(output.toPath());
      throw e;
    }
  }

  /**
   * The paths as contract tracks, thinned so the request always stays inside the service's bounds
   * (at most {@value #MAX_TRACKS} tracks and {@value #MAX_POINTS} points: a longer request would be
   * refused with a 422 and the entity would never get a thumbnail). A thumbnail cannot show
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

  private Response call(StaticMapRenderRequest request) throws IOException {
    try {
      Response response = client().render(request);
      if (response.getStatus() != 200) {
        try (response) {
          throw refused(response, null);
        }
      }
      return response;
    } catch (WebApplicationException e) {
      throw refused(e.getResponse(), e);
    } catch (ProcessingException e) {
      throw new IOException("static-map unreachable: " + e.getMessage(), e);
    }
  }

  private static IOException refused(Response response, @Nullable Exception cause) {
    return new IOException(
        "static-map answered " + response.getStatus() + ": " + errorBody(response), cause);
  }

  /** A fraction of the picture's side. An older service sends none: a failure, retried later. */
  private static double fraction(Response response, String header) throws IOException {
    String value = response.getHeaderString(header);
    double fraction;
    try {
      fraction = value == null ? Double.NaN : Double.parseDouble(value);
    } catch (NumberFormatException e) {
      fraction = Double.NaN;
    }
    if (!(fraction > 0 && fraction <= 1)) {
      throw new IOException("static-map answered 200 with " + header + " " + value);
    }
    return fraction;
  }

  private static String errorBody(Response response) {
    try {
      String body = response.readEntity(String.class);
      if (body == null) {
        return "";
      }
      return body.length() > MAX_ERROR_BODY ? body.substring(0, MAX_ERROR_BODY) : body;
    } catch (RuntimeException unreadable) {
      return "(body unreadable)";
    }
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
