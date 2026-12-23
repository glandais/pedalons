package fr.pedalons.infrastructure.routedetails;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;

/**
 * The part of a {@code POST /v1/route-details} answer Pédalons reads (contract api 1.6). Unknown
 * properties are ignored: the contract adds fields within a major version (its §6), and a client
 * that refused them would break at the next minor release.
 *
 * <p>Every enumerated value — point origin, elevation method, structure, surface class and detail,
 * way kind, terrain origin, warning code — stays a {@code String}: the contract's lists are open, a
 * client must tolerate a value it does not know (and fall back, for {@code surface.detail}, on
 * {@code class}). Constants for the values the backend tests against are below.
 *
 * <p>{@code points}, {@code segments} and {@code summary} are null when their section was not
 * asked for, and {@code edges} (api 1.7) when the option of that name was not.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record RouteDetailsResponse(
    @Nullable Meta meta,
    @Nullable String status,
    @Nullable List<OutputPoint> points,
    @Nullable List<Segment> segments,
    @Nullable Summary summary,
    @Nullable Quality quality,
    @Nullable List<Edge> edges,
    boolean edgesDropped,
    @Nullable @JsonProperty("named_features") List<NamedFeature> namedFeatures) {

  /** Without {@code named_features}: the shape this record had before api 1.18. */
  public RouteDetailsResponse(
      @Nullable Meta meta,
      @Nullable String status,
      @Nullable List<OutputPoint> points,
      @Nullable List<Segment> segments,
      @Nullable Summary summary,
      @Nullable Quality quality,
      @Nullable List<Edge> edges,
      boolean edgesDropped) {
    this(meta, status, points, segments, summary, quality, edges, edgesDropped, null);
  }

  /** Without {@code edgesDropped}: edges given or never asked. */
  public RouteDetailsResponse(
      @Nullable Meta meta,
      @Nullable String status,
      @Nullable List<OutputPoint> points,
      @Nullable List<Segment> segments,
      @Nullable Summary summary,
      @Nullable Quality quality,
      @Nullable List<Edge> edges) {
    this(meta, status, points, segments, summary, quality, edges, false);
  }

  /** Without {@code edges}: the shape this record had before api 1.7. */
  public RouteDetailsResponse(
      @Nullable Meta meta,
      @Nullable String status,
      @Nullable List<OutputPoint> points,
      @Nullable List<Segment> segments,
      @Nullable Summary summary,
      @Nullable Quality quality) {
    this(meta, status, points, segments, summary, quality, null);
  }

  /** {@code named_features[].type}: the ones docs/LEDGER_*.md API-281 names a climb after. */
  public static final String TYPE_PASS = "pass";

  public static final String TYPE_SADDLE = "saddle";
  public static final String TYPE_PEAK = "peak";

  /** The warning of a request for named features on a service whose table is not loaded. */
  public static final String WARNING_NAMED_FEATURES_UNAVAILABLE = "named_features_unavailable";

  /** {@code status}: a source gave nothing on part of the route (down, or out of its coverage). */
  public static final String STATUS_PARTIAL = "partial";

  public static final String STATUS_COMPLETE = "complete";

  /** {@code points[].origin}: a breakpoint the service added between two input points. */
  public static final String ORIGIN_INSERTED = "inserted";

  public static final String ORIGIN_INPUT = "input";

  public boolean isPartial() {
    return STATUS_PARTIAL.equals(status);
  }

  /**
   * {@code profile} is the effective one (api 1.5), part of the identity of the answer like the
   * versions; {@code data_versions} is kept as a tree, only ever logged or stored as is.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Meta(
      @Nullable @JsonProperty("api_version") String apiVersion,
      @Nullable @JsonProperty("rules_version") String rulesVersion,
      @Nullable String profile,
      @Nullable @JsonProperty("data_versions") JsonNode dataVersions) {}

  /**
   * A point of the profile. {@code index} is the input point's, or the last input point's before an
   * inserted one; {@code lat} / {@code lon} only on inserted points. {@code ele} is corrected on the
   * structures but not smoothed, {@code eleSmoothed} only with {@code elevation.smoothing_m}; both
   * null on an elevation gap. The cumulative gain and loss (api 1.5) are those of {@code summary}:
   * the gain of a sub-range is the difference at its ends.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record OutputPoint(
      @JsonProperty("d_m") double dM,
      int index,
      @Nullable String origin,
      @Nullable List<String> reasons,
      @Nullable Double lat,
      @Nullable Double lon,
      @Nullable Double ele,
      @Nullable @JsonProperty("ele_smoothed") Double eleSmoothed,
      @Nullable @JsonProperty("ele_method") String eleMethod,
      @JsonProperty("gain_cum_m") double gainCumM,
      @JsonProperty("loss_cum_m") double lossCumM) {

    public boolean isInserted() {
      return ORIGIN_INSERTED.equals(origin);
    }
  }

  /**
   * A homogeneous stretch; the segments cover the whole route. {@code matched} false: off the
   * bicycle network (or on a way closed to bicycles, api 1.1). {@code structureSource} only on a
   * bridge or a tunnel. {@code roadClass} (api 1.20) is the OpenStreetMap class of a road ({@code
   * primary}, {@code tertiary}…), only where {@code wayKind} is {@code major_road} or {@code
   * minor_road}; an open list.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Segment(
      @JsonProperty("from_m") double fromM,
      @JsonProperty("to_m") double toM,
      @JsonProperty("from_index") int fromIndex,
      @JsonProperty("to_index") int toIndex,
      @Nullable String structure,
      @Nullable @JsonProperty("structure_source") String structureSource,
      @Nullable Surface surface,
      @Nullable @JsonProperty("way_kind") String wayKind,
      boolean matched,
      @Nullable @JsonProperty("unmatched_reason") String unmatchedReason,
      @Nullable @JsonProperty("road_class") String roadClass) {

    /** Without a road class: the shape this record had before api 1.20. */
    public Segment(
        double fromM,
        double toM,
        int fromIndex,
        int toIndex,
        @Nullable String structure,
        @Nullable String structureSource,
        @Nullable Surface surface,
        @Nullable String wayKind,
        boolean matched,
        @Nullable String unmatchedReason) {
      this(
          fromM,
          toM,
          fromIndex,
          toIndex,
          structure,
          structureSource,
          surface,
          wayKind,
          matched,
          unmatchedReason,
          null);
    }

    /** Without a reason: the shape this record had before api 1.7. */
    public Segment(
        double fromM,
        double toM,
        int fromIndex,
        int toIndex,
        @Nullable String structure,
        @Nullable String structureSource,
        @Nullable Surface surface,
        @Nullable String wayKind,
        boolean matched) {
      this(
          fromM,
          toM,
          fromIndex,
          toIndex,
          structure,
          structureSource,
          surface,
          wayKind,
          matched,
          null,
          null);
    }
  }

  /**
   * A named pass, saddle, peak or place found along the track (api 1.18): one element per passage,
   * sorted by {@code d_m}. {@code type} is an open list ({@code pass}, {@code saddle}, {@code peak},
   * {@code winter_sports}, {@code town}, {@code village}, {@code hamlet}, {@code locality}, later
   * ones): a client tolerates what it does not know. {@code ele} is OSM's, {@code eleDem} comes from
   * the same source as {@code points[].ele}. {@code offsetM} is the gap to the track, {@code onRoute}
   * is geometric (a way of the graph within 25 m).
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record NamedFeature(
      String type,
      String name,
      @Nullable @JsonProperty("name_fr") String nameFr,
      @Nullable Double ele,
      @Nullable @JsonProperty("ele_dem") Double eleDem,
      @Nullable @JsonProperty("ele_dem_origin") String eleDemOrigin,
      @Nullable @JsonProperty("osm_type") String osmType,
      @JsonProperty("osm_id") long osmId,
      @Nullable String wikidata,
      double lat,
      double lon,
      @JsonProperty("d_m") double dM,
      @JsonProperty("offset_m") double offsetM,
      @JsonProperty("on_way") boolean onWay,
      @JsonProperty("on_route") boolean onRoute) {}

  /**
   * An edge of the street graph the track rode (api 1.7, contract §4.3 bis): a maximal run of
   * streets between two junctions. {@code fromNode} / {@code toNode} are the ends of the
   * <b>complete</b> edge in the direction of travel, even when the track does not reach them, null
   * when that end lies outside the corridor read. The offsets count from {@code fromNode} along the
   * complete edge, null when it is. {@code geometry} is a Google polyline of precision 6, the part
   * traversed only. The typology attributes are present only when homogeneous along the edge;
   * {@code tracktype}, {@code bicycle} and {@code foot} come with api 1.8 and are absent before.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Edge(
      @JsonProperty("from_m") double fromM,
      @JsonProperty("to_m") double toM,
      @JsonProperty("from_index") int fromIndex,
      @JsonProperty("to_index") int toIndex,
      @Nullable @JsonProperty("from_node") EdgeNode fromNode,
      @Nullable @JsonProperty("to_node") EdgeNode toNode,
      boolean partial,
      @Nullable @JsonProperty("length_m") Double lengthM,
      @JsonProperty("traversed_m") double traversedM,
      @Nullable @JsonProperty("from_offset_m") Double fromOffsetM,
      @Nullable @JsonProperty("to_offset_m") Double toOffsetM,
      @Nullable String oneway,
      @Nullable String geometry,
      @JsonProperty("from_gain_cum_m") double fromGainCumM,
      @JsonProperty("to_gain_cum_m") double toGainCumM,
      @JsonProperty("from_loss_cum_m") double fromLossCumM,
      @JsonProperty("to_loss_cum_m") double toLossCumM,
      @Nullable String structure,
      @Nullable Surface surface,
      @Nullable @JsonProperty("way_kind") String wayKind,
      @Nullable String tracktype,
      @Nullable String bicycle,
      @Nullable String foot) {}

  /** A junction of the street graph: {@code id} is {@code z14:<x>:<y>}, its place on the tile grid. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record EdgeNode(String id, double lat, double lon, int degree) {}

  /**
   * {@code class}: {@code paved}, {@code unpaved} or {@code unknown}. {@code detail} (api 1.6) only
   * on a recognised raw tag ({@code source = tagged}), absent otherwise — about half of the French
   * roads; each detail implies a single class.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Surface(
      @Nullable @JsonProperty("class") String surfaceClass,
      @Nullable String detail,
      @Nullable String source) {}

  /** The route's aggregates; {@code terrainM} is the length per terrain origin. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Summary(
      @JsonProperty("length_m") double lengthM,
      @JsonProperty("gain_m") double gainM,
      @JsonProperty("loss_m") double lossM,
      @Nullable @JsonProperty("ele_min_m") Double eleMinM,
      @Nullable @JsonProperty("ele_max_m") Double eleMaxM,
      @Nullable List<Structure> structures,
      @Nullable @JsonProperty("terrain_m") Map<String, Double> terrainM) {}

  /** A bridge or a tunnel met on the route, and how its elevation was corrected. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Structure(
      @Nullable String kind,
      @JsonProperty("from_m") double fromM,
      @JsonProperty("to_m") double toM,
      @JsonProperty("length_m") double lengthM,
      @Nullable @JsonProperty("structure_source") String structureSource,
      @Nullable String method) {}

  /** {@code structureCorrection} is kept as a tree: logged, never interpreted. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Quality(
      @Nullable List<TerrainRange> terrain,
      @Nullable List<Warning> warnings,
      @Nullable @JsonProperty("structure_correction") JsonNode structureCorrection) {}

  /**
   * The terrain source of a range. {@code fallbackAfterError}: the primary source failed there (as
   * opposed to a range outside its coverage) — an answer worth asking again later.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record TerrainRange(
      @JsonProperty("from_m") double fromM,
      @JsonProperty("to_m") double toM,
      @Nullable String origin,
      boolean measured,
      @JsonProperty("fallback_after_error") boolean fallbackAfterError) {}

  /** {@code message} is a diagnostic only: a client translates the code. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Warning(
      @Nullable String code,
      @Nullable String message,
      @Nullable @JsonProperty("from_m") Double fromM,
      @Nullable @JsonProperty("to_m") Double toM) {}
}
