package fr.pedalons.service.surface;

import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.domain.route.TrackSurfaceDocument.WayRange;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Segment;
import fr.pedalons.service.surface.SurfaceRanges.Range;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Adds the classes of the roads to a stored {@link TrackSurfaceDocument} made before
 * osm-route-details gave them (docs/LEDGER_*.md API-337, the backfill). Pure.
 *
 * <p>Only the road class of the ways changes: the surfaces, the straight pieces of the planner and
 * the bounds of the ways stay as they were, whatever the new answer says of them. The backfill asks
 * on the stored points, a poorer line than the one the document was made from.
 */
public final class RoadClasses {

  private RoadClasses() {}

  /**
   * @param answer the segments of the new answer, and its anchors on the stored track as it is now
   * @return {@code doc} with each road cut where its class changes, marked {@link
   *     TrackSurfaceDocument#ROAD_CLASSES_OK}
   */
  public static TrackSurfaceDocument fill(TrackSurfaceDocument doc, RouteSurfaceAnswer answer) {
    // The document's distances are on the length the track had when it was computed
    double length = answer.storedLength();
    double scale = length > 0 ? doc.distance() / length : 1;
    List<Range<String>> classes = new ArrayList<>(answer.segments().size());
    for (Segment s : answer.segments()) {
      double from =
          RouteDetailsSurfaces.toStored(s.fromM(), answer.answerM(), answer.storedM()) * scale;
      double to =
          RouteDetailsSurfaces.toStored(s.toM(), answer.answerM(), answer.storedM()) * scale;
      if (to > from && s.roadClass() != null) {
        classes.add(new Range<>(from, to, s.roadClass()));
      }
    }
    List<WayRange> ways = new ArrayList<>(doc.ways().size());
    for (WayRange way : doc.ways()) {
      if (!isRoad(way.use())) {
        ways.add(way);
        continue;
      }
      for (Range<String> piece : SurfaceRanges.within(classes, way.from(), way.to(), null)) {
        ways.add(
            new WayRange(
                piece.from(),
                piece.to(),
                way.use(),
                way.cycleLane(),
                way.structure(),
                way.matched(),
                way.surfaceClass(),
                way.detail(),
                piece.value()));
      }
    }
    return doc.withRoadClasses(ways, TrackSurfaceDocument.ROAD_CLASSES_OK);
  }

  /** A road of osm-route-details, or of Valhalla in a version 1 document. */
  private static boolean isRoad(@Nullable String use) {
    return switch (use) {
      case "major_road", "minor_road" -> true;
      case "road", "ramp", "turn_channel" -> true;
      case null, default -> false;
    };
  }
}
