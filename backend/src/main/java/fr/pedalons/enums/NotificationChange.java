package fr.pedalons.enums;

/**
 * What a {@link NotificationType#RIDE_UPDATED} says changed, or what a {@link
 * NotificationType#TEAM_INVITATION} says of a request to join.
 */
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
  REINSTATED,
  /**
   * Not an edit either: a short message written to the registered riders (docs/LEDGER_*.md
   * NOTIF-33), its text in the notification's {@code excerpt}. Always alone in the list, and never
   * derived from a diff. A value of this enum rather than a new {@link NotificationType}, which a
   * release still in service during a rolling deploy could not read at all.
   */
  MESSAGE,
  /**
   * On a {@link NotificationType#TEAM_INVITATION}: someone asks to join the team, told to its
   * administrators (docs/LEDGER_*.md API-341). Like the two below, always alone in the list, and a
   * value of this enum rather than a new type, which a release still in service during a rolling
   * deploy could not read at all.
   */
  JOIN_REQUESTED,
  /** The reader's request to join was accepted. */
  JOIN_ACCEPTED,
  /** The reader's request to join was declined. */
  JOIN_DECLINED;

  /** Whether this one speaks of a request to join a team. */
  public boolean isJoinRequest() {
    return this == JOIN_REQUESTED || this == JOIN_ACCEPTED || this == JOIN_DECLINED;
  }
}
