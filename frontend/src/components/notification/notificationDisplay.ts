import {
  IconAlarm,
  IconBike,
  IconCalendarCancel,
  IconCalendarCheck,
  IconCalendarTime,
  IconFlag,
  IconMessage,
  IconMessageCircle,
  IconMessageReply,
  IconNews,
  IconRoute,
  IconUserMinus,
  IconUserPlus,
  IconUsers,
  IconUsersPlus,
} from '@tabler/icons-react'
import { NotificationChange, NotificationSubjectType, NotificationType } from '@/api/dto'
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

/**
 * A message written to the people registered in a ride (docs/LEDGER_*.md NOTIF-33): a
 * `RIDE_UPDATED` by its type, whose only change is `MESSAGE`. Tested before any other variant.
 */
export function isRideMessage(notification: NotificationDto): boolean {
  return (
    notification.type === NotificationType.RIDE_UPDATED &&
    notification.changes.includes(NotificationChange.MESSAGE)
  )
}

/**
 * A ride that is back on after having been called off (docs/LEDGER_*.md NOTIF-32): a change of
 * `RIDE_UPDATED` by its type, but good news, which neither looks like a change nor like a
 * cancellation.
 */
export function isReinstatement(notification: NotificationDto): boolean {
  return (
    notification.type === NotificationType.RIDE_UPDATED &&
    notification.changes.includes(NotificationChange.REINSTATED)
  )
}

export type JoinChange = 'requested' | 'accepted' | 'declined'

/**
 * A request to join a team and its answer (docs/LEDGER_*.md API-341): a `TEAM_INVITATION` by its
 * type, told apart by its only change. `undefined` for an invitation.
 */
export function joinChange(notification: NotificationDto): JoinChange | undefined {
  if (notification.type !== NotificationType.TEAM_INVITATION) return undefined
  if (notification.changes.includes(NotificationChange.JOIN_REQUESTED)) return 'requested'
  if (notification.changes.includes(NotificationChange.JOIN_ACCEPTED)) return 'accepted'
  if (notification.changes.includes(NotificationChange.JOIN_DECLINED)) return 'declined'
  return undefined
}

const JOIN_ICONS: Record<JoinChange, TablerIcon> = {
  requested: IconUsersPlus,
  accepted: IconUsersPlus,
  declined: IconUsers,
}

const JOIN_COLORS: Record<JoinChange, string> = {
  requested: 'primary',
  accepted: 'success',
  declined: 'gray',
}

export function notificationIcon(notification: NotificationDto): TablerIcon {
  const join = joinChange(notification)
  if (join) return JOIN_ICONS[join]
  if (isRideMessage(notification)) return IconMessageCircle
  return isReinstatement(notification) ? IconCalendarCheck : TYPE_ICONS[notification.type]
}

export function notificationColor(notification: NotificationDto): string {
  const join = joinChange(notification)
  if (join) return JOIN_COLORS[join]
  if (isRideMessage(notification)) return 'primary'
  return isReinstatement(notification) ? 'success' : TYPE_COLORS[notification.type]
}

/**
 * The page a notification opens, from its `subjectType` — never from its `type`, so a new type on
 * an existing subject needs nothing here.
 */
export function notificationPath(notification: NotificationDto): string {
  const { teamSlug, subjectSlug, subjectType, stageSlug, type } = notification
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
    // A cancellation on a team is a ride deleted or unpublished, whose page is gone: the team's
    // agenda (docs/LEDGER_*.md NOTIF-32).
    // A request to join waits on the members page; its answer is read on the team's.
    case NotificationSubjectType.TEAM: {
      const join = joinChange(notification)
      if (join === 'requested') return paths.teamAdminMembers(teamSlug)
      if (join) return paths.team(teamSlug)
      return type === NotificationType.RIDE_CANCELLED ? paths.teamAgenda(teamSlug) : paths.teams()
    }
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
