package fr.pedalons.service.router;

import fr.pedalons.common.GeoDistance;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.common.exception.ServiceUnavailableException;
import fr.pedalons.common.exception.ValidationException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorValidationDetails;
import fr.pedalons.dto.error.FieldError;
import fr.pedalons.dto.router.request.RouteMatchRequest;
import fr.pedalons.dto.router.response.GpxImportTrack;
import fr.pedalons.dto.router.response.RouteMatchFlag;
import fr.pedalons.dto.router.response.RouteMatchFlagKind;
import fr.pedalons.dto.router.response.RouteMatchResponse;
import fr.pedalons.dto.router.response.RouteMatchTrack;
import fr.pedalons.enums.ElevationQuality;
import fr.pedalons.infrastructure.routedetails.RouteDetailsCapabilities;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorException;
import fr.pedalons.infrastructure.routedetails.RouterEngineGateway;
import fr.pedalons.infrastructure.routedetails.RouterEngineV1;
import fr.pedalons.infrastructure.valhalla.Polyline6Decoder;
import fr.pedalons.service.route.GpxLimits;
import fr.pedalons.service.route.GpxPipeline;
import fr.pedalons.service.route.planner.PolylineCodec;
import fr.pedalons.service.security.annotation.Logged;
import io.github.glandais.elevation.CoordinatesElevation;
import io.github.glandais.elevation.LatLonElevation;
import io.github.glandais.engine.path.Path;
import io.github.glandais.engine.path.PathJvm;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Fits lines on the road graph of the engine of osm-route-details ({@code POST /v1/router/match},
 * api 1.19; ledger {@code API-317}, plan docs/plans/archive/2026-12-21-inverser-recalage.md): reversing a
 * route makes it ride against one-way streets, and the engine gives back a line that can be ridden
 * in the wanted direction, with flags on what it could not make legal.
 *
 * <p>No fallback on Stadia Maps, ever: it cannot fit a line, and a fit that silently turned into
 * something else would not be one. All or nothing: one line that fails fails the request. One point
 * of the daily counter per request, whatever the number of lines.
 *
 * <p>Not transactional: no connection is held while the engine or the elevation source is waited
 * for (docs/LEDGER_*.md API-150, see {@link GpxImportService}). Only a fixed word about the outcome
 * is counted or logged: never a coordinate, never a line.
 */
@ApplicationScoped
public class RouteMatchService {

  private static final Logger LOG = Logger.getLogger(RouteMatchService.class);

  /** The engine's own bounds as of api 1.19, used when its capabilities do not say. */
  static final int DEFAULT_POINTS_MAX = 10_000;

  static final double DEFAULT_LENGTH_M_MAX = 400_000.0;

  /** Most flags kept for one line: what the engine sends beyond is of no use on a map. */
  static final int MAX_FLAGS_PER_LINE = 500;

  @ConfigProperty(name = "pedalons.router-engine.match-timeout", defaultValue = "PT10S")
  Duration callTimeout;

  @ConfigProperty(name = "pedalons.router-engine.match-budget", defaultValue = "PT25S")
  Duration budget;

  @Inject PlannerAccess plannerAccess;

  @Inject RouterEngineGateway routerEngine;

  @Inject GpxPipeline pipeline;

  @Inject MeterRegistry registry;

  /** A line the engine fitted, before the elevations: the raw geometry and its flags. */
  private record Fitted(List<double[]> coords, Path path, List<FlagDraft> flags) {}

  private record FlagDraft(
      RouteMatchFlagKind kind, int from, int to, double lengthM, Double addedM) {}

  @Logged
  public RouteMatchResponse match(RouteMatchRequest request) {
    // The rights, the planner flag, the quota and the daily cap come first, once for the whole
    // request: one point of the counter pays for the gesture, whatever its number of lines.
    plannerAccess.checkRouting(request.teamSlug());
    try {
      RouteMatchResponse response = fit(request);
      count("ok");
      return response;
    } catch (RouteMatchOutcome e) {
      count(e.outcome);
      throw e.cause;
    } catch (PedalonsException e) {
      count("error");
      throw e;
    }
  }

  /** A failure with the fixed word that counts it; thrown inside, unwrapped by {@link #match}. */
  private static final class RouteMatchOutcome extends RuntimeException {
    final String outcome;
    final PedalonsException cause;

    RouteMatchOutcome(String outcome, PedalonsException cause) {
      super(outcome, null, false, false);
      this.outcome = outcome;
      this.cause = cause;
    }
  }

  private RouteMatchResponse fit(RouteMatchRequest request) {
    String rideType = RouterService.ENGINE_RIDE_TYPES.get(request.profile());
    if (rideType == null) {
      throw new RouteMatchOutcome("bad_profile", invalid("profile", "not a bicycle profile"));
    }
    if (!routerEngine.matchOffered()) {
      throw unavailable("disabled");
    }

    RouteDetailsCapabilities.MatchSection limits = routerEngine.matchSection().orElse(null);
    int pointsMax = DEFAULT_POINTS_MAX;
    double lengthMax = DEFAULT_LENGTH_M_MAX;
    if (limits != null) {
      if (limits.pointsMax() != null && limits.pointsMax() > 0) {
        pointsMax = (int) Math.min(limits.pointsMax(), Integer.MAX_VALUE);
      }
      if (limits.lengthMMax() != null && limits.lengthMMax() > 0) {
        lengthMax = limits.lengthMMax();
      }
    }
    pointsMax = Math.min(pointsMax, GpxLimits.MAX_PLANNER_POINTS);
    lengthMax = Math.min(lengthMax, GpxLimits.MAX_TRACK_DISTANCE_METERS);

    // Every line is read and bound before the first call to the engine: a bad one costs nothing.
    List<String> lines = request.lines();
    int total = 0;
    for (int i = 0; i < lines.size(); i++) {
      total += checkLine(lines.get(i), i, pointsMax, lengthMax);
      if (total > GpxLimits.MAX_PLANNER_POINTS) {
        throw new RouteMatchOutcome(
            "too_long", new BusinessException(ErrorCode.ROUTING_SEGMENT_TOO_LONG));
      }
    }

    // One call per line, in order, all within one budget: waiting stops where it runs out.
    long deadline = System.nanoTime() + budget.toNanos();
    List<Fitted> fitted = new ArrayList<>(lines.size());
    int points = 0;
    for (String line : lines) {
      long left = deadline - System.nanoTime();
      if (left <= 0) {
        throw unavailable("budget");
      }
      Fitted one =
          callEngine(line, rideType, Duration.ofNanos(Math.min(left, callTimeout.toNanos())));
      points += one.coords().size();
      if (points > GpxLimits.MAX_PLANNER_POINTS) {
        throw new RouteMatchOutcome(
            "too_long", new BusinessException(ErrorCode.ROUTING_SEGMENT_TOO_LONG));
      }
      fitted.add(one);
    }

    List<RouteMatchTrack> tracks = new ArrayList<>(fitted.size());
    boolean fallback = false;
    for (Fitted one : fitted) {
      // The same budget covers the elevations: checked between two lines, not inside one.
      if (deadline - System.nanoTime() <= 0) {
        throw unavailable("budget");
      }
      Path raw = one.path();
      String shape = PlannerTracks.shapeOf(raw);
      GpxPipeline.ProcessedWithClimb result =
          pipeline.processWithClimb(raw, "match", ElevationQuality.FAST);
      fallback |= result.processed().fallbackAfterErrorKm() > 0.0;
      GpxImportTrack track =
          PlannerTracks.toTrack(result.processed().path(), result.climb(), shape);
      tracks.add(new RouteMatchTrack(track, flagsOf(one)));
    }
    return new RouteMatchResponse(tracks, fallback);
  }

  /** Decodes a line under the bounds; returns its number of points. */
  private int checkLine(String encoded, int index, int pointsMax, double lengthMax) {
    double[][] pts;
    try {
      pts = PolylineCodec.decode2Within(encoded, pointsMax);
    } catch (BusinessException e) {
      throw new RouteMatchOutcome("bad_line", invalid("lines[" + index + "]", "unreadable"));
    }
    if (pts == null) {
      throw new RouteMatchOutcome(
          "too_long", new BusinessException(ErrorCode.ROUTING_SEGMENT_TOO_LONG));
    }
    boolean distinct = false;
    double length = 0.0;
    for (int i = 1; i < pts.length; i++) {
      if (pts[i][0] != pts[0][0] || pts[i][1] != pts[0][1]) {
        distinct = true;
      }
      length += GeoDistance.haversineMeters(pts[i - 1][1], pts[i - 1][0], pts[i][1], pts[i][0]);
      if (!(length <= lengthMax)) {
        throw new RouteMatchOutcome(
            "too_long", new BusinessException(ErrorCode.ROUTING_SEGMENT_TOO_LONG));
      }
    }
    if (!distinct) {
      throw new RouteMatchOutcome(
          "bad_line", invalid("lines[" + index + "]", "needs at least two distinct points"));
    }
    return pts.length;
  }

  private Fitted callEngine(String line, String rideType, Duration timeout) {
    RouterEngineV1.MatchResponse answer;
    try {
      answer = routerEngine.match(line, rideType, timeout);
    } catch (RouteGeneratorException e) {
      String cause = RouterService.causeOf(e);
      if ("out_of_coverage".equals(cause) || "no_route".equals(cause) || "too_far".equals(cause)) {
        LOG.debugv("Router match: no route ({0})", cause);
        throw new RouteMatchOutcome("no_route", new BusinessException(ErrorCode.ROUTING_NO_ROUTE));
      }
      throw unavailable(cause);
    }
    List<double[]> coords;
    try {
      coords = Polyline6Decoder.decode(answer.polyline());
    } catch (RuntimeException e) {
      throw unavailable("bad_response");
    }
    if (coords.size() < 2) {
      throw unavailable("empty");
    }
    // A corrupt answer may decode outside WGS84, or be absurdly long: the engine's fault, a 503.
    Path path;
    try {
      path = toPath(coords);
      GpxLimits.checkTracks(List.of(path));
    } catch (RuntimeException e) {
      throw unavailable("bad_response");
    }
    return new Fitted(coords, path, flagDrafts(answer.flags(), coords.size()));
  }

  /** The flags the engine sent, bounded to its polyline; one of a kind unknown here is dropped. */
  private static List<FlagDraft> flagDrafts(
      @Nullable List<RouterEngineV1.MatchFlag> flags, int size) {
    List<FlagDraft> drafts = new ArrayList<>();
    if (flags == null) {
      return drafts;
    }
    for (RouterEngineV1.MatchFlag f : flags) {
      if (drafts.size() >= MAX_FLAGS_PER_LINE) {
        break;
      }
      RouteMatchFlagKind kind = f == null ? null : RouteMatchFlagKind.fromWire(f.kind());
      if (kind == null || f.from() == null || f.to() == null) {
        continue;
      }
      int from = Math.max(0, f.from());
      int to = Math.min(size - 1, f.to());
      if (from >= to) {
        continue;
      }
      double length =
          f.lengthM() == null || !Double.isFinite(f.lengthM()) ? 0.0 : Math.max(0.0, f.lengthM());
      Double added =
          f.addedM() == null || !Double.isFinite(f.addedM()) ? null : Math.max(0.0, f.addedM());
      drafts.add(new FlagDraft(kind, from, to, length, added));
    }
    return drafts;
  }

  private static List<RouteMatchFlag> flagsOf(Fitted fitted) {
    List<RouteMatchFlag> flags = new ArrayList<>(fitted.flags().size());
    for (FlagDraft d : fitted.flags()) {
      double[][] stretch = fitted.coords().subList(d.from(), d.to() + 1).toArray(double[][]::new);
      flags.add(
          new RouteMatchFlag(d.kind(), PolylineCodec.encode2(stretch), d.lengthM(), d.addedM()));
    }
    return flags;
  }

  private static Path toPath(List<double[]> coords) {
    List<CoordinatesElevation> list = new ArrayList<>(coords.size());
    for (double[] c : coords) {
      list.add(new LatLonElevation(c[1], c[0], 0.0));
    }
    return PathJvm.fromCoordinates(list);
  }

  private RouteMatchOutcome unavailable(String cause) {
    LOG.debugv("Router match unavailable: {0}", cause);
    return new RouteMatchOutcome(
        "unavailable_" + cause, new ServiceUnavailableException(ErrorCode.ROUTING_UNAVAILABLE));
  }

  private static PedalonsException invalid(String field, String message) {
    return new ValidationException(
        ErrorCode.VALIDATION,
        new ErrorValidationDetails(List.of(new FieldError(field, message))),
        null);
  }

  private void count(String outcome) {
    registry.counter("pedalons.router_match", "outcome", outcome).increment();
  }
}
