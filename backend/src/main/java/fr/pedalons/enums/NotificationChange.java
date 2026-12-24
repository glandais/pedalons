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
  ROUTE,
  /**
   * The route of a group was replaced by another one (NOTIF-31): told to the riders of that group,
   * so that they do not leave with the old GPX. Under the same switch as {@link #ROUTE}.
   */
  ROUTE_CHANGED,
  /**
   * Not an edit: a ride that was cancelled, unpublished or deleted is on again (NOTIF-32). Always
   * alone in the list, and told only to the registered riders who had heard it was off.
   */
  REINSTATED
}
