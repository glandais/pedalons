package fr.pedalons.service.route.waypoint;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Which waypoints a track computation places (docs/LEDGER_*.md WEB-100, C3c): {@code drafts}, and
 * the ones the document being processed carries when {@code withDocumentWaypoints}.
 *
 * @param previousAxis the track the drafts were placed on, when they are the stored waypoints of a
 *     track being replaced and nobody said where they go on the new one; else null
 */
public record WaypointPlan(
    List<WaypointDraft> drafts, boolean withDocumentWaypoints, @Nullable TrackAxis previousAxis) {

  /** Only what the file carries: an import, or a drawing (which carries none). */
  public static final WaypointPlan FROM_DOCUMENT = new WaypointPlan(List.of(), true);

  public WaypointPlan(List<WaypointDraft> drafts, boolean withDocumentWaypoints) {
    this(drafts, withDocumentWaypoints, null);
  }

  /**
   * The drafts to place on {@code axis}. When it only extends the end of the previous track, each
   * keeps the distance it had: scaled with the length, a point of the way out would jump onto a way
   * back by the same road (docs/LEDGER_*.md API-334).
   */
  public List<WaypointDraft> draftsFor(TrackAxis axis) {
    if (previousAxis == null || !previousAxis.isStartOf(axis)) {
      return drafts;
    }
    return drafts.stream()
        .map(d ->
            new WaypointDraft(
                d.id(),
                d.lat(),
                d.lng(),
                d.name(),
                d.description(),
                d.type(),
                d.origin(),
                d.previousDistance(),
                null))
        .toList();
  }
}
