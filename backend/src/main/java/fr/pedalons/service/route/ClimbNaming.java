package fr.pedalons.service.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.enums.ClimbNameSource;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Names a climb after what stands at its top: the waypoint the route's author put there (docs/
 * LEDGER_*.md API-10), else the pass, the saddle or the peak OpenStreetMap places there
 * (docs/LEDGER_*.md API-281).
 *
 * <p>A GPX built for a ride usually marks its passes — « Col de la Croix de Fer », « Côte de
 * Domancy » — as waypoints. A waypoint lying within {@link #MAX_SUMMIT_DISTANCE_METERS} of the
 * point where a detected climb ends <em>is</em> that climb's name: the author wrote it there, and
 * <b>it always wins</b>, even when it is added after the import: the choice is made on every read,
 * from the waypoints and from the stored candidates ({@link NamedFeaturesDocument}).
 *
 * <p>Without a waypoint, in this order: a pass ({@code mountain_pass}) on a way of the route or
 * within {@link #PASS_MAX_DISTANCE_M} of the summit, a saddle within {@link
 * #SADDLE_MAX_DISTANCE_M}, a peak within {@link #PEAK_MAX_DISTANCE_M}. An object whose elevation is
 * more than {@link #MAX_ELEVATION_GAP_M} off the top of the climb is not the climb's (a pass
 * half-way up, a peak across the valley); the elevation compared is the DEM's ({@code ele_dem},
 * the source of the track's own elevations) before OSM's {@code ele}. No match means no name, and
 * clients keep « Montée N »: a wrong name is worse than none. The thresholds are a first guess to
 * tune on real routes; they can change without a single call to the engine, the candidates being
 * stored.
 *
 * <p>The decision of API-10 stands: no reverse geocoding to any nearby place. A village, a hamlet or
 * a ski resort never names a climb here ({@code API-282} may add them).
 *
 * <p><b>Names as OSM gives them, a peak with an article.</b> A pass or a saddle is named as OSM
 * names it (« Col du Galibier »). A peak is too when its name already starts with a relief term
 * (« Mont Ventoux », « Pic du Midi », « Puy de Dôme », « Grand Colombier »: see {@link
 * #RELIEF_START}), which reads as the name of a climb. A bare peak name (« Chamechaude », « Le
 * Moucherotte ») would name the summit, not the road, and a road often stops short of it: it is
 * written « Montée du Moucherotte » when it carries its article (le, la, les, l': du, de la, des,
 * de l'), and a name with neither a relief term nor an article is not used (an article is never
 * guessed: « de X » would sometimes be wrong). The string is French and the same for an English
 * client; the « Montée N » / « Climb N » fallback alone is translated client side.
 * {@code name:fr} is preferred when OSM has it (« Col de la Furka » rather than « Furkapass »).
 *
 * <p>Pure computation on what the caller already loaded (the track points, the route's waypoints
 * and the stored candidates): no query. The candidates are matched to the climb by <b>position</b>
 * (the track point at {@code endDist}), never by the distance the engine measured along its own
 * axis, which is not the climbs' (the track is simplified afterwards).
 */
public final class ClimbNaming {

  /**
   * How far from the summit a waypoint may lie and still name the climb. Track points are about
   * 90 m apart after the import simplification, and a waypoint is often dropped beside the road
   * (on the pass sign, the café): a few hundred metres, not a kilometre that would reach the next
   * hairpin's hamlet.
   */
  public static final double MAX_SUMMIT_DISTANCE_METERS = 300;

  /** A pass this close to the top of the climb names it, wherever it lies. */
  public static final double PASS_MAX_DISTANCE_M = 150;

  /** A pass on a way of the route (the engine's {@code on_route}) names the climb up to here. */
  public static final double PASS_ON_ROUTE_MAX_DISTANCE_M = 300;

  public static final double SADDLE_MAX_DISTANCE_M = 300;
  public static final double PEAK_MAX_DISTANCE_M = 300;

  /** The most an object's elevation may differ from the top of the climb. */
  public static final double MAX_ELEVATION_GAP_M = 50;

  /** A « peak » lower than the top of the road by more than this is not what is climbed. */
  public static final double PEAK_MAX_BELOW_TOP_M = 20;

  /** A longer name is not a name of a climb (a description in the name tag). */
  public static final int MAX_NAME_LENGTH = 120;

  private static final double EARTH_RADIUS_METERS = 6_371_000;

  /** A named point of the route — a waypoint, whatever it was loaded from. */
  public record NamedPoint(String name, double lat, double lng, boolean summit) {

    /** A point of unknown type: it names a climb only when no SUMMIT waypoint does. */
    public NamedPoint(String name, double lat, double lng) {
      this(name, lat, lng, false);
    }
  }

  /** A climb's name and where it comes from. */
  public record ClimbName(String name, ClimbNameSource source) {}

  private ClimbNaming() {}

  /**
   * The name of {@code climb} by its waypoints only (no OSM candidate): the closest one to the
   * summit within {@link #MAX_SUMMIT_DISTANCE_METERS}, a SUMMIT one first, or {@code null}.
   *
   * @param trackPoints the points of the track the climb was detected on, in distance order
   */
  public static @Nullable String nameOf(
      ClimbData climb, List<TrackPoint> trackPoints, List<NamedPoint> waypoints) {
    ClimbName name = nameOf(climb, trackPoints, waypoints, List.of());
    return name == null ? null : name.name();
  }

  /**
   * The name of {@code climb} and its source: a waypoint of the author first, else the OSM pass,
   * saddle or peak at the top; null when none qualifies.
   *
   * @param trackPoints the points of the track the climb was detected on, in distance order
   * @param features the stored candidates of the track ({@link NamedFeaturesDocument#usable})
   */
  public static @Nullable ClimbName nameOf(
      ClimbData climb,
      List<TrackPoint> trackPoints,
      List<NamedPoint> waypoints,
      List<Feature> features) {
    if (trackPoints.isEmpty() || (waypoints.isEmpty() && features.isEmpty())) {
      return null;
    }
    TrackPoint summit = pointAt(trackPoints, climb.endDist());
    if (!waypoints.isEmpty()) {
      // A SUMMIT waypoint within reach names the climb even when another point lies closer
      // (docs/LEDGER_*.md WEB-100, C3c); any named point does otherwise
      String best = closest(summit, waypoints, true);
      if (best == null) {
        best = closest(summit, waypoints, false);
      }
      if (best != null) {
        return new ClimbName(best, ClimbNameSource.WAYPOINT);
      }
    }
    Feature osm = osmFeatureAt(climb, summit, features);
    if (osm == null) {
      return null;
    }
    String name = climbName(osm);
    return name == null ? null : new ClimbName(name, ClimbNameSource.OSM);
  }

  private static @Nullable String closest(
      TrackPoint summit, List<NamedPoint> waypoints, boolean summitsOnly) {
    String best = null;
    double bestDistance = MAX_SUMMIT_DISTANCE_METERS;
    for (NamedPoint waypoint : waypoints) {
      if (waypoint.name() == null || waypoint.name().isBlank()) {
        continue;
      }
      if (summitsOnly && !waypoint.summit()) {
        continue;
      }
      double d = distanceMeters(summit.lat(), summit.lng(), waypoint.lat(), waypoint.lng());
      if (d <= bestDistance) {
        bestDistance = d;
        best = waypoint.name().strip();
      }
    }
    return best;
  }

  /**
   * The OSM object that names the climb whose top is {@code summit}: the first non-empty category
   * of pass, saddle, peak; in it the closest, then the closest in elevation, then the lowest OSM
   * id (so that the answer does not depend on the order of the document). Null when none
   * qualifies.
   */
  static @Nullable Feature osmFeatureAt(
      ClimbData climb, TrackPoint summit, List<Feature> features) {
    Feature best = null;
    int bestRank = Integer.MAX_VALUE;
    double bestDistance = 0;
    double bestGap = 0;
    for (Feature f : features) {
      int rank = rank(f);
      if (rank < 0 || rank > bestRank || climbName(f) == null) {
        continue;
      }
      double distance = distanceMeters(summit.lat(), summit.lng(), f.lat(), f.lon());
      if (!withinReach(f, distance)) {
        continue;
      }
      Double ele = f.eleDem() != null ? f.eleDem() : f.ele();
      if (!elevationFits(f, ele, climb.endEle())) {
        continue;
      }
      double gap = ele == null ? 0 : Math.abs(ele - climb.endEle());
      if (best == null
          || rank < bestRank
          || compare(distance, gap, f.osmId(), bestDistance, bestGap, best.osmId()) < 0) {
        best = f;
        bestRank = rank;
        bestDistance = distance;
        bestGap = gap;
      }
    }
    return best;
  }

  private static int compare(
      double distance, double gap, long id, double otherDistance, double otherGap, long otherId) {
    int byDistance = Double.compare(distance, otherDistance);
    if (byDistance != 0) {
      return byDistance;
    }
    int byGap = Double.compare(gap, otherGap);
    return byGap != 0 ? byGap : Long.compare(id, otherId);
  }

  /** 0 pass, 1 saddle, 2 peak, -1 for any other type (a place, a type of a later engine). */
  private static int rank(Feature f) {
    return switch (f.type()) {
      case "pass" -> 0;
      case "saddle" -> 1;
      case "peak" -> 2;
      default -> -1;
    };
  }

  private static boolean withinReach(Feature f, double distance) {
    return switch (f.type()) {
      case "pass" ->
          distance <= PASS_MAX_DISTANCE_M
              || (f.onRoute() && distance <= PASS_ON_ROUTE_MAX_DISTANCE_M);
      case "saddle" -> distance <= SADDLE_MAX_DISTANCE_M;
      case "peak" -> distance <= PEAK_MAX_DISTANCE_M;
      default -> false;
    };
  }

  /**
   * A pass or a saddle without any elevation is accepted (OSM often lacks it); a peak needs one, and
   * must not lie lower than the top of the road by more than {@link #PEAK_MAX_BELOW_TOP_M}.
   */
  private static boolean elevationFits(Feature f, @Nullable Double ele, double topEle) {
    if ("peak".equals(f.type())) {
      if (ele == null) {
        return false;
      }
      double delta = ele - topEle;
      return delta >= -PEAK_MAX_BELOW_TOP_M && delta <= MAX_ELEVATION_GAP_M;
    }
    return ele == null || Math.abs(ele - topEle) <= MAX_ELEVATION_GAP_M;
  }

  /**
   * A name starting with a relief term names a climb as it stands: a mountain (Mont, Mont-Blanc,
   * Pic, Puy, Signal, Crêt, Tête, Dent, Aiguille, Roc, Dôme, Ballon, Sommet, Cime, Pointe, Mourre,
   * Suc, Truc, Montagne, Col), a size before one (Grand, Petit), or its foreign cousin (Monte,
   * Mount, Piz, Punta, Cima, Pico). Followed by a space, an apostrophe, a hyphen or nothing.
   */
  private static final Pattern RELIEF_START =
      Pattern.compile(
          "^(monts?|montagne|pic|pics|puy|signal|cr[êe]ts?|tête|dents?|aiguilles?|roc|rocher|rochers"
              + "|dôme|ballon|sommet|cime|pointe|mourre|suc|truc|col|grand|grande|petit|petite"
              + "|monte|mount|piz|punta|cima|pico)(?=[\\s'’-]|$)",
          Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

  /** The article a name may start with, and what « Montée » takes before it. */
  private static final Pattern ARTICLE_START =
      Pattern.compile(
          "^(le|la|les|l['’])(?:\\s+|(?<=['’]))(\\S.*)$",
          Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

  /**
   * What the climb whose top is {@code f} is called: a pass or a saddle by its name, a peak by its
   * name when it starts with a relief term, else « Montée du/de la/des/de l' X » when it starts
   * with an article; null when the name is unusable or a peak has neither.
   */
  static @Nullable String climbName(Feature f) {
    String name = displayName(f);
    if (name == null || !"peak".equals(f.type()) || RELIEF_START.matcher(name).find()) {
      return name;
    }
    Matcher article = ARTICLE_START.matcher(name);
    if (!article.matches()) {
      return null;
    }
    String rest = article.group(2);
    String head = article.group(1).toLowerCase(Locale.ROOT);
    return switch (head) {
      case "le" -> "Montée du " + rest;
      case "la" -> "Montée de la " + rest;
      case "les" -> "Montée des " + rest;
      default -> "Montée de l'" + rest;
    };
  }

  /**
   * What a candidate is called: {@code name:fr} when OSM has it, else its name, in one line with
   * single spaces. Null when it has no letter (« 1534 ») or is longer than {@link
   * #MAX_NAME_LENGTH}.
   */
  static @Nullable String displayName(Feature f) {
    String raw = f.nameFr() != null && !f.nameFr().isBlank() ? f.nameFr() : f.name();
    if (raw == null) {
      return null;
    }
    String name = raw.strip().replaceAll("\\s+", " ");
    if (name.isEmpty()
        || name.length() > MAX_NAME_LENGTH
        || name.chars().noneMatch(Character::isLetter)) {
      return null;
    }
    return name;
  }

  /** The track point whose cumulative distance is closest to {@code dist} (binary search). */
  static TrackPoint pointAt(List<TrackPoint> points, double dist) {
    int lo = 0;
    int hi = points.size() - 1;
    while (lo < hi) {
      int mid = (lo + hi) >>> 1;
      if (points.get(mid).dist() < dist) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    if (lo > 0
        && Math.abs(points.get(lo - 1).dist() - dist) < Math.abs(points.get(lo).dist() - dist)) {
      return points.get(lo - 1);
    }
    return points.get(lo);
  }

  static double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
    double dLat = Math.toRadians(lat2 - lat1);
    double dLng = Math.toRadians(lng2 - lng1);
    double a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1))
                * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2)
                * Math.sin(dLng / 2);
    return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
