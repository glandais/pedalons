import type { EventDateTime } from './eventDateTime.ts'
import type { GroupRequest } from './groupRequest.ts'
import type { MediaDto } from './mediaDto.ts'
import type { Status } from './status.ts'
import type { Visibility } from './visibility.ts'

/**
 * Ride request
 */
export interface RideRequest {
  /**
   * Ride name
   * @minLength 3
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** Ride media */
  media: MediaDto
  /** Ride date/time: a wall time without offset, read in the ride's zone (start place, else the first route of its groups, else team). */
  dateTime: EventDateTime
  /** Ride status */
  status: Status
  /** Visibility level */
  visibility: Visibility
  /** Start place ID (TSID) */
  startPlaceId?: string
  /** End place ID (TSID) */
  endPlaceId?: string
  /** Publication time (for scheduled publishing), a wall time in the ride's zone like dateTime. */
  publishAt?: EventDateTime
  /** Ride groups to create */
  groups: GroupRequest[]
  /** IDs (TSID) of the team's RIDE tags the ride carries, replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update. */
  tagIds?: string[]
  /** ID (TSID) of the team's template the ride is created from. On a creation, raises the template's nextNumber by one when it has one. On an update, attaches the ride to that template when it is not already (same nextNumber raise); omitted, it never detaches. Ignored when the template no longer exists or is another team's. */
  templateId?: string
  /** When the ride is not TEAM and uses TEAM routes (its groups'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before. */
  alignVisibility?: boolean
  /** The RideDto.version the caller last read. On an update, when it is no longer the ride's (someone saved it since, or a scheduled publication ran), the save is refused with 409 RIDE_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation. */
  expectedVersion?: number
  /**
   * Routes the caller made for this ride from the ride sheet. Each one that one of this request's groups names, that was created by the caller and that is made for no ride yet is marked as made for this ride (RouteDto.createdForRideId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50.
   * @maxItems 50
   * @items.maxLength 200
   * @items.pattern \S
   */
  createdRouteSlugs?: string[]
}
