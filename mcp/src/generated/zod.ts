import * as zod from 'zod'

/**
 * Returns the place whose id a search result carried, with lat and lon always set. Call it only for the result the user picked, never for every suggestion: each call is billed by the provider. The id is a query parameter because it contains ':'. An id that is not shaped like a provider id, or that the provider does not know, is a 404 (NOT_FOUND); a provider failure or spent quota is a 503 (GEOCODING_UNAVAILABLE) — the client should then let the user search and pick again, or leave the position empty. Past the daily geocoder budget of the caller (2000 credits a UTC day, a place costing 20 and a search 1) it is a 429 (GEOCODING_DAILY_LIMIT_REACHED) with a Retry-After up to the next UTC day: picking again is refused until then, so the client should say so and let the user leave the position empty.
 * @summary Resolve the position of a picked place
 */
export const ResolvePlaceQueryParams = zod.object({
  id: zod.string().describe('The id of a search result, e.g. whosonfirst:locality:101750851'),
})

/**
 * Returns at most 5 places matching the query, or an empty list when the query is shorter than 3 characters or longer than 200 characters, when the caller's daily geocoder budget is spent (2000 credits a UTC day, shared with GET /api/geocode/place, which costs 20 where a search costs 1), or when the provider is unreachable: never an error. A result's lat and lon are null when the provider gave no position for it (the usual case): once the user picks it, resolve its position with GET /api/geocode/place?id=. Never resolve every suggestion: each resolution is billed. Results come from the Stadia Maps geocoder: a client displaying them must credit 'Stadia Maps, © OpenStreetMap contributors & others'.
 * @summary Search places by name
 */
export const SearchPlacesQueryParams = zod.object({
  q: zod.string().optional(),
})

/**
 * The current user's notifications, newest first. Each carries a type and structured fields, not rendered text: the client words it in its own language.
 * @summary List my notifications
 */
export const listMyNotificationsQueryPageDefault = 0
export const listMyNotificationsQuerySizeDefault = 20
export const listMyNotificationsQueryUnreadOnlyDefault = false

export const ListMyNotificationsQueryParams = zod.object({
  page: zod.int().default(listMyNotificationsQueryPageDefault).describe('Page number (0-indexed)'),
  size: zod.int().default(listMyNotificationsQuerySizeDefault).describe('Page size (max 200)'),
  unreadOnly: zod
    .boolean()
    .default(listMyNotificationsQueryUnreadOnlyDefault)
    .describe('Only unread notifications'),
})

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
 * Get all places for a team
 * @summary List places
 */
export const ListPlacesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listPlacesQueryFilterEndDefault = false
export const listPlacesQueryFilterStartDefault = false
export const listPlacesQueryPageDefault = 0
export const listPlacesQuerySizeDefault = 50

export const ListPlacesQueryParams = zod.object({
  filterEnd: zod
    .boolean()
    .default(listPlacesQueryFilterEndDefault)
    .describe('Filter to end places only'),
  filterStart: zod
    .boolean()
    .default(listPlacesQueryFilterStartDefault)
    .describe('Filter to start places only'),
  page: zod.int().default(listPlacesQueryPageDefault).describe('Page number'),
  search: zod.string().optional().describe('Search by name or address'),
  size: zod.int().default(listPlacesQuerySizeDefault).describe('Page size'),
})

/**
 * Create a new place for the team
 * @summary Create place
 */
export const CreatePlaceParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createPlaceBodyNameMin = 1
export const createPlaceBodyNameMax = 200

export const createPlaceBodyNameRegExp = new RegExp('\\S')
export const createPlaceBodyAddressMin = 3
export const createPlaceBodyAddressMax = 200

export const createPlaceBodyLinkMin = 3
export const createPlaceBodyLinkMax = 200

export const createPlaceBodyNotesMax = 2000

export const CreatePlaceBody = zod
  .object({
    name: zod
      .string()
      .min(createPlaceBodyNameMin)
      .max(createPlaceBodyNameMax)
      .regex(createPlaceBodyNameRegExp)
      .describe('Place name'),
    address: zod
      .string()
      .min(createPlaceBodyAddressMin)
      .max(createPlaceBodyAddressMax)
      .optional()
      .describe('Address'),
    link: zod
      .string()
      .min(createPlaceBodyLinkMin)
      .max(createPlaceBodyLinkMax)
      .optional()
      .describe('External link (e.g., Google Maps URL)'),
    startPlace: zod.boolean().describe('Can be used as ride start point'),
    endPlace: zod.boolean().describe('Can be used as ride end point'),
    geometry: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Geographic coordinates [longitude, latitude]'),
    notes: zod
      .string()
      .max(createPlaceBodyNotesMax)
      .optional()
      .describe(
        'Internal notes (gate code, contact, parking...), organizers and admins only. Absent leaves the stored notes unchanged; blank (empty string) clears them.'
      ),
  })
  .describe('Place create/update request')

/**
 * Create a new post with optional groups
 * @summary Create post
 */
export const CreatePostParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createPostBodyNameMin = 1
export const createPostBodyNameMax = 200

export const createPostBodyNameRegExp = new RegExp('\\S')
export const createPostBodyMediaMarkdownMax = 100000

export const CreatePostBody = zod
  .object({
    name: zod
      .string()
      .min(createPostBodyNameMin)
      .max(createPostBodyNameMax)
      .regex(createPostBodyNameRegExp)
      .describe('Post name'),
    media: zod
      .object({
        markdown: zod.string().max(createPostBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Post description'),
    dateTime: zod
      .string()
      .describe("Post date/time: a wall time without offset, read in the team's zone."),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Post status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the team's zone like dateTime."
      ),
    signedAsTeam: zod
      .boolean()
      .optional()
      .describe(
        "Sign the post as the team rather than as its author. Omitted: on creation, the team's postsAsTeamByDefault; on an update, left as it is."
      ),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's POST tags the post carries, replacing the whole set — at most 10, each a tag of this team and of kind POST, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
  })
  .describe('Post request')

/**
 * Top-level comments with their replies. Passing neither page nor size returns the whole tree, as before this endpoint took parameters; passing either paginates the top-level comments. parentId switches to listing the replies of a single comment.
 * @summary List post comments
 */
export const ListPostCommentsParams = zod.object({
  entitySlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ListPostCommentsQueryParams = zod.object({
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
 * @summary Create post comment
 */
export const CreatePostCommentParams = zod.object({
  entitySlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createPostCommentBodyContentMax = 5000

export const createPostCommentBodyContentRegExp = new RegExp('\\S')

export const CreatePostCommentBody = zod
  .object({
    content: zod
      .string()
      .max(createPostCommentBodyContentMax)
      .regex(createPostCommentBodyContentRegExp)
      .describe('Comment content'),
    parentId: zod.string().optional().describe('Parent comment ID for replies (optional)'),
  })
  .describe('Comment creation request')

/**
 * Update post information. Requires organizer permissions.
 * @summary Update post
 */
export const UpdatePostParams = zod.object({
  postSlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const updatePostBodyNameMin = 1
export const updatePostBodyNameMax = 200

export const updatePostBodyNameRegExp = new RegExp('\\S')
export const updatePostBodyMediaMarkdownMax = 100000

export const UpdatePostBody = zod
  .object({
    name: zod
      .string()
      .min(updatePostBodyNameMin)
      .max(updatePostBodyNameMax)
      .regex(updatePostBodyNameRegExp)
      .describe('Post name'),
    media: zod
      .object({
        markdown: zod.string().max(updatePostBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Post description'),
    dateTime: zod
      .string()
      .describe("Post date/time: a wall time without offset, read in the team's zone."),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Post status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the team's zone like dateTime."
      ),
    signedAsTeam: zod
      .boolean()
      .optional()
      .describe(
        "Sign the post as the team rather than as its author. Omitted: on creation, the team's postsAsTeamByDefault; on an update, left as it is."
      ),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's POST tags the post carries, replacing the whole set — at most 10, each a tag of this team and of kind POST, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
  })
  .describe('Post request')

/**
 * Get detailed post information including groups
 * @summary Get post details
 */
export const GetPostParams = zod.object({
  postSlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Change the post's status without sending the full post — what a list row can do. A draft published this way for the first time is dated now, unless its date is still to come; published again after a return to draft, it keeps its date. A scheduled publication time is cleared once the post is no longer a draft. Same side effects as a status change through the update. Requires organizer permissions.
 * @summary Change post status
 */
export const ChangePostStatusParams = zod.object({
  postSlug: zod.string().describe('Post URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ChangePostStatusBody = zod
  .object({
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('New status'),
  })
  .describe('Status change request')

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
 * Get paginated list of ride templates for a team
 * @summary List ride templates
 */
export const ListTemplatesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listTemplatesQueryPageDefault = 0
export const listTemplatesQuerySizeDefault = 20

export const ListTemplatesQueryParams = zod.object({
  page: zod.int().default(listTemplatesQueryPageDefault).describe('Page number'),
  search: zod.string().optional().describe('Search by name'),
  size: zod.int().default(listTemplatesQuerySizeDefault).describe('Page size'),
})

/**
 * Get detailed ride template information
 * @summary Get ride template
 */
export const GetTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

/**
 * A programme of rides: one draft ride per date, made from the template (numbered name, text, visibility, places, tags, groups with a copy of the route and leader they keep). Nobody is notified at creation. Without publication no ride is scheduled; with it each ride publishes itself at its own publishAt. A route or a leader that can no longer be used is left out (routeUnavailable, leaderUnavailable on the template's groups) and never refuses the request. Numbered on from the template's nextNumber in chronological order, the counter raised once by the number of rides. All or nothing. Requires organizer permissions.
 * @summary Create rides from a ride template
 */
export const CreateRidesFromTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

export const createRidesFromTemplateBodyDateTimesMin = 1
export const createRidesFromTemplateBodyDateTimesMax = 26

export const createRidesFromTemplateBodyPublicationDaysBeforeMin = 0
export const createRidesFromTemplateBodyPublicationDaysBeforeMax = 30

export const CreateRidesFromTemplateBody = zod
  .object({
    dateTimes: zod
      .array(
        zod
          .string()
          .describe(
            'Wall time without offset (2026-10-11T08:00:00), in the zone the backend resolves for the entity. An instant with Z or an offset is refused with a 400.'
          )
      )
      .min(createRidesFromTemplateBodyDateTimesMin)
      .max(createRidesFromTemplateBodyDateTimesMax)
      .describe(
        "The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order."
      ),
    publication: zod
      .object({
        daysBefore: zod
          .int()
          .min(createRidesFromTemplateBodyPublicationDaysBeforeMin)
          .max(createRidesFromTemplateBodyPublicationDaysBeforeMax)
          .describe("Days before the ride's date, 0 to 30"),
        time: zod.string().describe("Wall time of the publication, in the ride's zone"),
      })
      .optional()
      .describe(
        "When each ride publishes itself: daysBefore days before its date, at time, both in the ride's zone. The team is notified ride by ride, at that moment. A ride whose computed time is already past, or not before its first group leaves, stays a draft with no publishAt. Omitted: no ride is scheduled."
      ),
  })
  .describe('Rides to create from a ride template, one per date')

/**
 * Create a new ride with optional groups
 * @summary Create ride
 */
export const CreateRideParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createRideBodyNameMin = 3
export const createRideBodyNameMax = 200

export const createRideBodyNameRegExp = new RegExp('\\S')
export const createRideBodyMediaMarkdownMax = 100000

export const createRideBodyGroupsItemNameMin = 1
export const createRideBodyGroupsItemNameMax = 200

export const createRideBodyGroupsItemNameRegExp = new RegExp('\\S')
export const createRideBodyGroupsItemAverageSpeedExclusiveMin = 0

export const createRideBodyGroupsItemMaxParticipantsExclusiveMin = 0

export const createRideBodyCreatedRouteSlugsItemMax = 200

export const createRideBodyCreatedRouteSlugsItemRegExp = new RegExp('\\S')
export const createRideBodyCreatedRouteSlugsMax = 50

export const CreateRideBody = zod
  .object({
    name: zod
      .string()
      .min(createRideBodyNameMin)
      .max(createRideBodyNameMax)
      .regex(createRideBodyNameRegExp)
      .describe('Ride name'),
    media: zod
      .object({
        markdown: zod.string().max(createRideBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Ride media'),
    dateTime: zod
      .string()
      .describe(
        "Ride date/time: a wall time without offset, read in the ride's zone (start place, else the first route of its groups, else team)."
      ),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Ride status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    startPlaceId: zod.string().optional().describe('Start place ID (TSID)'),
    endPlaceId: zod.string().optional().describe('End place ID (TSID)'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the ride's zone like dateTime."
      ),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('id'),
            name: zod
              .string()
              .min(createRideBodyGroupsItemNameMin)
              .max(createRideBodyGroupsItemNameMax)
              .regex(createRideBodyGroupsItemNameRegExp)
              .describe('Group name'),
            time: zod
              .string()
              .optional()
              .describe(
                "When the group leaves, as a wall time of the ride's zone. Null: it leaves with the ride. A time more than 12 h before the ride's is the next day (00:30 for a ride at 23:00)."
              ),
            averageSpeed: zod
              .number()
              .gt(createRideBodyGroupsItemAverageSpeedExclusiveMin)
              .optional()
              .describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .gt(createRideBodyGroupsItemMaxParticipantsExclusiveMin)
              .optional()
              .describe(
                'Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.'
              ),
            routeSlug: zod.string().optional().describe('Route slug for this group'),
            leaderId: zod
              .string()
              .optional()
              .describe(
                "ID (TSID) of the member who leads this group. Must belong to the team owning the ride. Omit or send null for no designated leader — clients then show no leader at all rather than falling back on the ride's creator. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept."
              ),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe(
                'What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it, like averageSpeed.'
              ),
          })
          .describe('Ride group creation request')
      )
      .describe('Ride groups to create'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's RIDE tags the ride carries, replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    templateId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the team's template the ride is created from. On a creation, raises the template's nextNumber by one when it has one. On an update, attaches the ride to that template when it is not already (same nextNumber raise); omitted, it never detaches. Ignored when the template no longer exists or is another team's."
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        "When the ride is not TEAM and uses TEAM routes (its groups'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before."
      ),
    expectedVersion: zod
      .int()
      .optional()
      .describe(
        "The RideDto.version the caller last read. On an update, when it is no longer the ride's (someone saved it since, or a scheduled publication ran), the save is refused with 409 RIDE_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation."
      ),
    createdRouteSlugs: zod
      .array(
        zod
          .string()
          .max(createRideBodyCreatedRouteSlugsItemMax)
          .regex(createRideBodyCreatedRouteSlugsItemRegExp)
      )
      .max(createRideBodyCreatedRouteSlugsMax)
      .optional()
      .describe(
        "Routes the caller made for this ride from the ride sheet. Each one that one of this request's groups names, that was created by the caller and that is made for no ride yet is marked as made for this ride (RouteDto.createdForRideId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50."
      ),
  })
  .describe('Ride request')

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
 * @summary Create ride comment
 */
export const CreateRideCommentParams = zod.object({
  entitySlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createRideCommentBodyContentMax = 5000

export const createRideCommentBodyContentRegExp = new RegExp('\\S')

export const CreateRideCommentBody = zod
  .object({
    content: zod
      .string()
      .max(createRideCommentBodyContentMax)
      .regex(createRideCommentBodyContentRegExp)
      .describe('Comment content'),
    parentId: zod.string().optional().describe('Parent comment ID for replies (optional)'),
  })
  .describe('Comment creation request')

/**
 * Update ride information. Requires organizer permissions.
 * @summary Update ride
 */
export const UpdateRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const updateRideBodyNameMin = 3
export const updateRideBodyNameMax = 200

export const updateRideBodyNameRegExp = new RegExp('\\S')
export const updateRideBodyMediaMarkdownMax = 100000

export const updateRideBodyGroupsItemNameMin = 1
export const updateRideBodyGroupsItemNameMax = 200

export const updateRideBodyGroupsItemNameRegExp = new RegExp('\\S')
export const updateRideBodyGroupsItemAverageSpeedExclusiveMin = 0

export const updateRideBodyGroupsItemMaxParticipantsExclusiveMin = 0

export const updateRideBodyCreatedRouteSlugsItemMax = 200

export const updateRideBodyCreatedRouteSlugsItemRegExp = new RegExp('\\S')
export const updateRideBodyCreatedRouteSlugsMax = 50

export const UpdateRideBody = zod
  .object({
    name: zod
      .string()
      .min(updateRideBodyNameMin)
      .max(updateRideBodyNameMax)
      .regex(updateRideBodyNameRegExp)
      .describe('Ride name'),
    media: zod
      .object({
        markdown: zod.string().max(updateRideBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Ride media'),
    dateTime: zod
      .string()
      .describe(
        "Ride date/time: a wall time without offset, read in the ride's zone (start place, else the first route of its groups, else team)."
      ),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Ride status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    startPlaceId: zod.string().optional().describe('Start place ID (TSID)'),
    endPlaceId: zod.string().optional().describe('End place ID (TSID)'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the ride's zone like dateTime."
      ),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('id'),
            name: zod
              .string()
              .min(updateRideBodyGroupsItemNameMin)
              .max(updateRideBodyGroupsItemNameMax)
              .regex(updateRideBodyGroupsItemNameRegExp)
              .describe('Group name'),
            time: zod
              .string()
              .optional()
              .describe(
                "When the group leaves, as a wall time of the ride's zone. Null: it leaves with the ride. A time more than 12 h before the ride's is the next day (00:30 for a ride at 23:00)."
              ),
            averageSpeed: zod
              .number()
              .gt(updateRideBodyGroupsItemAverageSpeedExclusiveMin)
              .optional()
              .describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .gt(updateRideBodyGroupsItemMaxParticipantsExclusiveMin)
              .optional()
              .describe(
                'Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.'
              ),
            routeSlug: zod.string().optional().describe('Route slug for this group'),
            leaderId: zod
              .string()
              .optional()
              .describe(
                "ID (TSID) of the member who leads this group. Must belong to the team owning the ride. Omit or send null for no designated leader — clients then show no leader at all rather than falling back on the ride's creator. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept."
              ),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe(
                'What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it, like averageSpeed.'
              ),
          })
          .describe('Ride group creation request')
      )
      .describe('Ride groups to create'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's RIDE tags the ride carries, replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    templateId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the team's template the ride is created from. On a creation, raises the template's nextNumber by one when it has one. On an update, attaches the ride to that template when it is not already (same nextNumber raise); omitted, it never detaches. Ignored when the template no longer exists or is another team's."
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        "When the ride is not TEAM and uses TEAM routes (its groups'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before."
      ),
    expectedVersion: zod
      .int()
      .optional()
      .describe(
        "The RideDto.version the caller last read. On an update, when it is no longer the ride's (someone saved it since, or a scheduled publication ran), the save is refused with 409 RIDE_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation."
      ),
    createdRouteSlugs: zod
      .array(
        zod
          .string()
          .max(updateRideBodyCreatedRouteSlugsItemMax)
          .regex(updateRideBodyCreatedRouteSlugsItemRegExp)
      )
      .max(updateRideBodyCreatedRouteSlugsMax)
      .optional()
      .describe(
        "Routes the caller made for this ride from the ride sheet. Each one that one of this request's groups names, that was created by the caller and that is made for no ride yet is marked as made for this ride (RouteDto.createdForRideId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50."
      ),
  })
  .describe('Ride request')

/**
 * Get detailed ride information including groups
 * @summary Get ride details
 */
export const GetRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Join a ride group
 * @summary Join ride group
 */
export const JoinGroupParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Leave a ride group
 * @summary Leave ride group
 */
export const LeaveGroupParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Moves the caller from their group of the ride to this one, in one transaction: on any refusal the registration stays where it was. The same checks as join for the group joined (full, already left, ride cancelled or not readable). Switching to the group already joined changes nothing (200). The organisers are told of the new group as of a join.
 * @summary Switch ride group
 */
export const SwitchGroupParams = zod.object({
  groupId: zod.string().describe('Group to move to (TSID)'),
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
 * Change the ride's status and nothing else — what a list row can do without the full ride. Same side effects as a status change through the update. Requires organizer permissions.
 * @summary Change ride status
 */
export const ChangeRideStatusParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ChangeRideStatusBody = zod
  .object({
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('New status'),
  })
  .describe('Status change request')

/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 */
export const GetRideWeatherParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * Proposes one to three routes, loops or one-way, from the roads a route of the team already rides (prepared every night for the generator) and the rest of the map: the cursor `discovery` goes from the team's roads only (0) to no preference (1), default 0.25. The engine is osm-route-details and covers one region for now (GENERATOR_OUT_OF_COVERAGE elsewhere); each route was checked by an independent checker of the engine and by a geometric sanity check here. Ascent and descent are computed from the fast elevation profile and are absent when it was not ready in time. Same rights as the route planner: the caller must be allowed to create routes in the team and the team must have its route planner on (ROUTE_PLANNER_DISABLED otherwise). Nothing is stored, no routing provider is called and nothing is counted, but a team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Failures have their own codes, all 400: GENERATOR_START_TOO_FAR and GENERATOR_END_TOO_FAR (no suitable road near), GENERATOR_DISTANCE_TOO_SHORT, GENERATOR_NETWORK_TOO_SMALL, GENERATOR_OUT_OF_COVERAGE, GENERATOR_NETWORK_NOT_READY (the team's roads are not prepared yet; discovery needs no preparation) and GENERATOR_NO_ROUTE. At most 30 requests per user in 15 minutes (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503) when the engine has no free slot or took too long, GENERATOR_UNAVAILABLE (503) when it is off or unreachable.
 * @summary Propose routes that favour the team's own roads
 */
export const GenerateRoutesParams = zod.object({
  teamSlug: zod.string(),
})

export const generateRoutesBodyStartLngMin = -180
export const generateRoutesBodyStartLngMax = 180

export const generateRoutesBodyStartLatMin = -90
export const generateRoutesBodyStartLatMax = 90

export const generateRoutesBodyEndLngMin = -180
export const generateRoutesBodyEndLngMax = 180

export const generateRoutesBodyEndLatMin = -90
export const generateRoutesBodyEndLatMax = 90

export const generateRoutesBodyDistanceKmMin = 10
export const generateRoutesBodyDistanceKmMax = 200

export const generateRoutesBodyDiscoveryMin = 0
export const generateRoutesBodyDiscoveryMax = 1

export const generateRoutesBodySeedMin = 0

export const GenerateRoutesBody = zod
  .object({
    start: zod
      .object({
        lng: zod.number().min(generateRoutesBodyStartLngMin).max(generateRoutesBodyStartLngMax),
        lat: zod.number().min(generateRoutesBodyStartLatMin).max(generateRoutesBodyStartLatMax),
      })
      .optional()
      .describe("Start. Absent: the team's location (400 VALIDATION if it has none)"),
    end: zod
      .object({
        lng: zod.number().min(generateRoutesBodyEndLngMin).max(generateRoutesBodyEndLngMax),
        lat: zod.number().min(generateRoutesBodyEndLatMin).max(generateRoutesBodyEndLatMax),
      })
      .optional()
      .describe(
        'End. Absent: a loop, the route ends where it starts. Present: a one-way route from start to end'
      ),
    bearing: zod
      .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
      .optional()
      .describe(
        'Wished direction, only used when the end is closer than half the distance (a loop included)'
      ),
    distanceKm: zod
      .number()
      .min(generateRoutesBodyDistanceKmMin)
      .max(generateRoutesBodyDistanceKmMax)
      .describe('Wished distance in kilometres, 10 to 200'),
    discovery: zod
      .number()
      .min(generateRoutesBodyDiscoveryMin)
      .max(generateRoutesBodyDiscoveryMax)
      .optional()
      .describe(
        "From the team's roads (0, only the roads the team rides) to discovery (1, no preference for them); rounded to the hundredth by the engine. Absent: 0.25"
      ),
    type: zod.enum(['ROAD', 'GRAVEL', 'MTB']).optional().describe('What to ride. Absent: ROAD'),
    seed: zod
      .int()
      .min(generateRoutesBodySeedMin)
      .optional()
      .describe(
        "Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0"
      ),
    unpaved: zod
      .enum(['LOW', 'USUAL', 'HIGH'])
      .optional()
      .describe(
        'How much of the route to ride off pavement: LOW, USUAL or HIGH. Only for GRAVEL and MTB, ignored for ROAD. Absent: USUAL'
      ),
  })
  .describe('What to ask the route generator for')

/**
 * The body carries the request of generateRoutes and the fingerprint of the chosen candidate. The server computes the generation again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team and PUBLIC_UNLISTED otherwise. Same rights as createRoute; the failures of generateRoutes apply.
 * @summary Save a proposal of the generator as a route
 */
export const SaveGeneratedRouteParams = zod.object({
  teamSlug: zod.string(),
})

export const saveGeneratedRouteBodyGenerationStartLngMin = -180
export const saveGeneratedRouteBodyGenerationStartLngMax = 180

export const saveGeneratedRouteBodyGenerationStartLatMin = -90
export const saveGeneratedRouteBodyGenerationStartLatMax = 90

export const saveGeneratedRouteBodyGenerationEndLngMin = -180
export const saveGeneratedRouteBodyGenerationEndLngMax = 180

export const saveGeneratedRouteBodyGenerationEndLatMin = -90
export const saveGeneratedRouteBodyGenerationEndLatMax = 90

export const saveGeneratedRouteBodyGenerationDistanceKmMin = 10
export const saveGeneratedRouteBodyGenerationDistanceKmMax = 200

export const saveGeneratedRouteBodyGenerationDiscoveryMin = 0
export const saveGeneratedRouteBodyGenerationDiscoveryMax = 1

export const saveGeneratedRouteBodyGenerationSeedMin = 0

export const saveGeneratedRouteBodyFingerprintRegExp = new RegExp('[0-9a-f]{16}')
export const saveGeneratedRouteBodyNameMin = 3
export const saveGeneratedRouteBodyNameMax = 200

export const saveGeneratedRouteBodyNameRegExp = new RegExp('\\S')

export const SaveGeneratedRouteBody = zod
  .object({
    generation: zod
      .object({
        start: zod
          .object({
            lng: zod
              .number()
              .min(saveGeneratedRouteBodyGenerationStartLngMin)
              .max(saveGeneratedRouteBodyGenerationStartLngMax),
            lat: zod
              .number()
              .min(saveGeneratedRouteBodyGenerationStartLatMin)
              .max(saveGeneratedRouteBodyGenerationStartLatMax),
          })
          .optional()
          .describe("Start. Absent: the team's location (400 VALIDATION if it has none)"),
        end: zod
          .object({
            lng: zod
              .number()
              .min(saveGeneratedRouteBodyGenerationEndLngMin)
              .max(saveGeneratedRouteBodyGenerationEndLngMax),
            lat: zod
              .number()
              .min(saveGeneratedRouteBodyGenerationEndLatMin)
              .max(saveGeneratedRouteBodyGenerationEndLatMax),
          })
          .optional()
          .describe(
            'End. Absent: a loop, the route ends where it starts. Present: a one-way route from start to end'
          ),
        bearing: zod
          .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
          .optional()
          .describe(
            'Wished direction, only used when the end is closer than half the distance (a loop included)'
          ),
        distanceKm: zod
          .number()
          .min(saveGeneratedRouteBodyGenerationDistanceKmMin)
          .max(saveGeneratedRouteBodyGenerationDistanceKmMax)
          .describe('Wished distance in kilometres, 10 to 200'),
        discovery: zod
          .number()
          .min(saveGeneratedRouteBodyGenerationDiscoveryMin)
          .max(saveGeneratedRouteBodyGenerationDiscoveryMax)
          .optional()
          .describe(
            "From the team's roads (0, only the roads the team rides) to discovery (1, no preference for them); rounded to the hundredth by the engine. Absent: 0.25"
          ),
        type: zod.enum(['ROAD', 'GRAVEL', 'MTB']).optional().describe('What to ride. Absent: ROAD'),
        seed: zod
          .int()
          .min(saveGeneratedRouteBodyGenerationSeedMin)
          .optional()
          .describe(
            "Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0"
          ),
        unpaved: zod
          .enum(['LOW', 'USUAL', 'HIGH'])
          .optional()
          .describe(
            'How much of the route to ride off pavement: LOW, USUAL or HIGH. Only for GRAVEL and MTB, ignored for ROAD. Absent: USUAL'
          ),
      })
      .describe('The exact arguments given to generateRoutes'),
    fingerprint: zod
      .string()
      .regex(saveGeneratedRouteBodyFingerprintRegExp)
      .describe('The fingerprint of the chosen candidate, as the proposal gave it'),
    name: zod
      .string()
      .min(saveGeneratedRouteBodyNameMin)
      .max(saveGeneratedRouteBodyNameMax)
      .regex(saveGeneratedRouteBodyNameRegExp)
      .describe('Route name'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .optional()
      .describe(
        'Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC'
      ),
    surfaceType: zod
      .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
      .optional()
      .describe("Surface type. Omitted: the generation's type, or the original's"),
  })
  .describe('Saves a proposal of the generator as a route: the server computes the proposals again')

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
 * Proposes one to three routes that change ONE stretch of the saved route and keep the rest as it was drawn, by asking the route generator's engine (osm-route-details): `targetDistanceKm` aims at a total distance (within the offer's bounds, 30 percent of the route at most), `end` moves the finish (a point, or a place of the team); exactly one of the two. Each proposal carries the whole polyline and the indices of the stretch that changed. Ascent and descent come from the same profile for the original (`originalAscentM`) and the proposals. Nothing is stored and nothing is counted: the proposal is opened in the planner as a new route, and its save counts. A team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Same rights as the route planner plus reading the route; the route's street edges must be computed for its current track (ROUTE_RETOUCH_NOT_READY otherwise: nothing is computed on the fly). Refusals are answers, all 400: ROUTE_RETOUCH_NO_SHORTER (shortening fails about four times in ten, a normal case), ROUTE_RETOUCH_NO_PROPOSAL, ROUTE_RETOUCH_ORDER_ANOMALY (about one track in twenty), ROUTE_RETOUCH_CHANGE_TOO_SMALL, ROUTE_RETOUCH_CHANGE_TOO_LARGE, ROUTE_RETOUCH_END_UNREACHABLE, ROUTE_RETOUCH_UNSUPPORTED, ROUTE_RETOUCH_NOT_READY, GENERATOR_END_TOO_FAR, GENERATOR_OUT_OF_COVERAGE. The 30 requests per 15 minutes of the route generator are shared (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503), GENERATOR_UNAVAILABLE (503, also when the engine does not announce route edits: nothing is sent to it).
 * @summary Propose changes to a saved route: a total distance, or a new finish
 */
export const RetouchRouteParams = zod.object({
  routeSlug: zod.string(),
  teamSlug: zod.string(),
})

export const retouchRouteBodyTargetDistanceKmMin = 1
export const retouchRouteBodyTargetDistanceKmMax = 1000

export const retouchRouteBodyEndPointLngMin = -180
export const retouchRouteBodyEndPointLngMax = 180

export const retouchRouteBodyEndPointLatMin = -90
export const retouchRouteBodyEndPointLatMax = 90

export const retouchRouteBodyDiscoveryMin = 0
export const retouchRouteBodyDiscoveryMax = 1

export const retouchRouteBodySeedMin = 0

export const RetouchRouteBody = zod
  .object({
    targetDistanceKm: zod
      .number()
      .min(retouchRouteBodyTargetDistanceKmMin)
      .max(retouchRouteBodyTargetDistanceKmMax)
      .optional()
      .describe(
        "The total distance aimed at, in kilometres (not the change). The bounds of the field are the offer's (GET .../retouch): minDistanceKm to maxDistanceKm"
      ),
    end: zod
      .object({
        point: zod
          .object({
            lng: zod
              .number()
              .min(retouchRouteBodyEndPointLngMin)
              .max(retouchRouteBodyEndPointLngMax),
            lat: zod
              .number()
              .min(retouchRouteBodyEndPointLatMin)
              .max(retouchRouteBodyEndPointLatMax),
          })
          .optional()
          .describe('A position, e.g. a tap on the map'),
        placeId: zod
          .string()
          .optional()
          .describe(
            "A place of the route's team, by id: its position is the finish (400 VALIDATION on end.placeId when it is not one of the team's)"
          ),
      })
      .optional()
      .describe('The new finish'),
    discovery: zod
      .number()
      .min(retouchRouteBodyDiscoveryMin)
      .max(retouchRouteBodyDiscoveryMax)
      .optional()
      .describe(
        "From the team's roads (0) to discovery (1); rounded to the hundredth by the engine. Absent: 0.25"
      ),
    seed: zod
      .int()
      .min(retouchRouteBodySeedMin)
      .optional()
      .describe(
        "Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0"
      ),
  })
  .describe(
    'What to change in a saved route: exactly one of targetDistanceKm (aim at a total distance) and end (move the finish)'
  )

/**
 * The body carries the request of retouchRoute and the fingerprint of the chosen candidate. The server computes the retouch again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team or when the original is TEAM, and PUBLIC_UNLISTED otherwise. The route is a variant of the original, which is left unchanged. Same rights as createRoute; the failures of retouchRoute apply.
 * @summary Save a proposal of a retouch as a new route, a variant of the original
 */
export const SaveRetouchedRouteParams = zod.object({
  routeSlug: zod.string(),
  teamSlug: zod.string(),
})

export const saveRetouchedRouteBodyRetouchTargetDistanceKmMin = 1
export const saveRetouchedRouteBodyRetouchTargetDistanceKmMax = 1000

export const saveRetouchedRouteBodyRetouchEndPointLngMin = -180
export const saveRetouchedRouteBodyRetouchEndPointLngMax = 180

export const saveRetouchedRouteBodyRetouchEndPointLatMin = -90
export const saveRetouchedRouteBodyRetouchEndPointLatMax = 90

export const saveRetouchedRouteBodyRetouchDiscoveryMin = 0
export const saveRetouchedRouteBodyRetouchDiscoveryMax = 1

export const saveRetouchedRouteBodyRetouchSeedMin = 0

export const saveRetouchedRouteBodyFingerprintRegExp = new RegExp('[0-9a-f]{16}')
export const saveRetouchedRouteBodyNameMin = 3
export const saveRetouchedRouteBodyNameMax = 200

export const saveRetouchedRouteBodyNameRegExp = new RegExp('\\S')

export const SaveRetouchedRouteBody = zod
  .object({
    retouch: zod
      .object({
        targetDistanceKm: zod
          .number()
          .min(saveRetouchedRouteBodyRetouchTargetDistanceKmMin)
          .max(saveRetouchedRouteBodyRetouchTargetDistanceKmMax)
          .optional()
          .describe(
            "The total distance aimed at, in kilometres (not the change). The bounds of the field are the offer's (GET .../retouch): minDistanceKm to maxDistanceKm"
          ),
        end: zod
          .object({
            point: zod
              .object({
                lng: zod
                  .number()
                  .min(saveRetouchedRouteBodyRetouchEndPointLngMin)
                  .max(saveRetouchedRouteBodyRetouchEndPointLngMax),
                lat: zod
                  .number()
                  .min(saveRetouchedRouteBodyRetouchEndPointLatMin)
                  .max(saveRetouchedRouteBodyRetouchEndPointLatMax),
              })
              .optional()
              .describe('A position, e.g. a tap on the map'),
            placeId: zod
              .string()
              .optional()
              .describe(
                "A place of the route's team, by id: its position is the finish (400 VALIDATION on end.placeId when it is not one of the team's)"
              ),
          })
          .optional()
          .describe('The new finish'),
        discovery: zod
          .number()
          .min(saveRetouchedRouteBodyRetouchDiscoveryMin)
          .max(saveRetouchedRouteBodyRetouchDiscoveryMax)
          .optional()
          .describe(
            "From the team's roads (0) to discovery (1); rounded to the hundredth by the engine. Absent: 0.25"
          ),
        seed: zod
          .int()
          .min(saveRetouchedRouteBodyRetouchSeedMin)
          .optional()
          .describe(
            "Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0"
          ),
      })
      .describe('The exact arguments given to retouchRoute'),
    fingerprint: zod
      .string()
      .regex(saveRetouchedRouteBodyFingerprintRegExp)
      .describe('The fingerprint of the chosen candidate, as the proposal gave it'),
    name: zod
      .string()
      .min(saveRetouchedRouteBodyNameMin)
      .max(saveRetouchedRouteBodyNameMax)
      .regex(saveRetouchedRouteBodyNameRegExp)
      .describe('Route name'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .optional()
      .describe(
        'Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC'
      ),
    surfaceType: zod
      .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
      .optional()
      .describe("Surface type. Omitted: the generation's type, or the original's"),
  })
  .describe('Saves a proposal of a retouch as a new route, a variant of the original')

/**
 * Rides and trips that reference this route, directly or via a group/stage. Results are visibility filtered for the caller.
 * @summary List route usages
 */
export const GetRouteUsagesParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

/**
 * The team's tags, sorted by label, each with its usage count. Open to whoever can see the team.
 * @summary List team tags
 */
export const ListTeamTagsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ListTeamTagsQueryParams = zod.object({
  type: zod
    .enum(['RIDE', 'POST', 'TRIP', 'ROUTE', 'AD'])
    .optional()
    .describe('Only the tags of this kind of content; all kinds when absent'),
})

/**
 * Create a new trip with optional stages
 * @summary Create trip
 */
export const CreateTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createTripBodyNameMin = 1
export const createTripBodyNameMax = 200

export const createTripBodyNameRegExp = new RegExp('\\S')
export const createTripBodyMediaMarkdownMax = 100000

export const createTripBodyStagesItemNameMin = 1
export const createTripBodyStagesItemNameMax = 200

export const createTripBodyStagesItemNameRegExp = new RegExp('\\S')
export const createTripBodyStagesItemAverageSpeedExclusiveMin = 0

export const createTripBodyStagesItemMediaMarkdownMax = 100000

export const createTripBodyCreatedRouteSlugsItemMax = 200

export const createTripBodyCreatedRouteSlugsItemRegExp = new RegExp('\\S')
export const createTripBodyCreatedRouteSlugsMax = 50

export const CreateTripBody = zod
  .object({
    name: zod
      .string()
      .min(createTripBodyNameMin)
      .max(createTripBodyNameMax)
      .regex(createTripBodyNameRegExp)
      .describe('Trip name'),
    media: zod
      .object({
        markdown: zod.string().max(createTripBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Trip media'),
    dateTime: zod
      .string()
      .describe(
        "Trip start date/time: a wall time without offset, read in the trip's zone (first stage, else route, else team). With stages it is not read: the trip leaves with the earliest of them, whatever their order."
      ),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Trip status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    routeSlug: zod.string().optional().describe('Overall route slug for the trip'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the trip's zone like dateTime."
      ),
    stages: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('Stage ID (for updates)'),
            name: zod
              .string()
              .min(createTripBodyStagesItemNameMin)
              .max(createTripBodyStagesItemNameMax)
              .regex(createTripBodyStagesItemNameRegExp)
              .describe('Stage name'),
            dateTime: zod
              .string()
              .describe(
                "Stage date/time: a wall time without offset, read in the stage's zone (start place, else route, else the previous stage's, else the trip route's, else the team's)."
              ),
            averageSpeed: zod
              .number()
              .gt(createTripBodyStagesItemAverageSpeedExclusiveMin)
              .optional()
              .describe('Average speed in km/h'),
            routeSlug: zod.string().optional().describe('Route slug for this stage'),
            startPlaceId: zod.string().optional().describe('Start place ID (TSID)'),
            endPlaceId: zod.string().optional().describe('End place ID (TSID)'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(createTripBodyStagesItemMediaMarkdownMax)
                  .describe('Markdown'),
                assets: zod
                  .object({
                    logo: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Logo'),
                    images: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Images'),
                    attachments: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Attachments'),
                    originalGpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Original GPX'),
                    gpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('GPX'),
                    fit: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('FIT'),
                    thumbnailLight: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Light thumbnail'),
                    thumbnailDark: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Dark thumbnail'),
                  })
                  .describe('Assets'),
              })
              .describe('Stage media'),
          })
          .describe('Trip stage creation request')
      )
      .describe('Trip stages to create'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's TRIP tags the trip carries, replacing the whole set — at most 10, each a tag of this team and of kind TRIP, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        "When the trip is not TEAM and uses TEAM routes (its own, its stages'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before."
      ),
    createdRouteSlugs: zod
      .array(
        zod
          .string()
          .max(createTripBodyCreatedRouteSlugsItemMax)
          .regex(createTripBodyCreatedRouteSlugsItemRegExp)
      )
      .max(createTripBodyCreatedRouteSlugsMax)
      .optional()
      .describe(
        "Routes the caller made for this trip from the trip sheet. Each one that this request names (its own route, its stages'), that was created by the caller and that is made for no ride nor trip yet is marked as made for this trip (RouteDto.createdForTripId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50."
      ),
    expectedVersion: zod
      .int()
      .optional()
      .describe(
        "The TripDto.version the caller last read. On an update, when it is no longer the trip's (someone saved it since, or a scheduled publication ran), the save is refused with 409 TRIP_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation."
      ),
  })
  .describe('Trip request')

/**
 * Top-level comments with their replies. Passing neither page nor size returns the whole tree, as before this endpoint took parameters; passing either paginates the top-level comments. parentId switches to listing the replies of a single comment.
 * @summary List trip comments
 */
export const ListTripCommentsParams = zod.object({
  entitySlug: zod.string().describe('Trip URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ListTripCommentsQueryParams = zod.object({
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
 * @summary Create trip comment
 */
export const CreateTripCommentParams = zod.object({
  entitySlug: zod.string().describe('Trip URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createTripCommentBodyContentMax = 5000

export const createTripCommentBodyContentRegExp = new RegExp('\\S')

export const CreateTripCommentBody = zod
  .object({
    content: zod
      .string()
      .max(createTripCommentBodyContentMax)
      .regex(createTripCommentBodyContentRegExp)
      .describe('Comment content'),
    parentId: zod.string().optional().describe('Parent comment ID for replies (optional)'),
  })
  .describe('Comment creation request')

/**
 * Update trip information. Requires organizer permissions.
 * @summary Update trip
 */
export const UpdateTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

export const updateTripBodyNameMin = 1
export const updateTripBodyNameMax = 200

export const updateTripBodyNameRegExp = new RegExp('\\S')
export const updateTripBodyMediaMarkdownMax = 100000

export const updateTripBodyStagesItemNameMin = 1
export const updateTripBodyStagesItemNameMax = 200

export const updateTripBodyStagesItemNameRegExp = new RegExp('\\S')
export const updateTripBodyStagesItemAverageSpeedExclusiveMin = 0

export const updateTripBodyStagesItemMediaMarkdownMax = 100000

export const updateTripBodyCreatedRouteSlugsItemMax = 200

export const updateTripBodyCreatedRouteSlugsItemRegExp = new RegExp('\\S')
export const updateTripBodyCreatedRouteSlugsMax = 50

export const UpdateTripBody = zod
  .object({
    name: zod
      .string()
      .min(updateTripBodyNameMin)
      .max(updateTripBodyNameMax)
      .regex(updateTripBodyNameRegExp)
      .describe('Trip name'),
    media: zod
      .object({
        markdown: zod.string().max(updateTripBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Trip media'),
    dateTime: zod
      .string()
      .describe(
        "Trip start date/time: a wall time without offset, read in the trip's zone (first stage, else route, else team). With stages it is not read: the trip leaves with the earliest of them, whatever their order."
      ),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Trip status'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    routeSlug: zod.string().optional().describe('Overall route slug for the trip'),
    publishAt: zod
      .string()
      .optional()
      .describe(
        "Publication time (for scheduled publishing), a wall time in the trip's zone like dateTime."
      ),
    stages: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('Stage ID (for updates)'),
            name: zod
              .string()
              .min(updateTripBodyStagesItemNameMin)
              .max(updateTripBodyStagesItemNameMax)
              .regex(updateTripBodyStagesItemNameRegExp)
              .describe('Stage name'),
            dateTime: zod
              .string()
              .describe(
                "Stage date/time: a wall time without offset, read in the stage's zone (start place, else route, else the previous stage's, else the trip route's, else the team's)."
              ),
            averageSpeed: zod
              .number()
              .gt(updateTripBodyStagesItemAverageSpeedExclusiveMin)
              .optional()
              .describe('Average speed in km/h'),
            routeSlug: zod.string().optional().describe('Route slug for this stage'),
            startPlaceId: zod.string().optional().describe('Start place ID (TSID)'),
            endPlaceId: zod.string().optional().describe('End place ID (TSID)'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(updateTripBodyStagesItemMediaMarkdownMax)
                  .describe('Markdown'),
                assets: zod
                  .object({
                    logo: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Logo'),
                    images: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Images'),
                    attachments: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Attachments'),
                    originalGpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Original GPX'),
                    gpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('GPX'),
                    fit: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('FIT'),
                    thumbnailLight: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Light thumbnail'),
                    thumbnailDark: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Dark thumbnail'),
                  })
                  .describe('Assets'),
              })
              .describe('Stage media'),
          })
          .describe('Trip stage creation request')
      )
      .describe('Trip stages to create'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's TRIP tags the trip carries, replacing the whole set — at most 10, each a tag of this team and of kind TRIP, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        "When the trip is not TEAM and uses TEAM routes (its own, its stages'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before."
      ),
    createdRouteSlugs: zod
      .array(
        zod
          .string()
          .max(updateTripBodyCreatedRouteSlugsItemMax)
          .regex(updateTripBodyCreatedRouteSlugsItemRegExp)
      )
      .max(updateTripBodyCreatedRouteSlugsMax)
      .optional()
      .describe(
        "Routes the caller made for this trip from the trip sheet. Each one that this request names (its own route, its stages'), that was created by the caller and that is made for no ride nor trip yet is marked as made for this trip (RouteDto.createdForTripId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50."
      ),
    expectedVersion: zod
      .int()
      .optional()
      .describe(
        "The TripDto.version the caller last read. On an update, when it is no longer the trip's (someone saved it since, or a scheduled publication ran), the save is refused with 409 TRIP_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation."
      ),
  })
  .describe('Trip request')

/**
 * Get detailed trip information including stages and participants
 * @summary Get trip details
 */
export const GetTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

/**
 * Join a trip as a participant
 * @summary Join trip
 */
export const JoinTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

/**
 * Leave a trip as a participant
 * @summary Leave trip
 */
export const LeaveTripParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

/**
 * One page of the people registered to the trip, earliest registrations first, searchable by display name. The trip detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List trip participants
 */
export const GetTripParticipantsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

export const getTripParticipantsQueryPageDefault = 0
export const getTripParticipantsQuerySizeDefault = 50

export const GetTripParticipantsQueryParams = zod.object({
  page: zod.int().default(getTripParticipantsQueryPageDefault).describe('Page number (0-based)'),
  search: zod.string().optional().describe('Search by display name'),
  size: zod.int().default(getTripParticipantsQuerySizeDefault).describe('Page size'),
})

/**
 * Change the trip's status and nothing else — what a list row can do without the full trip. Same side effects as a status change through the update. Requires organizer permissions. The stages follow the trip.
 * @summary Change trip status
 */
export const ChangeTripStatusParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  tripSlug: zod.string().describe('Trip URL slug'),
})

export const ChangeTripStatusBody = zod
  .object({
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('New status'),
  })
  .describe('Status change request')

/**
 * The forecast for the trip, stage by stage: along each stage's route at its estimated passages (stage speed, else 25 km/h), each stage with its own state. Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the trip, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get trip weather
 */
export const GetTripWeatherParams = zod.object({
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
