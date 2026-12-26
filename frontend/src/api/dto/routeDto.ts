import type { ContentPermissionsDto } from './contentPermissionsDto.ts'
import type { ElevationState } from './elevationState.ts'
import type { Instant } from './instant.ts'
import type { MediaDto } from './mediaDto.ts'
import type { RouteDtoEnd } from './routeDtoEnd.ts'
import type { RouteDtoStart } from './routeDtoStart.ts'
import type { RouteGpsSyncStatusDto } from './routeGpsSyncStatusDto.ts'
import type { RouteLineageDto } from './routeLineageDto.ts'
import type { SurfaceType } from './surfaceType.ts'
import type { TagDto } from './tagDto.ts'
import type { TeamPublicationDto } from './teamPublicationDto.ts'
import type { TrackExtentDto } from './trackExtentDto.ts'
import type { Visibility } from './visibility.ts'
import type { WindDirection } from './windDirection.ts'

/**
 * Route summary data
 */
export interface RouteDto {
  /** Route ID (TSID) */
  id: string
  /** Route slug */
  slug: string
  /** Team */
  team: TeamPublicationDto
  /** Route name */
  name: string
  /** Route description */
  media: MediaDto
  /** Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter. */
  excerpt?: string
  /** URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailUrl?: string
  /** Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn. */
  thumbnailExtent?: TrackExtentDto
  /** Distance in meters */
  distance: number
  /** Total elevation gain in meters */
  elevationGain: number
  /** Total elevation loss in meters */
  elevationLoss: number
  /** Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed. */
  elevationState: ElevationState
  /** Surface type */
  surfaceType: SurfaceType
  /** Whether the route is public */
  visibility: Visibility
  /** Creation timestamp */
  createdAt: Instant
  /** Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it. */
  updatedAt: Instant
  /** Whether the route is soft-deleted */
  deleted: boolean
  /** Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero. */
  commentCount?: number
  /** The team's ROUTE tags the route carries, sorted by label. Empty when it carries none. */
  tags: TagDto[]
  /** Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update). */
  gpsSyncStatuses?: RouteGpsSyncStatusDto[]
  /** What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does. */
  permissions: ContentPermissionsDto
  /** First point of the route */
  start?: RouteDtoStart
  /** Last point of the route */
  end?: RouteDtoEnd
  /** The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points) */
  windDirection?: WindDirection
  /** When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses. */
  lastUsedAt?: Instant
  /** The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route). */
  derivedFrom?: RouteLineageDto
  /** ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route). */
  createdForRideId?: string
  /** ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both. */
  createdForTripId?: string
}
