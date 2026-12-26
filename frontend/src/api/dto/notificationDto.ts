import type { Instant } from './instant.ts'
import type { NotificationChange } from './notificationChange.ts'
import type { NotificationSubjectType } from './notificationSubjectType.ts'
import type { NotificationType } from './notificationType.ts'

/**
 * A notification in the current user's inbox
 */
export interface NotificationDto {
  /** Notification identifier */
  id: string
  /** What happened */
  type: NotificationType
  /** Whether it counts as read: opened by the user, or expired (see expired). False exactly for the rows unreadCount counts and unreadOnly lists */
  read: boolean
  /** Whether its rendezvous has passed — the start of the ride or trip it is about, for a reminder, an announcement, a change or a cancellation; never for a post, a comment, an invitation or a report. An expired notification is no longer counted as unread, whether or not it was opened: show it as read and toned down. Computed by the server at the time of the response */
  expired: boolean
  /** When it was created */
  createdAt: Instant
  /** Display name of whoever caused it, when someone did (a scheduled publication has no actor) */
  actorName?: string
  /** User ID (TSID) of the person who wrote the message, on a RIDE_UPDATED whose changes are MESSAGE only — what reporting or blocking them needs; absent on every other notification. Since 22.13.0 */
  actorId?: string
  /** Slug of the team it happened in */
  teamSlug: string
  /** Name of the team it happened in */
  teamName: string
  /** Kind of page the notification opens. TEAM on a RIDE_CANCELLED is a ride deleted or unpublished, whose page is gone: subjectName is still the ride's name, subjectSlug the team's; open the team's agenda */
  subjectType: NotificationSubjectType
  /** Slug of the ride, trip, post or route — of the team, for TEAM */
  subjectSlug: string
  /** Name of the ride, trip, post or route — of the team, for TEAM */
  subjectName: string
  /** Slug of the stage of the trip subjectSlug names whose thread the comment is on, for COMMENT_REPLY and COMMENT_ON_MY_PUBLICATION: open that stage rather than the trip. Absent for any other notification, and on those sent before 21.18.0 */
  stageSlug?: string
  /** Date of the ride or trip, publication date of a post. For a ride, the start of the recipient's own group when it concerns them: the group they are registered to (reminder, cancellation, change), joined (RIDE_JOINED) or lost (RIDE_GROUP_REMOVED); the ride's otherwise */
  subjectDateTime?: Instant
  /** IANA zone subjectDateTime reads in — the subject's own, as RideDto.timezone: a rendezvous, shown in it with a mention when the reader's differs. Present when subjectDateTime is, except on notifications sent before 10.20.0, which read in the reader's zone */
  subjectTimezone?: string
  /** A short quote: the comment, for COMMENT_REPLY and COMMENT_ON_MY_PUBLICATION; the name of the group joined, for RIDE_JOINED; the whole message, as plain text, for a RIDE_UPDATED whose changes are MESSAGE */
  excerpt?: string
  /** What changed, for RIDE_UPDATED. MESSAGE, always alone, is not a change: the person named by actorName wrote to the people registered, and excerpt is their text. On a TEAM_INVITATION about a request to join: JOIN_REQUESTED (actorName asks to join), JOIN_ACCEPTED or JOIN_DECLINED (the reader's request), always alone, since 23.3.0. Empty otherwise */
  changes: NotificationChange[]
}
