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
 *
 * <p>{@code previousGroupRoutes} is group id → route id for the groups that had a route before the
 * change: one that has <em>another</em> route by the dispatch had it replaced, told to its riders
 * alone (docs/LEDGER_*.md NOTIF-31). Null on an event queued by a release that did not carry it: no
 * replacement is read.
 *
 * <p>{@code reinstated} marks another piece of news under the same type: a ride that was called off —
 * cancelled, unpublished or deleted — is published again, told to the registered riders who had heard
 * it was off (docs/LEDGER_*.md NOTIF-32). No new {@link NotificationType}: the previous release could
 * not read it. It has a key of its own, so that it never folds with an edit, and carries the ride as it
 * is: a release that ignores the marker finds no change and skips the event.
 */
public record RideUpdated(
    long rideId,
    Instant previousDateTime,
    @Nullable Long previousStartPlaceId,
    @Nullable Map<Long, Instant> previousGroupStarts,
    @Nullable Set<Long> previousRoutelessGroups,
    @Nullable Map<Long, Long> previousGroupRoutes,
    @Nullable Boolean reinstated,
    @Nullable Long messageId)
    implements NotificationEvent {

  /**
   * A message to the registered riders (docs/LEDGER_*.md NOTIF-33): its own key, so two messages
   * never fold into one, nor into a waiting edit. The text is never here — a payload may end up in
   * an exception message — but in the event's {@code excerpt}. Never queued: the request that sends
   * a message fans it out, so that a release without it never claims one and drops it.
   */
  public static RideUpdated message(
      long rideId, Instant dateTime, @Nullable Long startPlaceId, long messageId) {
    return new RideUpdated(rideId, dateTime, startPlaceId, null, null, null, null, messageId);
  }

  /** Everything but a message: the shape this record had before NOTIF-33. */
  public RideUpdated(
      long rideId,
      Instant previousDateTime,
      @Nullable Long previousStartPlaceId,
      @Nullable Map<Long, Instant> previousGroupStarts,
      @Nullable Set<Long> previousRoutelessGroups,
      @Nullable Map<Long, Long> previousGroupRoutes,
      @Nullable Boolean reinstated) {
    this(
        rideId,
        previousDateTime,
        previousStartPlaceId,
        previousGroupStarts,
        previousRoutelessGroups,
        previousGroupRoutes,
        reinstated,
        null);
  }

  /** The ride is back on; {@code dateTime} and {@code startPlaceId} are the current ones. */
  public static RideUpdated backOn(long rideId, Instant dateTime, @Nullable Long startPlaceId) {
    return new RideUpdated(rideId, dateTime, startPlaceId, null, null, null, true);
  }

  /** An edit: the shape this record had before NOTIF-32. */
  public RideUpdated(
      long rideId,
      Instant previousDateTime,
      @Nullable Long previousStartPlaceId,
      @Nullable Map<Long, Instant> previousGroupStarts,
      @Nullable Set<Long> previousRoutelessGroups,
      @Nullable Map<Long, Long> previousGroupRoutes) {
    this(
        rideId,
        previousDateTime,
        previousStartPlaceId,
        previousGroupStarts,
        previousRoutelessGroups,
        previousGroupRoutes,
        null);
  }

  /** Without the replaced routes: the shape this record had before NOTIF-31. */
  public RideUpdated(
      long rideId,
      Instant previousDateTime,
      @Nullable Long previousStartPlaceId,
      @Nullable Map<Long, Instant> previousGroupStarts,
      @Nullable Set<Long> previousRoutelessGroups) {
    this(
        rideId,
        previousDateTime,
        previousStartPlaceId,
        previousGroupStarts,
        previousRoutelessGroups,
        null);
  }

  /** Without the groups' routes: the shape this record had before WEB-253. */
  public RideUpdated(
      long rideId,
      Instant previousDateTime,
      @Nullable Long previousStartPlaceId,
      @Nullable Map<Long, Instant> previousGroupStarts) {
    this(
        rideId,
        previousDateTime,
        previousStartPlaceId,
        previousGroupStarts,
        null,
        null,
        null,
        null);
  }

  @Override
  public NotificationType type() {
    return NotificationType.RIDE_UPDATED;
  }

  @Override
  public String dedupKey() {
    String key = type().name() + ":" + rideId;
    if (messageId != null) {
      return key + ":MESSAGE:" + messageId;
    }
    return Boolean.TRUE.equals(reinstated) ? key + ":REINSTATED" : key;
  }

  @Override
  public boolean coalescesWhilePending() {
    return messageId == null && type().coalescesWhilePending();
  }
}
