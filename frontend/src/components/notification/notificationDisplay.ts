import {
  IconAlarm,
  IconBike,
  IconCalendarCancel,
  IconCalendarTime,
  IconFlag,
  IconMessage,
  IconMessageReply,
  IconNews,
  IconRoute,
  IconUserMinus,
  IconUserPlus,
  IconUsersPlus,
} from '@tabler/icons-react'
import { NotificationSubjectType, NotificationType } from '@/api/dto'
import type { NotificationDto } from '@/api/dto'
import { paths } from '@/config/paths'

/**
 * How a notification looks and where it leads.
 *
 * The API deliberately carries **no rendered text** (see
 * `docs/plans/archive/2026-09-18-notifications.md` §3): a notification is a type plus structured fields,
 * and the client words it in the reader's own language. So this module — not the server — owns the
 * wording key, the icon and the destination, exactly as `ErrorCode` is worded client-side.
 */

/** What `@tabler/icons-react` actually exports — a forwardRef component, not a plain function. */
type TablerIcon = typeof IconBike

/** Icon per type. Cancellations read as cancellations at a glance, whatever the subject. */
const TYPE_ICONS: Record<NotificationType, TablerIcon> = {
  [NotificationType.RIDE_PUBLISHED]: IconBike,
  [NotificationType.RIDE_CANCELLED]: IconCalendarCancel,
  [NotificationType.TRIP_PUBLISHED]: IconRoute,
  [NotificationType.TRIP_CANCELLED]: IconCalendarCancel,
  [NotificationType.POST_PUBLISHED]: IconNews,
  [NotificationType.COMMENT_REPLY]: IconMessageReply,
  [NotificationType.RIDE_REMINDER]: IconAlarm,
  [NotificationType.RIDE_UPDATED]: IconCalendarTime,
  [NotificationType.RIDE_GROUP_REMOVED]: IconUserMinus,
  [NotificationType.RIDE_JOINED]: IconUserPlus,
  [NotificationType.COMMENT_ON_MY_PUBLICATION]: IconMessage,
  [NotificationType.TEAM_INVITATION]: IconUsersPlus,
  [NotificationType.CONTENT_REPORTED]: IconFlag,
}

/**
 * Mantine palette *name*, never a hex — the theme resolves it per colour scheme. A change to a ride
 * you joined is a caution (`warning`, docs/BRANDING.md), not a cancellation.
 */
const TYPE_COLORS: Record<NotificationType, string> = {
  [NotificationType.RIDE_PUBLISHED]: 'primary',
  [NotificationType.RIDE_CANCELLED]: 'danger',
  [NotificationType.TRIP_PUBLISHED]: 'primary',
  [NotificationType.TRIP_CANCELLED]: 'danger',
  [NotificationType.POST_PUBLISHED]: 'primary',
  [NotificationType.COMMENT_REPLY]: 'primary',
  [NotificationType.RIDE_REMINDER]: 'primary',
  [NotificationType.RIDE_UPDATED]: 'warning',
  // The rider no longer rides: as weighty as a cancellation.
  [NotificationType.RIDE_GROUP_REMOVED]: 'danger',
  [NotificationType.RIDE_JOINED]: 'primary',
  [NotificationType.COMMENT_ON_MY_PUBLICATION]: 'primary',
  [NotificationType.TEAM_INVITATION]: 'primary',
  // A report waits for a moderator's decision: a caution, not a failure.
  [NotificationType.CONTENT_REPORTED]: 'warning',
}

export function notificationIcon(type: NotificationType): TablerIcon {
  return TYPE_ICONS[type]
}

export function notificationColor(type: NotificationType): string {
  return TYPE_COLORS[type]
}

/**
 * The page a notification opens, from its `subjectType` — never from its `type`, so a new type on
 * an existing subject needs nothing here.
 */
export function notificationPath(notification: NotificationDto): string {
  const { teamSlug, subjectSlug, subjectType, stageSlug } = notification
  switch (subjectType) {
    case NotificationSubjectType.RIDE:
      return paths.ride(teamSlug, subjectSlug)
    case NotificationSubjectType.TRIP:
      // A comment on a stage is in that stage's own thread, which the trip's view does not show
      // (docs/LEDGER_*.md MOB-273).
      return stageSlug
        ? paths.stage(teamSlug, subjectSlug, stageSlug)
        : paths.trip(teamSlug, subjectSlug)
    case NotificationSubjectType.POST:
      return paths.post(teamSlug, subjectSlug)
    case NotificationSubjectType.ROUTE:
      return paths.route(teamSlug, subjectSlug)
    // An invitation: the team list is where `PendingInvitationsBanner` lets it be accepted — the
    // team's own page would be one the invitee may not be allowed to see yet.
    case NotificationSubjectType.TEAM:
      return paths.teams()
    // A report: the team's moderation queue, which a platform admin can open too. `subjectSlug`
    // is the team's slug here, same as `teamSlug`.
    case NotificationSubjectType.REPORT:
      return paths.teamAdminReports(teamSlug)
  }
}

/**
 * Whether it still waits for the reader: neither opened nor past its rendezvous. The server already
 * sends `read: true` for an expired notification (contract 16.22.0, docs/LEDGER_*.md NOTIF-15); the
 * client reads `expired` too rather than trust that alone, and never recomputes the expiry from its
 * own clock (docs/LEDGER_*.md NOTIF-17).
 */
export function isUnread(notification: NotificationDto): boolean {
  return !notification.read && !notification.expired
}
