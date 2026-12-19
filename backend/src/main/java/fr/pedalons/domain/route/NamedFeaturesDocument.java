package fr.pedalons.domain.route;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.io.Serializable;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The named passes, saddles and peaks osm-route-details (api 1.18) found along one saved track, as
 * stored in the {@code named_features} JSONB column of a track and of a GPX-tool preview
 * (docs/LEDGER_*.md API-281). They are the <b>candidates</b> that name a climb on read
 * ({@code ClimbNaming}), not the names: a waypoint the author adds later must still win, and the
 * thresholds are tuned without calling the engine again. Not part of the contract: nothing serves
 * the document as is.
 *
 * <p>The base is an ODbL derivative. Only point objects close to the track are kept, as the result
 * of a geocoding would be, and they are never served as a database: what a client receives is the
 * name of one object per climb, with its source ({@code ClimbDto.nameSource}).
 *
 * <p>Places are stored only <b>near the ends of the climbs</b> ({@link #PLACE_RADIUS_M}): a ski
 * resort, town, village or hamlet near a climb's top ({@link #TOP_PLACE_TYPES}), a town or village
 * near its foot ({@link #FOOT_PLACE_TYPES}). A town or a village at the top names a climb
 * ({@code ClimbNaming}, ledger {@code API-282}); the others are kept so that what is left of that
 * entry (a climb to a resort, the side a climb is ridden from) can change the rules on read
 * without a second call per track. Along the whole track, a kilometre of radius would
 * keep dozens of hamlets and localities per valley in a column read with every route. Localities
 * are never kept.
 *
 * <p>A release must read what a later one wrote (hypersistence's mapper fails on unknown
 * properties), so every level ignores them; {@code status} is a string, not an enum, so that a
 * later value does not make the document unreadable.
 *
 * @param v {@link #VERSION} the document was written with: a bump of it is what makes the backfill
 *     compute it again
 * @param at when it was computed
 * @param status {@link #STATUS_OK}, {@link #STATUS_TOO_SHORT} for a track too short to be sent, or
 *     {@link #STATUS_ERROR} for an answer the backfill could not use (never retried)
 * @param profile {@code meta.profile} of the answer ({@code fast} or {@code hd})
 * @param api {@code meta.api_version} of the answer
 * @param dataVersion {@code meta.data_versions.named_features}, as received
 */
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record NamedFeaturesDocument(
    int v,
    Instant at,
    String status,
    @Nullable String profile,
    @Nullable String api,
    @Nullable String dataVersion,
    List<Feature> features)
    implements Serializable {

  /** The shape of this document; the partial index of {@code gpx_tracks} inlines it (V129). */
  public static final int VERSION = 1;

  public static final String STATUS_OK = "ok";
  public static final String STATUS_TOO_SHORT = "too_short";
  public static final String STATUS_ERROR = "error";

  /** The relief types, kept along the whole track: the ones a climb is named after. */
  public static final Set<String> STORED_TYPES = Set.of("pass", "saddle", "peak");

  /** The places kept near a climb's top (docs/LEDGER_*.md API-282). */
  public static final Set<String> TOP_PLACE_TYPES =
      Set.of("winter_sports", "town", "village", "hamlet");

  /** The places kept near a climb's foot, the side it is ridden from (docs/LEDGER_*.md API-282). */
  public static final Set<String> FOOT_PLACE_TYPES = Set.of("town", "village");

  /** How far from a climb's top or foot a place is kept: the engine's radius for places. */
  public static final double PLACE_RADIUS_M = 1000;

  /** At most this many relief objects are kept, the closest to the track first. */
  public static final int MAX_FEATURES = 500;

  /**
   * One named object near the track. {@code d} and {@code offset} are the service's {@code d_m} and
   * {@code offset_m}: diagnostic only, a climb is matched by the position ({@code lat}, {@code
   * lon}), never by {@code d}, whose axis is not the climbs' (the track is simplified after).
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Feature(
      String type,
      String name,
      @Nullable String nameFr,
      @Nullable Double ele,
      @Nullable Double eleDem,
      @Nullable String eleDemOrigin,
      @Nullable String osmType,
      long osmId,
      @Nullable String wikidata,
      double lat,
      double lon,
      double d,
      double offset,
      boolean onWay,
      boolean onRoute)
      implements Serializable {}

  /** The features of a document that answered, none otherwise (or for a null document). */
  public static List<Feature> usable(@Nullable NamedFeaturesDocument doc) {
    if (doc == null || !STATUS_OK.equals(doc.status()) || doc.features() == null) {
      return List.of();
    }
    return doc.features();
  }

  public static NamedFeaturesDocument tooShort(Instant now) {
    return new NamedFeaturesDocument(VERSION, now, STATUS_TOO_SHORT, null, null, null, List.of());
  }

  public static NamedFeaturesDocument error(Instant now) {
    return new NamedFeaturesDocument(VERSION, now, STATUS_ERROR, null, null, null, List.of());
  }
}
