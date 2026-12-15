import type { Hilliness } from './hilliness.ts'
import type { ListViewMode } from './listViewMode.ts'
import type { NearType } from './nearType.ts'
import type { RouteSortBy } from './routeSortBy.ts'
import type { SortDirection } from './sortDirection.ts'
import type { SurfaceType } from './surfaceType.ts'
import type { WindDirection } from './windDirection.ts'

export type ListRoutesParams = {
  /** Leave out the soft-deleted routes, which a team administrator otherwise sees in the team's list. Meant for a picker: a deleted route cannot be put on a ride or a trip stage. Omitted or false, the previous behaviour. */
  excludeDeleted?: boolean
  /** Hilliness preset (FLAT, HILLY, MOUNTAINOUS) */
  hilliness?: Hilliness
  /** Slug of a ride of the route's team left out of lastUsedAt and of the LAST_USED sort: the ride sheet asks for the routes it offers without the ride being filled in, whose own draft would otherwise give its own date. Every other ride still counts, drafts included. An unknown slug, or one of another team, changes nothing. Omitted, the previous behaviour. */
  lastUsedExceptRide?: string
  /** Maximum distance in meters */
  maxDistance?: number
  /** Maximum elevation gain in meters */
  maxElevationGain?: number
  /** Minimum distance in meters */
  minDistance?: number
  /** Minimum elevation gain in meters */
  minElevationGain?: number
  /** Latitude for proximity search */
  nearLat?: number
  /** Longitude for proximity search */
  nearLon?: number
  /** Search radius in meters (default: 25000) */
  nearRadius?: number
  /** Search near START, END, or START_OR_END (default) */
  nearType?: NearType
  /** Page number (0-indexed) */
  page?: number
  /** Search by name/markdown */
  search?: string
  /** Page size */
  size?: number
  /** Sort by field (DISTANCE, ELEVATION_GAIN, HILLINESS, DATE_TIME, LAST_USED — the last one on a team's list only, for its organisers and administrators and platform admins: 400 otherwise) */
  sortBy?: RouteSortBy
  /** Sort direction (ASC, DESC) */
  sortDir?: SortDirection
  /** Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED) */
  surfaceType?: SurfaceType[]
  /** Only the routes carrying at least one of these tags — ids (TSID) of the team's ROUTE tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing. */
  tags?: string[]
  /** Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless. */
  updatedSince?: string
  /** How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte. */
  view?: ListViewMode
  /** Only routes suited to a wind blowing from this sector (headwind out, tailwind home); see RouteDto.windDirection */
  windDirection?: WindDirection
}
