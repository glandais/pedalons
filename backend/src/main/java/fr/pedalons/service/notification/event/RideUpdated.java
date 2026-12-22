package fr.pedalons.service.notification.event;

import fr.pedalons.enums.NotificationType;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The date or meeting point of a published ride changed. Carries the state <em>before</em> the
 * change: the resolver compares it with the ride as it is by then, so an edit undone before the
 * dispatch notifies nobody, and several edits in a row notify once, of their net effect.
 *
 * <p>Keyed by the ride alone, and that key is only held while the event waits — see {@link
 * #coalescesWhilePending()}. The first edit's row wins the {@code ON CONFLICT DO NOTHING}, so the
 * state it carries is the one before the whole series. Each later edit is appended to the row as a
 * {@link FoldedEdit}, so that riders who saw a state in between are compared with it
 * (docs/LEDGER_*.md NOTIF-27).
 *
 * <p>{@code previousGroupStarts} is each group's start before the change, group id → instant: a
 * rider is told of a new time only when <em>their</em> group's start moved — the ride's own, when
 * the group leaves with it, else the group's own time (docs/LEDGER_*.md NOTIF-13). Null on an event
 * queued by a release that did not carry it: the resolver then compares the ride's date alone and
 * tells every registered rider, as it used to.
 *
 * <p>{@code previousRoutelessGroups} is the ids of the groups that had no route before the change:
 * those that have one by the dispatch are a route that arrived, told to their riders alone
 * (docs/LEDGER_*.md WEB-253). Null on an event queued by a release that did not carry it: no route
 * arrival is read.
 */
public record RideUpdated(
    long rideId,
    Instant previousDateTime,
    @Nullable Long previousStartPlaceId,
    @Nullable Map<Long, Instant> previousGroupStarts,
    @Nullable Set<Long> previousRoutelessGroups)
    implements NotificationEvent {

  /** Without the groups' routes: the shape this record had before WEB-253. */
  public RideUpdated(
      long rideId,
      Instant previousDateTime,
      @Nullable Long previousStartPlaceId,
      @Nullable Map<Long, Instant> previousGroupStarts) {
    this(rideId, previousDateTime, previousStartPlaceId, previousGroupStarts, null);
  }

  @Override
  public NotificationType type() {
    return NotificationType.RIDE_UPDATED;
  }

  @Override
  public String dedupKey() {
    return type().name() + ":" + rideId;
  }
}
