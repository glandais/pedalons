package fr.pedalons.service.notification.event;

import fr.pedalons.enums.NotificationType;
import org.jspecify.annotations.Nullable;

/**
 * A ride was called off; its registered riders are told. Either cancelled ({@code withdrawal} null)
 * or withdrawn from members' sight — deleted or put back to draft (docs/LEDGER_*.md NOTIF-32).
 *
 * <p>A withdrawal has a key of its own, held only while the event waits: a ride unpublished,
 * republished and then cancelled still tells its riders, and so does a second withdrawal, while two
 * in quick succession make one. The key of a cancellation is unchanged.
 *
 * <p>{@code withdrawal} is absent from an event queued by an older release, and ignored by one: it
 * then reads a cancellation of a ride that is not cancelled, and skips it.
 */
public record RideCancelled(long rideId, @Nullable Withdrawal withdrawal)
    implements NotificationEvent {

  public enum Withdrawal {
    DELETED,
    UNPUBLISHED
  }

  /** A true cancellation. */
  public RideCancelled(long rideId) {
    this(rideId, null);
  }

  @Override
  public NotificationType type() {
    return NotificationType.RIDE_CANCELLED;
  }

  @Override
  public String dedupKey() {
    String key = type().name() + ":" + rideId;
    return withdrawal == null ? key : key + ":" + withdrawal.name();
  }

  @Override
  public boolean coalescesWhilePending() {
    return withdrawal != null;
  }
}
