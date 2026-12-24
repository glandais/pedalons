import type { RideTemplateGroupRequest } from './rideTemplateGroupRequest.ts'
import type { Status } from './status.ts'
import type { Visibility } from './visibility.ts'

/**
 * Ride template request
 */
export interface RideTemplateRequest {
  /**
   * Template name
   * @minLength 1
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /**
   * Template description (markdown)
   * @maxLength 100000
   */
  markdown: string
  /** Visibility level */
  visibility: Visibility
  /** Default status for rides created from this template */
  status: Status
  /** Template groups */
  groups: RideTemplateGroupRequest[]
  /** IDs (TSID) of the team's RIDE tags the template carries (copied onto the rides created from it), replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update. */
  tagIds?: string[]
  /**
   * The number the next ride created from this template takes: a client titles it « name #nextNumber » and the creation of that ride (RideRequest.templateId) raises it by one. Null: the template numbers nothing.
   * @minimum 0
   */
  nextNumber?: number
  /** Start place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it). */
  startPlaceId?: string
  /** End place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it). */
  endPlaceId?: string
  /** When the template is not TEAM and a group names a TEAM route (routeSlug), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused. A route the request does not name is never raised nor refused. */
  alignVisibility?: boolean
}
