import type { ChangeEventDtoType } from './changeEventDtoType.ts'

/**
 * A change signal: what kind of object changed and how; read it again to see it
 */
export interface ChangeEventDto {
  /** Kind of object that changed */
  type: ChangeEventDtoType
  /** Slug of the owning team; null for a GPX preview (no team) */
  team?: string
  /** Slug of the object; null for a GPX preview (see id) */
  slug?: string
  /** API identifier of the object: the TSID for a route, ride or trip, the public UUID for a GPX preview */
  id: string
  /** What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED, WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0). Unknown values must be ignored. */
  natures: string[]
  /** The object's slug before this change, when the change gave it a new one (always with EDITED): a page open under the old address reads it again there, the server resolving the old slug */
  previousSlug?: string
}
