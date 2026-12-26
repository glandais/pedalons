import type { Instant } from './instant.ts'
import type { LocalTime } from './localTime.ts'
import type { Practice } from './practice.ts'
import type { PublicUserDto } from './publicUserDto.ts'
import type { RollCallWindowDto } from './rollCallWindowDto.ts'
import type { RouteGpsSyncStatusDto } from './routeGpsSyncStatusDto.ts'
import type { TrackExtentDto } from './trackExtentDto.ts'

/**
 * Ride group information
 */
export interface RideGroupDto {
  /** Group ID (TSID) */
  id: string
  /** Group name */
  name: string
  /** Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time. */
  time?: LocalTime
  /** When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own. */
  startAt: Instant
  /** Route slug */
  routeSlug?: string
  /** Average speed in km/h */
  averageSpeed?: number
  /** Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity). */
  maxParticipants?: number
  /** Current number of participants */
  countParticipants: number
  /** The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays. */
  participants: PublicUserDto[]
  /** Sort order */
  sortOrder: number
  /** Whether the current user is registered in THIS group. False if anonymous. */
  registered: boolean
  /** Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes. */
  full: boolean
  /** Distance in meters of the group route, if it has one */
  distance?: number
  /** Total elevation gain in meters of the group route, if it has one */
  elevationGain?: number
  /** The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader). */
  leader?: PublicUserDto
  /** Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailLightUrl?: string
  /** Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailDarkUrl?: string
  /** The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailUrl?: string
  /** Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture. */
  thumbnailExtent?: TrackExtentDto
  /** Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route. */
  gpsSyncStatuses?: RouteGpsSyncStatusDto[]
  /** When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime. */
  estimatedArrival?: Instant
  /** Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is. */
  estimatedDurationMinutes?: number
  /** What the group rides, when the organiser said so; absent otherwise. */
  practice?: Practice
  /** When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0 */
  rollCall?: RollCallWindowDto
}
