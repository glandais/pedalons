package fr.pedalons.service.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.enums.ClimbKind;
import fr.pedalons.enums.ClimbNameSource;
import fr.pedalons.enums.WaypointType;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Names a climb after what stands at its top: the waypoint the route's author put there (docs/
 * LEDGER_*.md API-10), else the pass, the saddle or the peak OpenStreetMap places there
 * (docs/LEDGER_*.md API-281), else the town or the village the climb ends in (docs/LEDGER_*.md
 * API-282).
 *
 * <p>A GPX built for a ride usually marks its passes — « Col de la Croix de Fer », « Côte de
 * Domancy » — as waypoints. A waypoint lying within {@link #MAX_SUMMIT_DISTANCE_METERS} of the
 * point where a detected climb ends <em>is</em> that climb's name: the author wrote it there, and
 * <b>it always wins</b>, even when it is added after the import: the choice is made on every read,
 * from the waypoints and from the stored candidates ({@link NamedFeaturesDocument}).
 *
 * <p><b>Except a waypoint whose type says it is not a place</b> (docs/LEDGER_*.md API-335): water,
 * supplies, toilets, a danger, a bike shop, a regroup or a split. « Eau » near the top is not the
 * name of the climb, and it hides neither a farther waypoint nor the OSM pass. A file often gives
 * no type at all: such a point reads as {@link WaypointType#INFO} and still names the climb.
 *
 * <p>Without such a waypoint, in this order: a pass ({@code mountain_pass}) on a way of the route or
 * within {@link #PASS_MAX_DISTANCE_M} of the summit, a saddle within {@link
 * #SADDLE_MAX_DISTANCE_M}, a peak within {@link #PEAK_MAX_DISTANCE_M}. An object whose elevation is
 * more than {@link #MAX_ELEVATION_GAP_M} off the top of the climb is not the climb's (a pass
 * half-way up, a peak across the valley); the elevation compared is the DEM's ({@code ele_dem},
 * the source of the track's own elevations) before OSM's {@code ele}. No match means no name, and
 * clients keep « Montée N »: a wrong name is worse than none. The thresholds are a first guess to
 * tune on real routes; they can change without a single call to the engine, the candidates being
 * stored.
 *
 * <p><b>A pass a little further on the road.</b> A climb often ends before its pass: the road
 * flattens out, and the detected top lies a few hundred metres short of the sign (Bonette, Aspin,
 * Furka, Valparola, measured on real routes on 2026-12-19). When nothing above matched, a pass on a
 * way of the route within {@link #PASS_AHEAD_MAX_DISTANCE_M} names the climb, on three conditions:
 * it lies <em>ahead</em> of the top along the track (a pass behind it is the previous climb's, and
 * this one a bump after it), it has a DEM elevation, and that elevation is within {@link
 * #PASS_AHEAD_MAX_ELEVATION_GAP_M} of the top (the road between the two is nearly flat). It ranks
 * below a saddle or a peak at the top itself.
 *
 * <p><b>The town or village at the top</b> (docs/LEDGER_*.md API-282), last: a {@code town} or a
 * {@code village} within {@link #PLACE_MAX_DISTANCE_M} of the top whose DEM elevation is within
 * {@link #PLACE_MAX_ELEVATION_GAP_M} of it. The elevation is what keeps the risk API-10 had ruled
 * out away: the village below the top of the hill (Rocamadour, 80 m under the road) is not where
 * the climb ends. It reads « Côte de Domme » under {@link #COTE_MAX_ELEVATION_GAIN_M} of gain,
 * « Montée de Cauterets » above; see {@link #placeClimbName}. A hamlet never names a climb (its
 * name is exact and unknown to everybody), nor does a ski resort: the engine gives the centre of
 * the ski area, whose position and elevation are not those of the end of the road (measured:
 * Superbagnères 184 m under the top).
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

  /**
   * A pass on a way of the route, ahead of the top and at its elevation, names the climb up to
   * here: the road flattens out before the sign.
   */
  public static final double PASS_AHEAD_MAX_DISTANCE_M = 1000;

  /** The most the elevation of such a pass may differ from the top: the road between is flat. */
  public static final double PASS_AHEAD_MAX_ELEVATION_GAP_M = 15;

  /** A town or a village this close to the top is where the climb ends. */
  public static final double PLACE_MAX_DISTANCE_M = 300;

  /** The most the DEM elevation of that town or village may differ from the top. */
  public static final double PLACE_MAX_ELEVATION_GAP_M = 30;

  /** Under this gain a climb to a town or a village is a « Côte », a « Montée » from it on. */
  public static final double COTE_MAX_ELEVATION_GAIN_M = 300;

  /** A longer name is not a name of a climb (a description in the name tag). */
  public static final int MAX_NAME_LENGTH = 120;

  private static final double EARTH_RADIUS_METERS = 6_371_000;

  /** A named point of the route — a waypoint, whatever it was loaded from. */
  public record NamedPoint(String name, double lat, double lng, WaypointType type) {

    /** A point of unknown type: it names a climb only when no SUMMIT waypoint does. */
    public NamedPoint(String name, double lat, double lng) {
      this(name, lat, lng, WaypointType.INFO);
    }
  }

  /**
   * A climb's name and where it comes from. {@code place} and {@code kind} are set only when this
   * class built the French prefix itself (« Côte de X », « Montée du X »): the bare place name as
   * OSM gives it, article included (« Le Moucherotte », « Les Estables », so that « Climb to Le
   * Moucherotte » reads well), and the kind of climb; both null for a waypoint, a pass, a saddle
   * or a peak named as is (docs/LEDGER_*.md WEB-367).
   */
  public record ClimbName(
      String name, ClimbNameSource source, @Nullable String place, @Nullable ClimbKind kind) {

    public ClimbName(String name, ClimbNameSource source) {
      this(name, source, null, null);
    }
  }

  /** A name built from a place: the French text, the bare place and the kind of climb. */
  record Built(String name, @Nullable String place, @Nullable ClimbKind kind) {}

  private ClimbNaming() {}

  /**
   * The name of {@code climb} by its waypoints only (no OSM candidate): the closest one to the
   * summit within {@link #MAX_SUMMIT_DISTANCE_METERS}, a SUMMIT one first, then one of a type that
   * {@link #canNameAClimb}, or {@code null}.
   *
   * @param trackPoints the points of the track the climb was detected on, in distance order
   */
  public static @Nullable String nameOf(
      ClimbData climb, List<TrackPoint> trackPoints, List<NamedPoint> waypoints) {
    ClimbName name = nameOf(climb, trackPoints, waypoints, List.of());
    return name == null ? null : name.name();
  }

  /**
   * The name of {@code climb} and its source: a waypoint of the author first (of a type that
   * {@link #canNameAClimb}), else the OSM pass, saddle or peak at the top, a pass just ahead on the
   * road, or the town or village at the top; null when none qualifies.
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
      // (docs/LEDGER_*.md WEB-100, C3c); any named point whose type can name a climb does otherwise
      // (API-335)
      String best = closest(summit, waypoints, true);
      if (best == null) {
        best = closest(summit, waypoints, false);
      }
      if (best != null) {
        return new ClimbName(best, ClimbNameSource.WAYPOINT);
      }
    }
    Feature osm = osmFeatureAt(climb, summit, trackPoints, features);
    if (osm == null) {
      return null;
    }
    Built built = built(osm, climb);
    return built == null
        ? null
        : new ClimbName(built.name(), ClimbNameSource.OSM, built.place(), built.kind());
  }

  /**
   * Whether a waypoint of this type may give its name to a climb (docs/LEDGER_*.md API-335). INFO
   * may: it is also the type of an imported point whose file gives none. No {@code default}: a new
   * type must be decided here.
   */
  static boolean canNameAClimb(WaypointType type) {
    return switch (type) {
      case SUMMIT, INFO, CAFE, VIEWPOINT, REAL_START -> true;
      case WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP, SPLIT -> false;
    };
  }

  private static @Nullable String closest(
      TrackPoint summit, List<NamedPoint> waypoints, boolean summitsOnly) {
    String best = null;
    double bestDistance = MAX_SUMMIT_DISTANCE_METERS;
    for (NamedPoint waypoint : waypoints) {
      if (waypoint.name() == null || waypoint.name().isBlank()) {
        continue;
      }
      if (summitsOnly ? waypoint.type() != WaypointType.SUMMIT : !canNameAClimb(waypoint.type())) {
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
   * of pass, saddle, peak, pass ahead on the road, town or village; in it the closest, then the
   * closest in elevation, then the lowest OSM id (so that the answer does not depend on the order
   * of the document). Null when none qualifies.
   */
  static @Nullable Feature osmFeatureAt(
      ClimbData climb, TrackPoint summit, List<TrackPoint> trackPoints, List<Feature> features) {
    Feature best = null;
    int bestRank = Integer.MAX_VALUE;
    double bestDistance = 0;
    double bestGap = 0;
    for (Feature f : features) {
      if (rank(f) < 0 || climbName(f, climb) == null) {
        continue;
      }
      double distance = distanceMeters(summit.lat(), summit.lng(), f.lat(), f.lon());
      Double ele = f.eleDem() != null ? f.eleDem() : f.ele();
      int rank;
      if (withinReach(f, distance)) {
        rank = rank(f);
        if (rank > bestRank || !elevationFits(f, ele, climb.endEle())) {
          continue;
        }
      } else if (RANK_PASS_AHEAD <= bestRank
          && isPassAhead(f, distance, climb, summit, trackPoints)) {
        rank = RANK_PASS_AHEAD;
      } else {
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

  /** The rank of a pass out of reach of the top but just ahead on the road: after the relief. */
  private static final int RANK_PASS_AHEAD = 3;

  /**
   * 0 pass, 1 saddle, 2 peak, ({@link #RANK_PASS_AHEAD} in between,) 4 town or village, -1 for any
   * other type (a hamlet, a ski resort, a type of a later engine).
   */
  private static int rank(Feature f) {
    return switch (f.type()) {
      case "pass" -> 0;
      case "saddle" -> 1;
      case "peak" -> 2;
      case "town", "village" -> 4;
      default -> -1;
    };
  }

  /**
   * Whether {@code f} is a pass the climb ends just short of: on a way of the route, farther than
   * the reach of a pass but within {@link #PASS_AHEAD_MAX_DISTANCE_M}, at the elevation of the top
   * by the DEM, and ahead of the top along the track. « Ahead » is read on the track itself (the
   * point closest to the pass, among those within twice the reach of the top, comes after it),
   * never on the distance the engine measured along its own axis.
   */
  private static boolean isPassAhead(
      Feature f, double distance, ClimbData climb, TrackPoint summit, List<TrackPoint> points) {
    if (!"pass".equals(f.type())
        || !f.onRoute()
        || distance > PASS_AHEAD_MAX_DISTANCE_M
        || f.eleDem() == null
        || Math.abs(f.eleDem() - climb.endEle()) > PASS_AHEAD_MAX_ELEVATION_GAP_M) {
      return false;
    }
    double window = 2 * PASS_AHEAD_MAX_DISTANCE_M;
    TrackPoint closest = null;
    double closestDistance = Double.MAX_VALUE;
    for (TrackPoint p : points) {
      if (Math.abs(p.dist() - summit.dist()) > window) {
        continue;
      }
      double d = distanceMeters(p.lat(), p.lng(), f.lat(), f.lon());
      if (d < closestDistance) {
        closestDistance = d;
        closest = p;
      }
    }
    return closest != null && closest.dist() > summit.dist();
  }

  private static boolean withinReach(Feature f, double distance) {
    return switch (f.type()) {
      case "pass" ->
          distance <= PASS_MAX_DISTANCE_M
              || (f.onRoute() && distance <= PASS_ON_ROUTE_MAX_DISTANCE_M);
      case "saddle" -> distance <= SADDLE_MAX_DISTANCE_M;
      case "peak" -> distance <= PEAK_MAX_DISTANCE_M;
      case "town", "village" -> distance <= PLACE_MAX_DISTANCE_M;
      default -> false;
    };
  }

  /**
   * A pass or a saddle without any elevation is accepted (OSM often lacks it); a peak needs one, and
   * must not lie lower than the top of the road by more than {@link #PEAK_MAX_BELOW_TOP_M}; a town
   * or a village needs the DEM's, within {@link #PLACE_MAX_ELEVATION_GAP_M} (OSM's {@code ele} of
   * a place is whatever the mapper wrote, the town hall or the station).
   */
  private static boolean elevationFits(Feature f, @Nullable Double ele, double topEle) {
    if (isPlace(f)) {
      return f.eleDem() != null && Math.abs(f.eleDem() - topEle) <= PLACE_MAX_ELEVATION_GAP_M;
    }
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
    return climbName(f, null);
  }

  /**
   * {@link #climbName(Feature)}, and for a town or a village the climb that ends there ({@link
   * #placeClimbName}); a place names nothing without its climb.
   */
  static @Nullable String climbName(Feature f, @Nullable ClimbData climb) {
    Built built = built(f, climb);
    return built == null ? null : built.name();
  }

  /** {@link #climbName(Feature, ClimbData)} with the bare place and the kind when it built one. */
  static @Nullable Built built(Feature f, @Nullable ClimbData climb) {
    String name = displayName(f);
    if (name != null && isPlace(f)) {
      if (climb == null) {
        return null;
      }
      String text = placeClimbName(name, climb);
      return text == null ? null : new Built(text, name, kindOf(climb));
    }
    if (name == null || !"peak".equals(f.type()) || RELIEF_START.matcher(name).find()) {
      return name == null ? null : new Built(name, null, null);
    }
    Matcher article = ARTICLE_START.matcher(name);
    if (!article.matches()) {
      return null;
    }
    String rest = article.group(2);
    String head = article.group(1).toLowerCase(Locale.ROOT);
    String text =
        switch (head) {
          case "le" -> "Montée du " + rest;
          case "la" -> "Montée de la " + rest;
          case "les" -> "Montée des " + rest;
          default -> "Montée de l'" + rest;
        };
    // The place keeps its article, as OSM writes it: « Climb to Le Moucherotte »
    return new Built(text, name, ClimbKind.MONTEE);
  }

  private static ClimbKind kindOf(ClimbData climb) {
    return climb.positiveElevation() < COTE_MAX_ELEVATION_GAIN_M
        ? ClimbKind.COTE
        : ClimbKind.MONTEE;
  }

  private static boolean isPlace(Feature f) {
    return "town".equals(f.type()) || "village".equals(f.type());
  }

  /** A name that takes « d' »: a vowel, or a y before a consonant (Yzeron, not Yenne). */
  private static final Pattern VOWEL_START =
      Pattern.compile(
          "^([aeiouàâäéèêëîïôöûüœ]|y[^aeiouy])", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

  /**
   * The h of these is sounded (« Côte de Houlgate », « de Hautefort », « de Haguenau »); any other
   * h is mute (« d'Hyères », « d'Hendaye »). A guess on the first letters, not a dictionary.
   */
  private static final Pattern ASPIRATED_H_START =
      Pattern.compile("^(haut|hou|hon|han|ham|har|hag|hoh|hu[nt])", Pattern.CASE_INSENSITIVE);

  /** « Le Quillio », « Les Estables »: the article that contracts with « de ». */
  private static final Pattern CONTRACTED_ARTICLE_START =
      Pattern.compile("^(le|les)\\s+(\\S.*)$", Pattern.CASE_INSENSITIVE);

  /**
   * The climb that ends in the town or village {@code place}: « Côte de Domme » under {@link
   * #COTE_MAX_ELEVATION_GAIN_M} of gain, « Montée de Cauterets » from it on. « de » is elided
   * before a vowel or a mute h (« d'Aullène ») and contracts with the article of the place (« du
   * Quillio », « des Estables »; « de La Salvetat » and « de L'Alpe d'Huez » stay). Null for a name
   * that would not read as French: another script (« Горная Маевка ») or two names in one
   * (« Morsiglia / Mursiglia », « Blumau - Prato all'Isarco »).
   */
  static @Nullable String placeClimbName(String place, ClimbData climb) {
    if (place.contains(" / ")
        || place.contains(" - ")
        || place.codePoints().anyMatch(c -> Character.isLetter(c) && c > 0x24F)) {
      return null;
    }
    String head = kindOf(climb) == ClimbKind.COTE ? "Côte" : "Montée";
    Matcher article = CONTRACTED_ARTICLE_START.matcher(place);
    if (article.matches()) {
      boolean plural = article.group(1).equalsIgnoreCase("les");
      return head + (plural ? " des " : " du ") + article.group(2);
    }
    boolean elided =
        VOWEL_START.matcher(place).find()
            || ((place.startsWith("H") || place.startsWith("h"))
                && !ASPIRATED_H_START.matcher(place).find());
    return head + (elided ? " d'" : " de ") + place;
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
