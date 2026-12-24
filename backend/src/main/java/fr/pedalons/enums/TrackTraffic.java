package fr.pedalons.enums;

import org.jspecify.annotations.Nullable;

/**
 * The motor traffic to expect on a paved stretch of a saved track (docs/LEDGER_*.md API-337): a
 * hint deduced from the OpenStreetMap class of the road, never a count. The class is stored ({@code
 * TrackSurfaceDocument.WayRange.roadClass}) and the level is deduced on reading, so moving a class
 * from one level to another needs neither a call to the service nor a migration.
 */
public enum TrackTraffic {
  /** Local and residential roads, and any paved way that is not a road (cycleway, track…). */
  CALM,
  /** {@code tertiary}. */
  MODERATE,
  /** {@code secondary}. */
  BUSY,
  /** {@code primary} and above. */
  HEAVY;

  /**
   * @param use the way kind of osm-route-details, or Valhalla's {@code use} in a version 1 document
   * @param roadClass the OpenStreetMap class of the road, when known
   * @return null when nothing says it: a main road, or a version 1 road, not caught up yet
   */
  public static @Nullable TrackTraffic of(@Nullable String use, @Nullable String roadClass) {
    if (roadClass != null) {
      switch (roadClass) {
        case "motorway", "trunk", "primary", "busway" -> {
          return HEAVY;
        }
        case "secondary" -> {
          return BUSY;
        }
        case "tertiary" -> {
          return MODERATE;
        }
        case "unclassified", "residential", "living_street", "service", "road" -> {
          return CALM;
        }
        default -> {
          // A class of a later release of the service: the kind of way may say enough
        }
      }
    }
    return switch (use) {
      case "minor_road", "cycleway", "path", "footway", "track", "steps" -> CALM;
      case "living_street", "service_road", "driveway", "alley", "parking_aisle" -> CALM;
      case "pedestrian", "sidewalk", "mountain_bike" -> CALM;
      case null, default -> null;
    };
  }
}
