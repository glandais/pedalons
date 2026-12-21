package fr.pedalons.infrastructure.routedetails;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The wire records of {@code POST /v1/router/route} of osm-route-details, api 1.15 (plan
 * docs/plans/archive/2026-11-23-itineraire-velo-osm.md §5). Only what Pédalons reads or sends; unknown keys
 * are ignored.
 */
public final class RouterEngineV1 {
  private RouterEngineV1() {}

  /** A point of a request. */
  public record Point(double lat, double lon) {}

  /** The request: {@code ride_type} is {@code road}, {@code gravel} or {@code mtb}. */
  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Request(
      Point start,
      Point end,
      @JsonProperty("ride_type") String rideType,
      double cursor,
      @Nullable @JsonProperty("use_roads") Double useRoads,
      @Nullable @JsonProperty("use_roads_neutral") Double useRoadsNeutral,
      @Nullable @JsonProperty("avoid_main_roads") Boolean avoidMainRoads) {}

  /**
   * The answer. {@code polyline} is encoded with 6 digits; {@code unpaved} holds [first, last]
   * index ranges (inclusive) of the decoded polyline; absent, nothing is known of the surface.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Response(
      @Nullable String polyline,
      @JsonProperty("distance_m") double distanceM,
      @Nullable List<List<Integer>> unpaved) {}

  /**
   * The request of {@code POST /v1/router/match} (api 1.19): the line, already in the wanted
   * direction, and the ride type. Nothing else: the service refuses an unknown field.
   */
  public record MatchRequest(String polyline, @JsonProperty("ride_type") String rideType) {}

  /**
   * One stretch of the answer's line the engine wants to point at. {@code kind} is an open list,
   * kept as text: {@code on_foot}, {@code wrong_way}, {@code off_network}, {@code detour}, and
   * whatever a newer engine adds. {@code from} and {@code to} are inclusive indices of the decoded
   * polyline.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record MatchFlag(
      @Nullable String kind,
      @Nullable Integer from,
      @Nullable Integer to,
      @Nullable @JsonProperty("length_m") Double lengthM,
      @Nullable @JsonProperty("added_m") Double addedM) {}

  /**
   * The answer of {@code POST /v1/router/match}: the line fitted on the graph (precision 6), its
   * distance, the unpaved ranges and the flags.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record MatchResponse(
      @Nullable String polyline,
      @JsonProperty("distance_m") double distanceM,
      @Nullable List<List<Integer>> unpaved,
      @Nullable List<MatchFlag> flags) {}
}
