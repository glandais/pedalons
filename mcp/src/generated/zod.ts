import * as zod from 'zod'

/**
 * Get publications from all accessible teams (user's teams + public teams)
 * @summary List all publications
 */
export const listAllPublicationsQueryDatedDefault = false
export const listAllPublicationsQueryPageDefault = 0
export const listAllPublicationsQueryParticipatingDefault = false
export const listAllPublicationsQuerySizeDefault = 20

export const ListAllPublicationsQueryParams = zod.object({
  dated: zod
    .boolean()
    .default(listAllPublicationsQueryDatedDefault)
    .describe(
      'Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.'
    ),
  from: zod.string().optional().describe('Start date filter (ISO format)'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only publications from teams where the user has at least this role. Yields nothing for an anonymous visitor.'
    ),
  page: zod.int().default(listAllPublicationsQueryPageDefault).describe('Page number'),
  participating: zod
    .boolean()
    .default(listAllPublicationsQueryParticipatingDefault)
    .describe(
      'Only publications the current user is registered to (rides and trips). Yields nothing for an anonymous visitor.'
    ),
  search: zod.string().optional().describe('Search by name/markdown'),
  size: zod.int().default(listAllPublicationsQuerySizeDefault).describe('Page size'),
  sortDir: zod
    .enum(['ASC', 'DESC'])
    .optional()
    .describe(
      'Order of the publication date. Omitted, or DESC, is newest first (the feed); ASC is soonest first — what a window of upcoming outings needs, so a page keeps the nearest ones. Given, it overrides the order set by when, except with when=UPCOMING_FIRST or EARLIER, which ignore it.'
    ),
  status: zod
    .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
    .optional()
    .describe(
      'Only publications with this status. Narrows the visibility rules, never widens them.'
    ),
  to: zod.string().optional().describe('End date filter (ISO format)'),
  type: zod.enum(['RIDE', 'POST', 'TRIP']).optional().describe('Types'),
  updatedSince: zod
    .string()
    .optional()
    .describe(
      "Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless."
    ),
  view: zod
    .enum(['FULL', 'COMPACT'])
    .optional()
    .describe(
      "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte."
    ),
  when: zod
    .enum(['UPCOMING', 'PAST', 'UPCOMING_FIRST', 'EARLIER'])
    .optional()
    .describe(
      "Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first."
    ),
})

/**
 * Get paginated list of routes from all accessible teams (user's teams + public teams)
 * @summary List all routes
 */
export const listAllRoutesQueryExcludeDeletedDefault = false
export const listAllRoutesQueryPageDefault = 0
export const listAllRoutesQuerySizeDefault = 20

export const ListAllRoutesQueryParams = zod.object({
  excludeDeleted: zod
    .boolean()
    .default(listAllRoutesQueryExcludeDeletedDefault)
    .describe(
      "Leave out the soft-deleted routes, which a team administrator otherwise sees in the team's list. Meant for a picker: a deleted route cannot be put on a ride or a trip stage. Omitted or false, the previous behaviour."
    ),
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
  lastUsedExceptRide: zod
    .string()
    .optional()
    .describe(
      "Slug of a ride of the route's team left out of lastUsedAt and of the LAST_USED sort: the ride sheet asks for the routes it offers without the ride being filled in, whose own draft would otherwise give its own date. Every other ride still counts, drafts included. An unknown slug, or one of another team, changes nothing. Omitted, the previous behaviour."
    ),
  maxDistance: zod.number().optional().describe('Maximum distance in meters'),
  maxElevationGain: zod.number().optional().describe('Maximum elevation gain in meters'),
  minDistance: zod.number().optional().describe('Minimum distance in meters'),
  minElevationGain: zod.number().optional().describe('Minimum elevation gain in meters'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only routes from teams where the user has at least this role. Yields nothing for an anonymous visitor.'
    ),
  nearLat: zod.number().optional().describe('Latitude for proximity search'),
  nearLon: zod.number().optional().describe('Longitude for proximity search'),
  nearRadius: zod.number().optional().describe('Search radius in meters (default: 25000)'),
  nearType: zod
    .enum(['START', 'END', 'START_OR_END'])
    .optional()
    .describe('Search near START, END, or START_OR_END (default)'),
  page: zod.int().default(listAllRoutesQueryPageDefault).describe('Page number (0-indexed)'),
  search: zod.string().optional().describe('Search by name/markdown'),
  size: zod.int().default(listAllRoutesQuerySizeDefault).describe('Page size'),
  sortBy: zod
    .enum(['DISTANCE', 'ELEVATION_GAIN', 'HILLINESS', 'DATE_TIME', 'LAST_USED'])
    .optional()
    .describe(
      "Sort by field (DISTANCE, ELEVATION_GAIN, HILLINESS, DATE_TIME, LAST_USED — the last one on a team's list only, for its organisers and administrators and platform admins: 400 otherwise)"
    ),
  sortDir: zod.enum(['ASC', 'DESC']).optional().describe('Sort direction (ASC, DESC)'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
    ),
  updatedSince: zod
    .string()
    .optional()
    .describe(
      "Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless."
    ),
  view: zod
    .enum(['FULL', 'COMPACT'])
    .optional()
    .describe(
      "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte."
    ),
  windDirection: zod
    .enum([
      'NORTH',
      'NORTH_EAST',
      'EAST',
      'SOUTH_EAST',
      'SOUTH',
      'SOUTH_WEST',
      'WEST',
      'NORTH_WEST',
    ])
    .optional()
    .describe(
      'Only routes suited to a wind blowing from this sector (headwind out, tailwind home); see RouteDto.windDirection'
    ),
})

/**
 * Get a paginated list of public teams with optional search
 * @summary List public teams
 */
export const listTeamsQueryPageDefault = 0
export const listTeamsQuerySizeDefault = 20

export const ListTeamsQueryParams = zod.object({
  joinable: zod
    .boolean()
    .optional()
    .describe(
      'Keep only teams that accept a join request from any domain user (true), or only those that do not (false). Omitted keeps both. A filter on top of the visibility rules, never instead of them.'
    ),
  minRole: zod.enum(['MEMBER', 'ORGANIZER', 'ADMIN']).optional().describe('Minimum role in team'),
  page: zod.int().default(listTeamsQueryPageDefault).describe('Page number (0-indexed)'),
  search: zod.string().optional().describe('Search query to filter teams by name'),
  size: zod.int().default(listTeamsQuerySizeDefault).describe('Page size'),
  sortBy: zod
    .enum(['NAME', 'MEMBER_COUNT'])
    .optional()
    .describe(
      'Sort column (default: name ascending). MEMBER_COUNT orders by the memberCount the rows carry. The team id always ends the key, so the order is total.'
    ),
  sortDir: zod
    .enum(['ASC', 'DESC'])
    .optional()
    .describe('Sort direction when sortBy is set (default: DESC)'),
})

/**
 * Get detailed team information by URL slug
 * @summary Get team by slug
 */
export const GetTeamParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Paginated list of team members. Administrators always see it; so do organisers, who need a member list to designate a ride group's leader. Everyone else needs the team to have set enableMemberDirectory. What is returned is graded too: 'role' and 'joinedAt' are null unless the caller is an administrator or the directory is open, 'search' only matches an e-mail address for an administrator, and 'role' is refused with a 403 to a caller who does not get the roles.
 * @summary Get team members
 */
export const GetMembersParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getMembersQueryPageDefault = 0
export const getMembersQuerySizeDefault = 50

export const GetMembersQueryParams = zod.object({
  page: zod.int().default(getMembersQueryPageDefault).describe('Page number'),
  role: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Filter by role. Only for a caller who gets the roles (an administrator, or anyone once the directory is open): 403 otherwise.'
    ),
  search: zod
    .string()
    .optional()
    .describe('Search by display name. Also matches the e-mail address, for administrators only.'),
  size: zod.int().default(getMembersQuerySizeDefault).describe('Page size'),
  sortBy: zod
    .enum(['NAME', 'JOINED_AT'])
    .optional()
    .describe(
      'Order of the list, always ended by the membership id so pages never overlap. NAME is the display name, regardless of case. JOINED_AT is the join date; only for a caller who gets the join dates (an administrator, or anyone once the directory is open): 403 otherwise. Omitted, NAME.'
    ),
  sortDir: zod
    .enum(['ASC', 'DESC'])
    .optional()
    .describe(
      'Direction of sortBy. Omitted is ASC (A to Z) for NAME, and DESC (newest first) for JOINED_AT.'
    ),
})

/**
 * Get detailed post information including groups
 * @summary Get post details
 */
export const GetPostParams = zod.object({
  postSlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Get paginated list of publications for a team with optional filtering
 * @summary List publications
 */
export const ListPublicationsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listPublicationsQueryDatedDefault = false
export const listPublicationsQueryPageDefault = 0
export const listPublicationsQueryParticipatingDefault = false
export const listPublicationsQuerySizeDefault = 20
export const listPublicationsQueryWithFullGroupDefault = false
export const listPublicationsQueryWithoutRouteDefault = false

export const ListPublicationsQueryParams = zod.object({
  dated: zod
    .boolean()
    .default(listPublicationsQueryDatedDefault)
    .describe(
      'Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.'
    ),
  from: zod.string().optional().describe('Start date filter (ISO format)'),
  page: zod.int().default(listPublicationsQueryPageDefault).describe('Page number'),
  participating: zod
    .boolean()
    .default(listPublicationsQueryParticipatingDefault)
    .describe(
      'Only publications the current user is registered to (rides and trips). Yields nothing for an anonymous visitor.'
    ),
  search: zod.string().optional().describe('Search by name/markdown'),
  size: zod.int().default(listPublicationsQuerySizeDefault).describe('Page size'),
  sortDir: zod
    .enum(['ASC', 'DESC'])
    .optional()
    .describe(
      'Order of the publication date. Omitted, or DESC, is newest first (the feed); ASC is soonest first — what a window of upcoming outings needs, so a page keeps the nearest ones. Given, it overrides the order set by when, except with when=UPCOMING_FIRST or EARLIER, which ignore it.'
    ),
  status: zod
    .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
    .optional()
    .describe(
      'Only publications with this status. Narrows the visibility rules, never widens them.'
    ),
  tags: zod
    .array(zod.string())
    .optional()
    .describe(
      "Only the publications carrying at least one of these tags — ids (TSID) of the team's tags of kind 'type', comma-separated or repeated. Honoured with a 'type' only: the mixed feed has no tag filter and ignores it. Unknown ids are ignored; a filter left with no known id filters nothing."
    ),
  template: zod
    .string()
    .optional()
    .describe(
      "Only the rides created from this ride template — its id (TSID), RideDto.templateId: a team's programme of rides. Every other type of publication is left out, and so are the rides created before templates were remembered. An unknown id yields nothing."
    ),
  to: zod.string().optional().describe('End date filter (ISO format)'),
  type: zod.enum(['RIDE', 'POST', 'TRIP']).optional().describe('Type'),
  updatedSince: zod
    .string()
    .optional()
    .describe(
      "Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless."
    ),
  view: zod
    .enum(['FULL', 'COMPACT'])
    .optional()
    .describe(
      "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte."
    ),
  when: zod
    .enum(['UPCOMING', 'PAST', 'UPCOMING_FIRST', 'EARLIER'])
    .optional()
    .describe(
      "Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first."
    ),
  withFullGroup: zod
    .boolean()
    .default(listPublicationsQueryWithFullGroupDefault)
    .describe(
      'Only the rides with at least one group at capacity (maxParticipants reached), never a ride of a team that does not manage group sizes. Every other type of publication is left out.'
    ),
  withoutRoute: zod
    .boolean()
    .default(listPublicationsQueryWithoutRouteDefault)
    .describe(
      'Only the rides with at least one group still without a route (a route to come). Every other type of publication is left out.'
    ),
})

/**
 * Top-level comments with their replies. Passing neither page nor size returns the whole tree, as before this endpoint took parameters; passing either paginates the top-level comments. parentId switches to listing the replies of a single comment.
 * @summary List ride comments
 */
export const ListRideCommentsParams = zod.object({
  entitySlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ListRideCommentsQueryParams = zod.object({
  page: zod
    .int()
    .optional()
    .describe(
      'Page number (0-indexed). Omit both page and size to get the whole comment tree, as before this endpoint took parameters.'
    ),
  parentId: zod
    .string()
    .optional()
    .describe(
      'Load only the replies of this comment (TSID) instead of the top-level comments. Use it to expand one thread without re-reading the others.'
    ),
  size: zod.int().optional().describe('Page size, capped at 100 (default 20)'),
  sort: zod
    .enum(['ASC', 'DESC'])
    .optional()
    .describe('Sort by creation date: ASC (oldest first, default) or DESC'),
})

/**
 * Get detailed ride information including groups
 * @summary Get ride details
 */
export const GetRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 */
export const GetRideParticipantsParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRideParticipantsQueryPageDefault = 0
export const getRideParticipantsQuerySizeDefault = 50

export const GetRideParticipantsQueryParams = zod.object({
  groupId: zod
    .string()
    .optional()
    .describe('Only this group of the ride (TSID); every group when absent'),
  page: zod.int().default(getRideParticipantsQueryPageDefault).describe('Page number (0-based)'),
  search: zod.string().optional().describe('Search by display name'),
  size: zod.int().default(getRideParticipantsQuerySizeDefault).describe('Page size'),
})

/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 */
export const GetRideWeatherParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Get paginated list of routes for a team with optional filters and sorting
 * @summary List routes
 */
export const ListRoutesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listRoutesQueryExcludeDeletedDefault = false
export const listRoutesQueryPageDefault = 0
export const listRoutesQuerySizeDefault = 20

export const ListRoutesQueryParams = zod.object({
  excludeDeleted: zod
    .boolean()
    .default(listRoutesQueryExcludeDeletedDefault)
    .describe(
      "Leave out the soft-deleted routes, which a team administrator otherwise sees in the team's list. Meant for a picker: a deleted route cannot be put on a ride or a trip stage. Omitted or false, the previous behaviour."
    ),
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
  lastUsedExceptRide: zod
    .string()
    .optional()
    .describe(
      "Slug of a ride of the route's team left out of lastUsedAt and of the LAST_USED sort: the ride sheet asks for the routes it offers without the ride being filled in, whose own draft would otherwise give its own date. Every other ride still counts, drafts included. An unknown slug, or one of another team, changes nothing. Omitted, the previous behaviour."
    ),
  maxDistance: zod.number().optional().describe('Maximum distance in meters'),
  maxElevationGain: zod.number().optional().describe('Maximum elevation gain in meters'),
  minDistance: zod.number().optional().describe('Minimum distance in meters'),
  minElevationGain: zod.number().optional().describe('Minimum elevation gain in meters'),
  nearLat: zod.number().optional().describe('Latitude for proximity search'),
  nearLon: zod.number().optional().describe('Longitude for proximity search'),
  nearRadius: zod.number().optional().describe('Search radius in meters (default: 25000)'),
  nearType: zod
    .enum(['START', 'END', 'START_OR_END'])
    .optional()
    .describe('Search near START, END, or START_OR_END (default)'),
  page: zod.int().default(listRoutesQueryPageDefault).describe('Page number (0-indexed)'),
  search: zod.string().optional().describe('Search by name/markdown'),
  size: zod.int().default(listRoutesQuerySizeDefault).describe('Page size'),
  sortBy: zod
    .enum(['DISTANCE', 'ELEVATION_GAIN', 'HILLINESS', 'DATE_TIME', 'LAST_USED'])
    .optional()
    .describe(
      "Sort by field (DISTANCE, ELEVATION_GAIN, HILLINESS, DATE_TIME, LAST_USED — the last one on a team's list only, for its organisers and administrators and platform admins: 400 otherwise)"
    ),
  sortDir: zod.enum(['ASC', 'DESC']).optional().describe('Sort direction (ASC, DESC)'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
    ),
  tags: zod
    .array(zod.string())
    .optional()
    .describe(
      "Only the routes carrying at least one of these tags — ids (TSID) of the team's ROUTE tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing."
    ),
  updatedSince: zod
    .string()
    .optional()
    .describe(
      "Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless."
    ),
  view: zod
    .enum(['FULL', 'COMPACT'])
    .optional()
    .describe(
      "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte."
    ),
  windDirection: zod
    .enum([
      'NORTH',
      'NORTH_EAST',
      'EAST',
      'SOUTH_EAST',
      'SOUTH',
      'SOUTH_WEST',
      'WEST',
      'NORTH_WEST',
    ])
    .optional()
    .describe(
      'Only routes suited to a wind blowing from this sector (headwind out, tailwind home); see RouteDto.windDirection'
    ),
})

/**
 * Get detailed route information including GPS coordinates and statistics. The track is returned exactly as stored — already resampled and Douglas-Peucker-filtered at import, which lands it at roughly one point every 90 m. Every coordinate carries longitude, latitude, elevation and cumulative distance in meters, so a client can draw both the line and its elevation profile from this one payload.
 * @summary Get route details
 */
export const GetRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Get detailed trip information including stages and participants
 * @summary Get trip details
 */
export const GetTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 */
export const GetDepartureWeatherParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getDepartureWeatherQueryLatMin = -90
export const getDepartureWeatherQueryLatMax = 90

export const getDepartureWeatherQueryLonMin = -180
export const getDepartureWeatherQueryLonMax = 180

export const GetDepartureWeatherQueryParams = zod.object({
  at: zod.string().describe('The instant (ISO 8601)'),
  lat: zod
    .number()
    .min(getDepartureWeatherQueryLatMin)
    .max(getDepartureWeatherQueryLatMax)
    .describe('Latitude of the point'),
  lon: zod
    .number()
    .min(getDepartureWeatherQueryLonMin)
    .max(getDepartureWeatherQueryLonMax)
    .describe('Longitude of the point'),
})

/**
 * The rides and trips the current user is registered to, soonest first. Only publications the user may still see are returned: leaving a team removes its outings from this list.
 * @summary List my participations
 */
export const listMyParticipationsQueryPageDefault = 0
export const listMyParticipationsQuerySizeDefault = 20

export const ListMyParticipationsQueryParams = zod.object({
  from: zod.string().optional().describe('Start date filter (ISO format)'),
  page: zod.int().default(listMyParticipationsQueryPageDefault).describe('Page number'),
  size: zod.int().default(listMyParticipationsQuerySizeDefault).describe('Page size'),
  status: zod
    .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
    .optional()
    .describe('Only publications with this status'),
  to: zod.string().optional().describe('End date filter (ISO format)'),
  updatedSince: zod
    .string()
    .optional()
    .describe(
      "Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless."
    ),
  view: zod
    .enum(['FULL', 'COMPACT'])
    .optional()
    .describe(
      "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte."
    ),
})
