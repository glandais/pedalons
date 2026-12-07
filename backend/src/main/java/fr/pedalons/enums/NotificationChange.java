package fr.pedalons.enums;

/** What a {@link NotificationType#RIDE_UPDATED} says changed. */
public enum NotificationChange {
  /** The ride's date or start time. */
  DATE_TIME,
  /** The ride's meeting point. */
  START_PLACE,
  /**
   * A route arrived for a group that had none (WEB-253). Emitted only while {@code
   * pedalons.notifications.route-change.enabled} is on, the default (docs/LEDGER_*.md API-247).
   */
  ROUTE
}
