package fr.pedalons.service.notification.event;

import fr.pedalons.enums.NotificationType;
import java.time.Instant;

/**
 * A departure whose registered riders are reminded of it, the day before. {@code dateTime} is that
 * departure, a group's start (docs/LEDGER_*.md API-343). Keyed by the ride <em>and</em> the
 * departure: a group moved to another time earns a reminder of its own, and the resolver drops the
 * one at which no group of the ride leaves any more.
 */
public record RideReminder(long rideId, Instant dateTime) implements NotificationEvent {

  @Override
  public NotificationType type() {
    return NotificationType.RIDE_REMINDER;
  }

  @Override
  public String dedupKey() {
    return type().name() + ":" + rideId + ":" + dateTime.getEpochSecond();
  }
}
