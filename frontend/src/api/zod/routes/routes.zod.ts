import * as zod from 'zod'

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

export const listAllRoutesResponseRoutesItemMediaMarkdownMax = 100000

export const ListAllRoutesResponse = zod
  .object({
    routes: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Route ID (TSID)'),
            slug: zod.string().describe('Route slug'),
            team: zod
              .object({
                id: zod.string().describe('Team ID (TSID)'),
                name: zod.string().describe('Team name'),
                slug: zod.string().describe('Team URL slug'),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Whether the team is public'),
                logoUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                accessible: zod
                  .boolean()
                  .describe(
                    'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
                  ),
                enableRoutes: zod
                  .boolean()
                  .describe(
                    'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
                  ),
              })
              .describe('Team'),
            name: zod.string().describe('Route name'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(listAllRoutesResponseRoutesItemMediaMarkdownMax)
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
              .describe('Route description'),
            excerpt: zod
              .string()
              .optional()
              .describe(
                "Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter."
              ),
            thumbnailUrl: zod
              .string()
              .optional()
              .describe(
                "URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailExtent: zod
              .object({
                width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                height: zod.number().describe('Fraction of the side, in ]0, 1]'),
              })
              .optional()
              .describe(
                'Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.'
              ),
            distance: zod.number().describe('Distance in meters'),
            elevationGain: zod.number().describe('Total elevation gain in meters'),
            elevationLoss: zod.number().describe('Total elevation loss in meters'),
            elevationState: zod
              .enum(['PENDING', 'HD', 'FAST'])
              .describe(
                'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
              ),
            surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
            visibility: zod
              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
              .describe('Whether the route is public'),
            createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
            updatedAt: zod.iso
              .datetime({ offset: true })
              .describe(
                "Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it."
              ),
            deleted: zod.boolean().describe('Whether the route is soft-deleted'),
            commentCount: zod
              .int()
              .optional()
              .describe(
                'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
              ),
            tags: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Tag ID (TSID)'),
                    label: zod.string().describe('Label, at most 32 characters'),
                    color: zod
                      .enum([
                        'INDIGO',
                        'BLUE',
                        'GREEN',
                        'RED',
                        'YELLOW',
                        'ORANGE',
                        'GRAPE',
                        'TEAL',
                        'GRAY',
                      ])
                      .describe('Colour family'),
                  })
                  .describe('A team tag on a content')
              )
              .describe(
                "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
              ),
            gpsSyncStatuses: zod
              .array(
                zod
                  .object({
                    serviceType: zod
                      .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                      .describe('GPS service'),
                    state: zod
                      .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
                      .describe(
                        'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
                      ),
                    syncedAt: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the route was last sent to the service successfully. Absent while it never was.'
                      ),
                  })
                  .describe(
                    "Where the route stands at one of the caller's automatically synced services"
                  )
              )
              .optional()
              .describe(
                "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update)."
              ),
            permissions: zod
              .object({
                canEdit: zod
                  .boolean()
                  .describe(
                    "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
                  ),
                canDelete: zod
                  .boolean()
                  .describe(
                    'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
                  ),
                canRegister: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
                  ),
                canComment: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
                  ),
                canSeeParticipants: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
                  ),
                canReport: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
                  ),
                allowedVisibilities: zod
                  .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
                  .optional()
                  .describe(
                    "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
                  ),
                indexable: zod
                  .boolean()
                  .describe(
                    "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
                  ),
              })
              .describe(
                'What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.'
              ),
            start: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('First point of the route'),
            end: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Last point of the route'),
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
                "The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)"
              ),
            lastUsedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                "When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses."
              ),
            derivedFrom: zod
              .object({
                id: zod.string().describe('Parent route ID (TSID)'),
                slug: zod.string().describe('Parent route slug'),
                name: zod.string().describe('Parent route name'),
                sharedM: zod
                  .number()
                  .describe(
                    "Metres the variant shares with this route, at most the variant's distance"
                  ),
              })
              .optional()
              .describe(
                "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route)."
              ),
            createdForRideId: zod
              .string()
              .optional()
              .describe(
                "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
              ),
            createdForTripId: zod
              .string()
              .optional()
              .describe(
                'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
              ),
          })
          .describe('Route summary data')
      )
      .describe('List of routes'),
    total: zod.int().describe('Total number of routes'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated route list response')

/**
 * Extent enclosing the routes of all accessible teams, so a map can open framed on them. Accepts the same filters as the route list, minus sorting and pagination. Yields a null box when no route matches.
 * @summary All routes bounding box
 */
export const GetAllRoutesBoundsQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
  maxDistance: zod.number().optional().describe('Maximum distance in meters'),
  maxElevationGain: zod.number().optional().describe('Maximum elevation gain in meters'),
  minDistance: zod.number().optional().describe('Minimum distance in meters'),
  minElevationGain: zod.number().optional().describe('Minimum elevation gain in meters'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only routes from teams where the user has at least this role. Yields a null box for an anonymous visitor.'
    ),
  nearLat: zod.number().optional().describe('Latitude for proximity search'),
  nearLon: zod.number().optional().describe('Longitude for proximity search'),
  nearRadius: zod.number().optional().describe('Search radius in meters (default: 25000)'),
  nearType: zod
    .enum(['START', 'END', 'START_OR_END'])
    .optional()
    .describe('Search near START, END, or START_OR_END (default)'),
  search: zod.string().optional().describe('Search by name/markdown'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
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

export const GetAllRoutesBoundsResponse = zod
  .object({
    bounds: zod
      .object({
        minLon: zod.number().describe('Western edge'),
        minLat: zod.number().describe('Southern edge'),
        maxLon: zod.number().describe('Eastern edge'),
        maxLat: zod.number().describe('Northern edge'),
      })
      .optional()
      .describe('Bounding box, or null when no route matches'),
  })
  .describe('Bounding box of the routes matching a filter set')

/**
 * How many routes of all accessible teams match the filters, with none of them read. Accepts exactly the same filters as the route list, minus sorting and pagination, so the figure and the list it opens can never disagree. Meant for a filter sheet that wants to announce its result count before the user commits to it.
 * @summary Count all routes
 */
export const CountAllRoutesQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
  maxDistance: zod.number().optional().describe('Maximum distance in meters'),
  maxElevationGain: zod.number().optional().describe('Maximum elevation gain in meters'),
  minDistance: zod.number().optional().describe('Minimum distance in meters'),
  minElevationGain: zod.number().optional().describe('Minimum elevation gain in meters'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only routes from teams where the user has at least this role. Yields zero for an anonymous visitor.'
    ),
  nearLat: zod.number().optional().describe('Latitude for proximity search'),
  nearLon: zod.number().optional().describe('Longitude for proximity search'),
  nearRadius: zod.number().optional().describe('Search radius in meters (default: 25000)'),
  nearType: zod
    .enum(['START', 'END', 'START_OR_END'])
    .optional()
    .describe('Search near START, END, or START_OR_END (default)'),
  search: zod.string().optional().describe('Search by name/markdown'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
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

export const CountAllRoutesResponse = zod
  .object({
    total: zod.int().describe('Total number of matching items'),
  })
  .describe('Number of items matching a filter set')

/**
 * Mapbox vector tile holding the routes of all accessible teams, layer 'routes'. Accepts the same filters as the route list, minus sorting and pagination, which a tile has no use for. Fetched directly by the map renderer, outside the authenticated HTTP stack: a browser authenticates with its session cookie, any other client with the 't' tile token.
 * @summary All routes vector tile
 */
export const AllRoutesTileParams = zod.object({
  x: zod.int().describe('Tile column'),
  y: zod.int().describe('Tile row'),
  z: zod.int().describe('Zoom level'),
})

export const AllRoutesTileQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
  maxDistance: zod.number().optional().describe('Maximum distance in meters'),
  maxElevationGain: zod.number().optional().describe('Maximum elevation gain in meters'),
  minDistance: zod.number().optional().describe('Minimum distance in meters'),
  minElevationGain: zod.number().optional().describe('Minimum elevation gain in meters'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only routes from teams where the user has at least this role. Yields an empty tile for an anonymous visitor.'
    ),
  nearLat: zod.number().optional().describe('Latitude for proximity search'),
  nearLon: zod.number().optional().describe('Longitude for proximity search'),
  nearRadius: zod.number().optional().describe('Search radius in meters (default: 25000)'),
  nearType: zod
    .enum(['START', 'END', 'START_OR_END'])
    .optional()
    .describe('Search near START, END, or START_OR_END (default)'),
  search: zod.string().optional().describe('Search by name/markdown'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
    ),
  t: zod
    .string()
    .optional()
    .describe(
      'Tile token from POST /api/tiles/token, for clients whose map renderer cannot carry an Authorization header. Omitted, the request falls back to the session cookie and then to the anonymous visitor.'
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

export const AllRoutesTileResponse = zod.unknown()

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

export const listRoutesResponseRoutesItemMediaMarkdownMax = 100000

export const ListRoutesResponse = zod
  .object({
    routes: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Route ID (TSID)'),
            slug: zod.string().describe('Route slug'),
            team: zod
              .object({
                id: zod.string().describe('Team ID (TSID)'),
                name: zod.string().describe('Team name'),
                slug: zod.string().describe('Team URL slug'),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Whether the team is public'),
                logoUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                accessible: zod
                  .boolean()
                  .describe(
                    'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
                  ),
                enableRoutes: zod
                  .boolean()
                  .describe(
                    'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
                  ),
              })
              .describe('Team'),
            name: zod.string().describe('Route name'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(listRoutesResponseRoutesItemMediaMarkdownMax)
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
              .describe('Route description'),
            excerpt: zod
              .string()
              .optional()
              .describe(
                "Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter."
              ),
            thumbnailUrl: zod
              .string()
              .optional()
              .describe(
                "URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailExtent: zod
              .object({
                width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                height: zod.number().describe('Fraction of the side, in ]0, 1]'),
              })
              .optional()
              .describe(
                'Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.'
              ),
            distance: zod.number().describe('Distance in meters'),
            elevationGain: zod.number().describe('Total elevation gain in meters'),
            elevationLoss: zod.number().describe('Total elevation loss in meters'),
            elevationState: zod
              .enum(['PENDING', 'HD', 'FAST'])
              .describe(
                'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
              ),
            surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
            visibility: zod
              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
              .describe('Whether the route is public'),
            createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
            updatedAt: zod.iso
              .datetime({ offset: true })
              .describe(
                "Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it."
              ),
            deleted: zod.boolean().describe('Whether the route is soft-deleted'),
            commentCount: zod
              .int()
              .optional()
              .describe(
                'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
              ),
            tags: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Tag ID (TSID)'),
                    label: zod.string().describe('Label, at most 32 characters'),
                    color: zod
                      .enum([
                        'INDIGO',
                        'BLUE',
                        'GREEN',
                        'RED',
                        'YELLOW',
                        'ORANGE',
                        'GRAPE',
                        'TEAL',
                        'GRAY',
                      ])
                      .describe('Colour family'),
                  })
                  .describe('A team tag on a content')
              )
              .describe(
                "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
              ),
            gpsSyncStatuses: zod
              .array(
                zod
                  .object({
                    serviceType: zod
                      .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                      .describe('GPS service'),
                    state: zod
                      .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
                      .describe(
                        'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
                      ),
                    syncedAt: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the route was last sent to the service successfully. Absent while it never was.'
                      ),
                  })
                  .describe(
                    "Where the route stands at one of the caller's automatically synced services"
                  )
              )
              .optional()
              .describe(
                "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update)."
              ),
            permissions: zod
              .object({
                canEdit: zod
                  .boolean()
                  .describe(
                    "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
                  ),
                canDelete: zod
                  .boolean()
                  .describe(
                    'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
                  ),
                canRegister: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
                  ),
                canComment: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
                  ),
                canSeeParticipants: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
                  ),
                canReport: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
                  ),
                allowedVisibilities: zod
                  .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
                  .optional()
                  .describe(
                    "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
                  ),
                indexable: zod
                  .boolean()
                  .describe(
                    "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
                  ),
              })
              .describe(
                'What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.'
              ),
            start: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('First point of the route'),
            end: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Last point of the route'),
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
                "The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)"
              ),
            lastUsedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                "When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses."
              ),
            derivedFrom: zod
              .object({
                id: zod.string().describe('Parent route ID (TSID)'),
                slug: zod.string().describe('Parent route slug'),
                name: zod.string().describe('Parent route name'),
                sharedM: zod
                  .number()
                  .describe(
                    "Metres the variant shares with this route, at most the variant's distance"
                  ),
              })
              .optional()
              .describe(
                "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route)."
              ),
            createdForRideId: zod
              .string()
              .optional()
              .describe(
                "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
              ),
            createdForTripId: zod
              .string()
              .optional()
              .describe(
                'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
              ),
          })
          .describe('Route summary data')
      )
      .describe('List of routes'),
    total: zod.int().describe('Total number of routes'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated route list response')

/**
 * Create a new route by uploading a GPX file
 * @summary Create route
 */
export const CreateRouteParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createRouteBodyRouteNameMin = 3
export const createRouteBodyRouteNameMax = 200

export const createRouteBodyRouteNameRegExp = new RegExp('\\S')
export const createRouteBodyRouteMediaMarkdownMax = 100000

export const createRouteBodyRoutePointsItemLngMin = -180
export const createRouteBodyRoutePointsItemLngMax = 180

export const createRouteBodyRoutePointsItemLatMin = -90
export const createRouteBodyRoutePointsItemLatMax = 90

export const createRouteBodyRoutePointsMax = 100000

export const createRouteBodyRoutePlannerStateSourcesItemLineMax = 2000000

export const createRouteBodyRoutePlannerStateSourcesItemEleMax = 2000000

export const createRouteBodyRoutePlannerStateSourcesItemClimbMax = 2000000

export const createRouteBodyRoutePlannerStateSourcesItemShapeMax = 2000000

export const createRouteBodyRoutePlannerStateSourcesMax = 8

export const createRouteBodyRoutePlannerStateJunctionsMax = 2001

export const createRouteBodyRoutePlannerStatePiecesItemLineMax = 2000000

export const createRouteBodyRoutePlannerStatePiecesItemEleMax = 2000000

export const createRouteBodyRoutePlannerStatePiecesItemUnpavedItemFromMin = 0

export const createRouteBodyRoutePlannerStatePiecesItemUnpavedItemToMin = 1

export const createRouteBodyRoutePlannerStatePiecesItemUnpavedMax = 50000

export const createRouteBodyRoutePlannerStatePiecesItemShapeMax = 2000000

export const createRouteBodyRoutePlannerStatePiecesMax = 2000

export const createRouteBodyRouteWaypointsItemPositionLngMin = -180
export const createRouteBodyRouteWaypointsItemPositionLngMax = 180

export const createRouteBodyRouteWaypointsItemPositionLatMin = -90
export const createRouteBodyRouteWaypointsItemPositionLatMax = 90

export const createRouteBodyRouteWaypointsItemNameMax = 250

export const createRouteBodyRouteWaypointsItemDescriptionMax = 500

export const createRouteBodyRouteWaypointsItemDistanceMin = 0

export const createRouteBodyRouteWaypointsMax = 500

export const createRouteBodyRouteLineageParentSlugMax = 200

export const createRouteBodyRouteLineageParentSlugRegExp = new RegExp('\\S')
export const createRouteBodyRouteLineageSharedMMin = 0

export const createRouteBodyRouteTakeOverVariantsFromRouteSlugMax = 200

export const createRouteBodyRouteTakeOverVariantsFromRouteSlugRegExp = new RegExp('\\S')
export const createRouteBodyRouteTakeOverVariantsKeptMMin = 0

export const createRouteBodyRouteTakeOverVariantsVariantSlugsItemMax = 200

export const createRouteBodyRouteTakeOverVariantsVariantSlugsItemRegExp = new RegExp('\\S')
export const createRouteBodyRouteTakeOverVariantsVariantSlugsMax = 50

export const CreateRouteBody = zod.object({
  route: zod
    .object({
      name: zod
        .string()
        .min(createRouteBodyRouteNameMin)
        .max(createRouteBodyRouteNameMax)
        .regex(createRouteBodyRouteNameRegExp)
        .describe('Route name'),
      media: zod
        .object({
          markdown: zod.string().max(createRouteBodyRouteMediaMarkdownMax).describe('Markdown'),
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
        .describe('Media'),
      surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
      visibility: zod
        .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
        .describe('Whether the route is publicly visible'),
      points: zod
        .array(
          zod.object({
            lng: zod
              .number()
              .min(createRouteBodyRoutePointsItemLngMin)
              .max(createRouteBodyRoutePointsItemLngMax),
            lat: zod
              .number()
              .min(createRouteBodyRoutePointsItemLatMin)
              .max(createRouteBodyRoutePointsItemLatMax),
          })
        )
        .max(createRouteBodyRoutePointsMax)
        .optional()
        .describe('Points from frontend routing'),
      tagIds: zod
        .array(zod.string())
        .optional()
        .describe(
          "IDs (TSID) of the team's ROUTE tags the route carries, replacing the whole set — at most 10, each a tag of this team and of kind ROUTE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
        ),
      plannerState: zod
        .object({
          version: zod.int(),
          profile: zod.enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE']),
          sources: zod
            .array(
              zod.object({
                line: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStateSourcesItemLineMax)
                  .describe('Polyline (precision 6, latitude then longitude) of the source track'),
                ele: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStateSourcesItemEleMax)
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre), one value per point of line; absent: no elevation'
                  ),
                ascendScale: zod
                  .number()
                  .describe(
                    'Factor that recalibrates the raw climb of the source on a reference ascent (1 without reference); in ]0, 100]'
                  ),
                climb: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStateSourcesItemClimbMax)
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre), one value per point of line: the ascent accumulated up to each point, as the server measured it (dead-band, non-decreasing, within [0, 100 000 m]). Absent: the client derives it from ele. Requires ele'
                  ),
                shape: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStateSourcesItemShapeMax)
                  .optional()
                  .describe(
                    'Polyline (precision 6, latitude then longitude) of the raw track of the file, as GpxImportTrack.shape gave it, never edited. An imported piece is cut out of it by projecting its junctions (from and to still index line); absent or inconsistent with line: line'
                  ),
                generated: zod
                  .boolean()
                  .optional()
                  .describe(
                    'The source is a proposal of the team route generator, or a line the engine fitted on the road graph (POST /api/router/match, which reverses a drawn route), not a file: its imported pieces count as a drawing (PlannerState.drawn, the planner quota). A client sets it on a fitted source that comes from routed legs, so that a drawn route that is reversed keeps counting when saved. Absent: false'
                  ),
              })
            )
            .max(createRouteBodyRoutePlannerStateSourcesMax),
          junctions: zod
            .array(
              zod.object({
                kind: zod.enum(['CONTROL', 'JOIN']),
                lng: zod.number(),
                lat: zod.number(),
                ele: zod.number().optional(),
                source: zod
                  .int()
                  .optional()
                  .describe(
                    'Index of the source track this point comes from; with idx or not at all'
                  ),
                idx: zod.int().optional().describe('Index of this point in that source track'),
              })
            )
            .max(createRouteBodyRoutePlannerStateJunctionsMax),
          pieces: zod
            .array(
              zod.object({
                mode: zod.enum(['ROUTED', 'DIRECT', 'IMPORTED']),
                line: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStatePiecesItemLineMax)
                  .optional()
                  .describe('ROUTED and DIRECT: polyline6 of the points strictly inside the piece'),
                ele: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStatePiecesItemEleMax)
                  .optional()
                  .describe('ROUTED and DIRECT: one-dimension polyline of their elevations'),
                ascend: zod.number().optional().describe('ROUTED: climb of the piece in metres'),
                source: zod.int().optional().describe('IMPORTED: index of the source track'),
                from: zod
                  .int()
                  .optional()
                  .describe('IMPORTED: index in the source of the first junction'),
                to: zod
                  .int()
                  .optional()
                  .describe('IMPORTED: index in the source of the last junction'),
                unpaved: zod
                  .array(
                    zod
                      .object({
                        from: zod
                          .int()
                          .min(createRouteBodyRoutePlannerStatePiecesItemUnpavedItemFromMin),
                        to: zod
                          .int()
                          .min(createRouteBodyRoutePlannerStatePiecesItemUnpavedItemToMin),
                      })
                      .describe(
                        'Half-open run of unpaved edges [from, to) of a line; edge i joins points i and i + 1'
                      )
                  )
                  .max(createRouteBodyRoutePlannerStatePiecesItemUnpavedMax)
                  .optional()
                  .describe(
                    'ROUTED: runs of unpaved edges of the piece, half-open, ascending and disjoint; edge 0 joins the first junction to the first interior point, the last edge ends at the last junction. Absent: surface unknown'
                  ),
                shape: zod
                  .string()
                  .max(createRouteBodyRoutePlannerStatePiecesItemShapeMax)
                  .optional()
                  .describe(
                    "ROUTED: polyline6 of the router's raw geometry of the piece, RouterResponse.shape as the router answered it, never edited (its two ends may be kept: a point within 1 m of a junction is dropped). The saved track is derived from it rather than from line; absent or inconsistent with line (ends over 50 m from the junctions, length off by over 20 % + 200 m): line. Unpaved spans keep indexing the edges of line"
                  ),
              })
            )
            .max(createRouteBodyRoutePlannerStatePiecesMax),
        })
        .optional()
        .describe(
          'Editing state of the planner; the server derives the track from it. Not with points (400 PLANNER_STATE_INVALID); a gpxFile wins over it'
        ),
      waypoints: zod
        .array(
          zod
            .object({
              id: zod
                .string()
                .optional()
                .describe(
                  'Identifier of an existing waypoint, as returned by the API: it keeps its origin. Omitted or unknown: a new waypoint. Malformed or repeated: 400'
                ),
              position: zod
                .object({
                  lng: zod
                    .number()
                    .min(createRouteBodyRouteWaypointsItemPositionLngMin)
                    .max(createRouteBodyRouteWaypointsItemPositionLngMax),
                  lat: zod
                    .number()
                    .min(createRouteBodyRouteWaypointsItemPositionLatMin)
                    .max(createRouteBodyRouteWaypointsItemPositionLatMax),
                })
                .describe('Where the waypoint is'),
              type: zod
                .enum([
                  'REGROUP',
                  'SUPPLY',
                  'WATER',
                  'CAFE',
                  'TOILETS',
                  'DANGER',
                  'SUMMIT',
                  'VIEWPOINT',
                  'BIKE_SHOP',
                  'REAL_START',
                  'SPLIT',
                  'INFO',
                ])
                .describe('What the waypoint is'),
              name: zod
                .string()
                .max(createRouteBodyRouteWaypointsItemNameMax)
                .describe(
                  "Name, possibly empty (the type's label then shows on a device). The editor limits it to 40 characters; the API accepts what an import can bring, up to 250"
                ),
              description: zod
                .string()
                .max(createRouteBodyRouteWaypointsItemDescriptionMax)
                .optional()
                .describe('Free text, at most 500 characters'),
              distance: zod
                .number()
                .min(createRouteBodyRouteWaypointsItemDistanceMin)
                .optional()
                .describe(
                  'The distance in metres the editor shows the waypoint at. Only used to pick which passage of a route that goes by twice the waypoint belongs to: the server recomputes the distance itself'
                ),
              origin: zod
                .enum(['AUTHOR', 'IMPORTED'])
                .optional()
                .describe(
                  'Origin of a new waypoint, AUTHOR by default. Ignored for a waypoint that exists: it keeps its own'
                ),
            })
            .describe('A waypoint of a route, as sent by the editor')
        )
        .max(createRouteBodyRouteWaypointsMax)
        .optional()
        .describe(
          "The complete list of the route's waypoints, replacing them. Omitted: they stay as they are (placed again on the new track when the track changes, and a new GPX file replaces the imported ones and keeps the author's). When present it wins over the waypoints of a GPX file sent with it"
        ),
      excludedFromGenerator: zod
        .boolean()
        .optional()
        .describe(
          "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Omitted: false on a creation, left as it is on an update (clients older than 14.14.0 do not send it)"
        ),
      lineage: zod
        .object({
          parentSlug: zod
            .string()
            .max(createRouteBodyRouteLineageParentSlugMax)
            .regex(createRouteBodyRouteLineageParentSlugRegExp)
            .describe('Slug of the parent route, in the same team'),
          sharedM: zod
            .number()
            .min(createRouteBodyRouteLineageSharedMMin)
            .describe(
              "Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written."
            ),
        })
        .optional()
        .describe(
          "The route this one is a variant of, and the metres they share. Creation only: ignored on an update. The parent must be a route of the same team that the caller may read and that is not deleted, else 400 ROUTE_LINEAGE_INVALID. sharedM is read back capped at the route's distance (RouteDto.derivedFrom). Omitted: the route is a variant of none."
        ),
      takeOverVariants: zod
        .object({
          fromRouteSlug: zod
            .string()
            .max(createRouteBodyRouteTakeOverVariantsFromRouteSlugMax)
            .regex(createRouteBodyRouteTakeOverVariantsFromRouteSlugRegExp)
            .describe('Slug of the route the new route is the realigned copy of'),
          keptM: zod
            .number()
            .min(createRouteBodyRouteTakeOverVariantsKeptMMin)
            .describe(
              'Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.'
            ),
          variantSlugs: zod
            .array(
              zod
                .string()
                .max(createRouteBodyRouteTakeOverVariantsVariantSlugsItemMax)
                .regex(createRouteBodyRouteTakeOverVariantsVariantSlugsItemRegExp)
            )
            .max(createRouteBodyRouteTakeOverVariantsVariantSlugsMax)
            .describe('Slugs of the variants to take over, at most 50'),
        })
        .optional()
        .describe(
          'The new route is the realigned copy of takeOverVariants.fromRouteSlug: each listed route of the same team that is a variant of it and is not deleted becomes a variant of the new route, its shared length capped at keptM. Others are skipped, without error. Creation only: ignored on an update.'
        ),
    })
    .optional()
    .describe('Route update request'),
  gpxFile: zod.instanceof(Blob).optional(),
})

export const createRouteResponseMediaMarkdownMax = 100000

export const CreateRouteResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(createRouteResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Route description'),
    excerpt: zod
      .string()
      .optional()
      .describe(
        "Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter."
      ),
    thumbnailUrl: zod
      .string()
      .optional()
      .describe(
        "URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only."
      ),
    thumbnailExtent: zod
      .object({
        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
      })
      .optional()
      .describe(
        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.'
      ),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso
      .datetime({ offset: true })
      .describe(
        "Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it."
      ),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update)."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.'
      ),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('First point of the route'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Last point of the route'),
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
        "The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)"
      ),
    lastUsedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        "When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Route summary data')

/**
 * Extent enclosing the team's routes, so a map can open framed on them. Accepts the same filters as the route list, minus sorting and pagination. Yields a null box when no route matches.
 * @summary Team routes bounding box
 */
export const GetRoutesBoundsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRoutesBoundsQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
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
  search: zod.string().optional().describe('Search by name/markdown'),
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

export const GetRoutesBoundsResponse = zod
  .object({
    bounds: zod
      .object({
        minLon: zod.number().describe('Western edge'),
        minLat: zod.number().describe('Southern edge'),
        maxLon: zod.number().describe('Eastern edge'),
        maxLat: zod.number().describe('Northern edge'),
      })
      .optional()
      .describe('Bounding box, or null when no route matches'),
  })
  .describe('Bounding box of the routes matching a filter set')

/**
 * The detail of every requested 'slug' that exists and the caller may read, in one round-trip — built for the screens that load several routes together (a ride's stages, a comparison view), which would otherwise cost one request per route. Each row is exactly what the single-route endpoint returns, geometry included (track surfaces too, read for the whole batch at once). Unknown slugs and slugs the caller may not read are silently left out of the answer rather than failing the whole batch. Set 'geometry' to false for the screens that only need each route's name and figures. The response also carries the bounding box of the track geometry actually sent back (waypoints are excluded, so an imported meeting-point or car-park waypoint far off the track cannot widen it), so a map can frame the batch without a second request.
 * @summary Get several routes' details at once
 */
export const GetRoutesBulkParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRoutesBulkQueryGeometryDefault = true

export const GetRoutesBulkQueryParams = zod.object({
  geometry: zod
    .boolean()
    .default(getRoutesBulkQueryGeometryDefault)
    .describe(
      "Whether to include each route's track geometry. False answers metadata only — name, distances, media, asset links — with an empty 'tracks' array and no 'extent', for the screens that name routes without drawing them."
    ),
  slug: zod
    .array(zod.string())
    .optional()
    .describe(
      "Route slug to include, repeatable. Capped at 50, and at 15 when 'geometry' is true (the default): a client with more routes to draw splits them into several calls. Unknown slugs and slugs the caller may not read are silently omitted from the response rather than erroring. Unlike GET /{routeSlug}, a slug that was renamed is also omitted rather than followed to the route's current slug: the single-route endpoint falls back to the rename history, this one does not. Same 'omit, never fail' contract as an unknown or unreadable slug, just for a different reason."
    ),
})

export const getRoutesBulkResponseRoutesItemMediaMarkdownMax = 100000

export const GetRoutesBulkResponse = zod
  .object({
    routes: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Route ID (TSID)'),
            slug: zod.string().describe('Route slug'),
            team: zod
              .object({
                id: zod.string().describe('Team ID (TSID)'),
                name: zod.string().describe('Team name'),
                slug: zod.string().describe('Team URL slug'),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Whether the team is public'),
                logoUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                accessible: zod
                  .boolean()
                  .describe(
                    'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
                  ),
                enableRoutes: zod
                  .boolean()
                  .describe(
                    'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
                  ),
              })
              .describe('Team'),
            name: zod.string().describe('Route name'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(getRoutesBulkResponseRoutesItemMediaMarkdownMax)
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
              .describe('Media'),
            distance: zod.number().describe('Distance in meters'),
            elevationGain: zod.number().describe('Total elevation gain in meters'),
            elevationLoss: zod.number().describe('Total elevation loss in meters'),
            elevationState: zod
              .enum(['PENDING', 'HD', 'FAST'])
              .describe(
                'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
              ),
            surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
            visibility: zod
              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
              .describe('Whether the route is public'),
            start: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Location coordinates [longitude, latitude]'),
            end: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Location coordinates [longitude, latitude]'),
            createdBy: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe(
                'Creator user. Absent when the caller is not a member of the team: member names are never sent to anyone else.'
              ),
            createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
            updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
            tracks: zod
              .array(
                zod
                  .object({
                    line: zod.object({
                      type: zod.enum(['LineString']),
                      coordinates: zod
                        .array(zod.array(zod.number()))
                        .describe(
                          "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
                        ),
                    }),
                    climbs: zod
                      .array(
                        zod
                          .object({
                            startDistance: zod
                              .int()
                              .describe('Start distance from route start in meters'),
                            endDistance: zod
                              .int()
                              .describe('End distance from route start in meters'),
                            elevationGain: zod.int().describe('Elevation gain in meters'),
                            averageGradient: zod.number().describe('Average gradient percentage'),
                            maxGradient: zod
                              .number()
                              .describe(
                                'Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m'
                              ),
                            category: zod
                              .enum(['HC', 'CAT1', 'CAT2', 'CAT3', 'CAT4'])
                              .optional()
                              .describe(
                                'Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.'
                              ),
                            parts: zod
                              .array(
                                zod
                                  .object({
                                    startDistance: zod
                                      .int()
                                      .describe('Start distance from route start in meters'),
                                    endDistance: zod
                                      .int()
                                      .describe('End distance from route start in meters'),
                                    elevationGain: zod.int().describe('Elevation gain in meters'),
                                    grade: zod.number().describe('Gradient percentage'),
                                  })
                                  .describe('Climb part information')
                              )
                              .describe('Gradient segments making up the climb'),
                            name: zod
                              .string()
                              .optional()
                              .describe(
                                'Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.'
                              ),
                            nameSource: zod
                              .enum(['WAYPOINT', 'OSM'])
                              .optional()
                              .describe(
                                "Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is."
                              ),
                            namePlace: zod
                              .string()
                              .optional()
                              .describe(
                                'The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.'
                              ),
                            nameKind: zod
                              .enum(['COTE', 'MONTEE'])
                              .optional()
                              .describe(
                                'The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.'
                              ),
                          })
                          .describe('Climb segment information')
                      )
                      .describe('List of climbs on the route'),
                    surfaceState: zod
                      .enum(['PENDING', 'READY', 'UNAVAILABLE'])
                      .optional()
                      .describe(
                        'Where the surface of the track stands. Absent: never computed (a track saved before the feature, or the feature off), or not included (bulk endpoint with geometry=false, which carries no track)'
                      ),
                    surfaces: zod
                      .array(
                        zod
                          .object({
                            from: zod.number().describe('Start, metres along the track'),
                            to: zod.number().describe('End, metres along the track'),
                            surface: zod.enum([
                              'PAVED',
                              'PAVED_ROUGH',
                              'GRAVEL',
                              'DIRT',
                              'PATH',
                              'UNKNOWN',
                              'OFF_NETWORK',
                            ]),
                            traffic: zod
                              .enum(['CALM', 'MODERATE', 'BUSY', 'HEAVY'])
                              .optional()
                              .describe(
                                'The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown'
                              ),
                          })
                          .describe(
                            'A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic'
                          )
                      )
                      .optional()
                      .describe(
                        "Surface along the track when surfaceState is READY: contiguous spans from 0 to the track's length, adjacent spans of the same class merged. Derived from OpenStreetMap (© OpenStreetMap contributors, ODbL), VersaTiles vector tiles"
                      ),
                  })
                  .describe('GPX track with track points')
              )
              .describe(
                "Tracks, with the stored geometry untouched — every coordinate carries longitude, latitude, elevation and cumulative distance in meters. Empty when the bulk endpoint was called with 'geometry=false'."
              ),
            waypoints: zod
              .array(
                zod
                  .object({
                    geometry: zod
                      .object({
                        type: zod.enum(['Point']),
                        coordinates: zod
                          .array(zod.number())
                          .describe('Coordinates [longitude, latitude]'),
                      })
                      .describe('Location coordinates [longitude, latitude]'),
                    name: zod.string().describe('Name, possibly empty'),
                    id: zod
                      .string()
                      .optional()
                      .describe(
                        'Identifier (TSID) of the waypoint, to send back in the request so that it keeps its origin. Null for a waypoint of a GPX file not saved yet'
                      ),
                    type: zod
                      .enum([
                        'REGROUP',
                        'SUPPLY',
                        'WATER',
                        'CAFE',
                        'TOILETS',
                        'DANGER',
                        'SUMMIT',
                        'VIEWPOINT',
                        'BIKE_SHOP',
                        'REAL_START',
                        'SPLIT',
                        'INFO',
                      ])
                      .describe('What the waypoint is'),
                    description: zod
                      .string()
                      .optional()
                      .describe('Free text, at most 500 characters'),
                    distance: zod
                      .number()
                      .optional()
                      .describe(
                        'Metres from the start along the tracks in order (cumulated from one track to the next, in the order of their ids). Null for a waypoint more than 50 m from the track'
                      ),
                    origin: zod
                      .enum(['AUTHOR', 'IMPORTED'])
                      .describe(
                        "Who put the waypoint: its AUTHOR in the editor, or a GPX file it was IMPORTED from. A new GPX file replaces the imported ones and keeps the author's"
                      ),
                  })
                  .describe(
                    'A waypoint of a route. Its geometry is where the author put it: its own position, never its projection on the track'
                  )
              )
              .describe('Waypoints'),
            deleted: zod.boolean().describe('Whether the route is soft-deleted'),
            commentCount: zod
              .int()
              .optional()
              .describe(
                'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
              ),
            tags: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Tag ID (TSID)'),
                    label: zod.string().describe('Label, at most 32 characters'),
                    color: zod
                      .enum([
                        'INDIGO',
                        'BLUE',
                        'GREEN',
                        'RED',
                        'YELLOW',
                        'ORANGE',
                        'GRAPE',
                        'TEAL',
                        'GRAY',
                      ])
                      .describe('Colour family'),
                  })
                  .describe('A team tag on a content')
              )
              .describe(
                "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
              ),
            gpsSyncStatuses: zod
              .array(
                zod
                  .object({
                    serviceType: zod
                      .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                      .describe('GPS service'),
                    state: zod
                      .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
                      .describe(
                        'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
                      ),
                    syncedAt: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the route was last sent to the service successfully. Absent while it never was.'
                      ),
                  })
                  .describe(
                    "Where the route stands at one of the caller's automatically synced services"
                  )
              )
              .optional()
              .describe(
                "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it."
              ),
            permissions: zod
              .object({
                canEdit: zod
                  .boolean()
                  .describe(
                    "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
                  ),
                canDelete: zod
                  .boolean()
                  .describe(
                    'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
                  ),
                canRegister: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
                  ),
                canComment: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
                  ),
                canSeeParticipants: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
                  ),
                canReport: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
                  ),
                allowedVisibilities: zod
                  .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
                  .optional()
                  .describe(
                    "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
                  ),
                indexable: zod
                  .boolean()
                  .describe(
                    "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
                  ),
              })
              .describe(
                'What the caller may do with the route: edit, delete, comment, and the visibilities it may be saved with (allowedVisibilities, on this detail only).'
              ),
            excludedFromGenerator: zod
              .boolean()
              .optional()
              .describe(
                "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Always sent; absent means false for a client reading an older payload."
              ),
            derivedFrom: zod
              .object({
                id: zod.string().describe('Parent route ID (TSID)'),
                slug: zod.string().describe('Parent route slug'),
                name: zod.string().describe('Parent route name'),
                sharedM: zod
                  .number()
                  .describe(
                    "Metres the variant shares with this route, at most the variant's distance"
                  ),
              })
              .optional()
              .describe(
                "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller may not read it, and in responses that do not report it (a trip stage's route)."
              ),
            createdForRideId: zod
              .string()
              .optional()
              .describe(
                "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
              ),
            createdForTripId: zod
              .string()
              .optional()
              .describe(
                'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
              ),
          })
          .describe('Detailed route information')
      )
      .describe('Route details, one per readable requested slug'),
    extent: zod
      .object({
        minLon: zod.number().describe('Western edge'),
        minLat: zod.number().describe('Southern edge'),
        maxLon: zod.number().describe('Eastern edge'),
        maxLat: zod.number().describe('Northern edge'),
      })
      .optional()
      .describe('Bounding box of every returned route, or null when routes is empty'),
  })
  .describe('Detail of several routes fetched at once, plus their combined extent')

/**
 * How many of the team's routes match the filters, with none of them read. Accepts exactly the same filters as the route list, minus sorting and pagination, so the figure and the list it opens can never disagree. Meant for a filter sheet that wants to announce its result count before the user commits to it.
 * @summary Count routes
 */
export const CountRoutesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const CountRoutesQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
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
  search: zod.string().optional().describe('Search by name/markdown'),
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

export const CountRoutesResponse = zod
  .object({
    total: zod.int().describe('Total number of matching items'),
  })
  .describe('Number of items matching a filter set')

/**
 * Mapbox vector tile holding the team's ridden routes, layer 'heat': one feature per track, with properties 'slug', 'name' and 'rides', the number of the team's published rides and trips that rode the route before now (a ride counts once however many of its groups took the route; a trip counts through its own route or a stage). Routes no ride used are left out. Accepts the same filters as the route tile. Members of the team and platform admins only. Fetched directly by the map renderer: a browser authenticates with its session cookie, any other client with the 't' tile token.
 * @summary Team routes heat tile
 */
export const RoutesHeatTileParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  x: zod.int().describe('Tile column'),
  y: zod.int().describe('Tile row'),
  z: zod.int().describe('Zoom level'),
})

export const RoutesHeatTileQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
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
  search: zod.string().optional().describe('Search by name/markdown'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
    ),
  t: zod
    .string()
    .optional()
    .describe(
      'Tile token from POST /api/tiles/token, for clients whose map renderer cannot carry an Authorization header. Omitted, the request falls back to the session cookie and then to the anonymous visitor.'
    ),
  tags: zod
    .array(zod.string())
    .optional()
    .describe(
      "Only the routes carrying at least one of these tags — ids (TSID) of the team's ROUTE tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing."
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

export const RoutesHeatTileResponse = zod.unknown()

/**
 * Mapbox vector tile holding the team's routes, layer 'routes'. Accepts the same filters as the route list, minus sorting and pagination, which a tile has no use for. Fetched directly by the map renderer, outside the authenticated HTTP stack: a browser authenticates with its session cookie, any other client with the 't' tile token.
 * @summary Team routes vector tile
 */
export const RoutesTileParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  x: zod.int().describe('Tile column'),
  y: zod.int().describe('Tile row'),
  z: zod.int().describe('Zoom level'),
})

export const RoutesTileQueryParams = zod.object({
  hilliness: zod
    .enum(['FLAT', 'HILLY', 'MOUNTAINOUS'])
    .optional()
    .describe('Hilliness preset (FLAT, HILLY, MOUNTAINOUS)'),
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
  search: zod.string().optional().describe('Search by name/markdown'),
  surfaceType: zod
    .array(zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']))
    .optional()
    .describe(
      'Filter by surface type; repeat it for any of several (surfaceType=GRAVEL&surfaceType=MIXED)'
    ),
  t: zod
    .string()
    .optional()
    .describe(
      'Tile token from POST /api/tiles/token, for clients whose map renderer cannot carry an Authorization header. Omitted, the request falls back to the session cookie and then to the anonymous visitor.'
    ),
  tags: zod
    .array(zod.string())
    .optional()
    .describe(
      "Only the routes carrying at least one of these tags — ids (TSID) of the team's ROUTE tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing."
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

export const RoutesTileResponse = zod.unknown()

/**
 * Update route metadata (name, markdown, etc.) and optionally replace the GPX file. If a new GPX file is provided, the old track data and climbs will be replaced.
 * @summary Update route
 */
export const UpdateRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const updateRouteBodyRouteNameMin = 3
export const updateRouteBodyRouteNameMax = 200

export const updateRouteBodyRouteNameRegExp = new RegExp('\\S')
export const updateRouteBodyRouteMediaMarkdownMax = 100000

export const updateRouteBodyRoutePointsItemLngMin = -180
export const updateRouteBodyRoutePointsItemLngMax = 180

export const updateRouteBodyRoutePointsItemLatMin = -90
export const updateRouteBodyRoutePointsItemLatMax = 90

export const updateRouteBodyRoutePointsMax = 100000

export const updateRouteBodyRoutePlannerStateSourcesItemLineMax = 2000000

export const updateRouteBodyRoutePlannerStateSourcesItemEleMax = 2000000

export const updateRouteBodyRoutePlannerStateSourcesItemClimbMax = 2000000

export const updateRouteBodyRoutePlannerStateSourcesItemShapeMax = 2000000

export const updateRouteBodyRoutePlannerStateSourcesMax = 8

export const updateRouteBodyRoutePlannerStateJunctionsMax = 2001

export const updateRouteBodyRoutePlannerStatePiecesItemLineMax = 2000000

export const updateRouteBodyRoutePlannerStatePiecesItemEleMax = 2000000

export const updateRouteBodyRoutePlannerStatePiecesItemUnpavedItemFromMin = 0

export const updateRouteBodyRoutePlannerStatePiecesItemUnpavedItemToMin = 1

export const updateRouteBodyRoutePlannerStatePiecesItemUnpavedMax = 50000

export const updateRouteBodyRoutePlannerStatePiecesItemShapeMax = 2000000

export const updateRouteBodyRoutePlannerStatePiecesMax = 2000

export const updateRouteBodyRouteWaypointsItemPositionLngMin = -180
export const updateRouteBodyRouteWaypointsItemPositionLngMax = 180

export const updateRouteBodyRouteWaypointsItemPositionLatMin = -90
export const updateRouteBodyRouteWaypointsItemPositionLatMax = 90

export const updateRouteBodyRouteWaypointsItemNameMax = 250

export const updateRouteBodyRouteWaypointsItemDescriptionMax = 500

export const updateRouteBodyRouteWaypointsItemDistanceMin = 0

export const updateRouteBodyRouteWaypointsMax = 500

export const updateRouteBodyRouteLineageParentSlugMax = 200

export const updateRouteBodyRouteLineageParentSlugRegExp = new RegExp('\\S')
export const updateRouteBodyRouteLineageSharedMMin = 0

export const updateRouteBodyRouteTakeOverVariantsFromRouteSlugMax = 200

export const updateRouteBodyRouteTakeOverVariantsFromRouteSlugRegExp = new RegExp('\\S')
export const updateRouteBodyRouteTakeOverVariantsKeptMMin = 0

export const updateRouteBodyRouteTakeOverVariantsVariantSlugsItemMax = 200

export const updateRouteBodyRouteTakeOverVariantsVariantSlugsItemRegExp = new RegExp('\\S')
export const updateRouteBodyRouteTakeOverVariantsVariantSlugsMax = 50

export const UpdateRouteBody = zod.object({
  route: zod
    .object({
      name: zod
        .string()
        .min(updateRouteBodyRouteNameMin)
        .max(updateRouteBodyRouteNameMax)
        .regex(updateRouteBodyRouteNameRegExp)
        .describe('Route name'),
      media: zod
        .object({
          markdown: zod.string().max(updateRouteBodyRouteMediaMarkdownMax).describe('Markdown'),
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
        .describe('Media'),
      surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
      visibility: zod
        .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
        .describe('Whether the route is publicly visible'),
      points: zod
        .array(
          zod.object({
            lng: zod
              .number()
              .min(updateRouteBodyRoutePointsItemLngMin)
              .max(updateRouteBodyRoutePointsItemLngMax),
            lat: zod
              .number()
              .min(updateRouteBodyRoutePointsItemLatMin)
              .max(updateRouteBodyRoutePointsItemLatMax),
          })
        )
        .max(updateRouteBodyRoutePointsMax)
        .optional()
        .describe('Points from frontend routing'),
      tagIds: zod
        .array(zod.string())
        .optional()
        .describe(
          "IDs (TSID) of the team's ROUTE tags the route carries, replacing the whole set — at most 10, each a tag of this team and of kind ROUTE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
        ),
      plannerState: zod
        .object({
          version: zod.int(),
          profile: zod.enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE']),
          sources: zod
            .array(
              zod.object({
                line: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStateSourcesItemLineMax)
                  .describe('Polyline (precision 6, latitude then longitude) of the source track'),
                ele: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStateSourcesItemEleMax)
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre), one value per point of line; absent: no elevation'
                  ),
                ascendScale: zod
                  .number()
                  .describe(
                    'Factor that recalibrates the raw climb of the source on a reference ascent (1 without reference); in ]0, 100]'
                  ),
                climb: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStateSourcesItemClimbMax)
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre), one value per point of line: the ascent accumulated up to each point, as the server measured it (dead-band, non-decreasing, within [0, 100 000 m]). Absent: the client derives it from ele. Requires ele'
                  ),
                shape: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStateSourcesItemShapeMax)
                  .optional()
                  .describe(
                    'Polyline (precision 6, latitude then longitude) of the raw track of the file, as GpxImportTrack.shape gave it, never edited. An imported piece is cut out of it by projecting its junctions (from and to still index line); absent or inconsistent with line: line'
                  ),
                generated: zod
                  .boolean()
                  .optional()
                  .describe(
                    'The source is a proposal of the team route generator, or a line the engine fitted on the road graph (POST /api/router/match, which reverses a drawn route), not a file: its imported pieces count as a drawing (PlannerState.drawn, the planner quota). A client sets it on a fitted source that comes from routed legs, so that a drawn route that is reversed keeps counting when saved. Absent: false'
                  ),
              })
            )
            .max(updateRouteBodyRoutePlannerStateSourcesMax),
          junctions: zod
            .array(
              zod.object({
                kind: zod.enum(['CONTROL', 'JOIN']),
                lng: zod.number(),
                lat: zod.number(),
                ele: zod.number().optional(),
                source: zod
                  .int()
                  .optional()
                  .describe(
                    'Index of the source track this point comes from; with idx or not at all'
                  ),
                idx: zod.int().optional().describe('Index of this point in that source track'),
              })
            )
            .max(updateRouteBodyRoutePlannerStateJunctionsMax),
          pieces: zod
            .array(
              zod.object({
                mode: zod.enum(['ROUTED', 'DIRECT', 'IMPORTED']),
                line: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStatePiecesItemLineMax)
                  .optional()
                  .describe('ROUTED and DIRECT: polyline6 of the points strictly inside the piece'),
                ele: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStatePiecesItemEleMax)
                  .optional()
                  .describe('ROUTED and DIRECT: one-dimension polyline of their elevations'),
                ascend: zod.number().optional().describe('ROUTED: climb of the piece in metres'),
                source: zod.int().optional().describe('IMPORTED: index of the source track'),
                from: zod
                  .int()
                  .optional()
                  .describe('IMPORTED: index in the source of the first junction'),
                to: zod
                  .int()
                  .optional()
                  .describe('IMPORTED: index in the source of the last junction'),
                unpaved: zod
                  .array(
                    zod
                      .object({
                        from: zod
                          .int()
                          .min(updateRouteBodyRoutePlannerStatePiecesItemUnpavedItemFromMin),
                        to: zod
                          .int()
                          .min(updateRouteBodyRoutePlannerStatePiecesItemUnpavedItemToMin),
                      })
                      .describe(
                        'Half-open run of unpaved edges [from, to) of a line; edge i joins points i and i + 1'
                      )
                  )
                  .max(updateRouteBodyRoutePlannerStatePiecesItemUnpavedMax)
                  .optional()
                  .describe(
                    'ROUTED: runs of unpaved edges of the piece, half-open, ascending and disjoint; edge 0 joins the first junction to the first interior point, the last edge ends at the last junction. Absent: surface unknown'
                  ),
                shape: zod
                  .string()
                  .max(updateRouteBodyRoutePlannerStatePiecesItemShapeMax)
                  .optional()
                  .describe(
                    "ROUTED: polyline6 of the router's raw geometry of the piece, RouterResponse.shape as the router answered it, never edited (its two ends may be kept: a point within 1 m of a junction is dropped). The saved track is derived from it rather than from line; absent or inconsistent with line (ends over 50 m from the junctions, length off by over 20 % + 200 m): line. Unpaved spans keep indexing the edges of line"
                  ),
              })
            )
            .max(updateRouteBodyRoutePlannerStatePiecesMax),
        })
        .optional()
        .describe(
          'Editing state of the planner; the server derives the track from it. Not with points (400 PLANNER_STATE_INVALID); a gpxFile wins over it'
        ),
      waypoints: zod
        .array(
          zod
            .object({
              id: zod
                .string()
                .optional()
                .describe(
                  'Identifier of an existing waypoint, as returned by the API: it keeps its origin. Omitted or unknown: a new waypoint. Malformed or repeated: 400'
                ),
              position: zod
                .object({
                  lng: zod
                    .number()
                    .min(updateRouteBodyRouteWaypointsItemPositionLngMin)
                    .max(updateRouteBodyRouteWaypointsItemPositionLngMax),
                  lat: zod
                    .number()
                    .min(updateRouteBodyRouteWaypointsItemPositionLatMin)
                    .max(updateRouteBodyRouteWaypointsItemPositionLatMax),
                })
                .describe('Where the waypoint is'),
              type: zod
                .enum([
                  'REGROUP',
                  'SUPPLY',
                  'WATER',
                  'CAFE',
                  'TOILETS',
                  'DANGER',
                  'SUMMIT',
                  'VIEWPOINT',
                  'BIKE_SHOP',
                  'REAL_START',
                  'SPLIT',
                  'INFO',
                ])
                .describe('What the waypoint is'),
              name: zod
                .string()
                .max(updateRouteBodyRouteWaypointsItemNameMax)
                .describe(
                  "Name, possibly empty (the type's label then shows on a device). The editor limits it to 40 characters; the API accepts what an import can bring, up to 250"
                ),
              description: zod
                .string()
                .max(updateRouteBodyRouteWaypointsItemDescriptionMax)
                .optional()
                .describe('Free text, at most 500 characters'),
              distance: zod
                .number()
                .min(updateRouteBodyRouteWaypointsItemDistanceMin)
                .optional()
                .describe(
                  'The distance in metres the editor shows the waypoint at. Only used to pick which passage of a route that goes by twice the waypoint belongs to: the server recomputes the distance itself'
                ),
              origin: zod
                .enum(['AUTHOR', 'IMPORTED'])
                .optional()
                .describe(
                  'Origin of a new waypoint, AUTHOR by default. Ignored for a waypoint that exists: it keeps its own'
                ),
            })
            .describe('A waypoint of a route, as sent by the editor')
        )
        .max(updateRouteBodyRouteWaypointsMax)
        .optional()
        .describe(
          "The complete list of the route's waypoints, replacing them. Omitted: they stay as they are (placed again on the new track when the track changes, and a new GPX file replaces the imported ones and keeps the author's). When present it wins over the waypoints of a GPX file sent with it"
        ),
      excludedFromGenerator: zod
        .boolean()
        .optional()
        .describe(
          "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Omitted: false on a creation, left as it is on an update (clients older than 14.14.0 do not send it)"
        ),
      lineage: zod
        .object({
          parentSlug: zod
            .string()
            .max(updateRouteBodyRouteLineageParentSlugMax)
            .regex(updateRouteBodyRouteLineageParentSlugRegExp)
            .describe('Slug of the parent route, in the same team'),
          sharedM: zod
            .number()
            .min(updateRouteBodyRouteLineageSharedMMin)
            .describe(
              "Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written."
            ),
        })
        .optional()
        .describe(
          "The route this one is a variant of, and the metres they share. Creation only: ignored on an update. The parent must be a route of the same team that the caller may read and that is not deleted, else 400 ROUTE_LINEAGE_INVALID. sharedM is read back capped at the route's distance (RouteDto.derivedFrom). Omitted: the route is a variant of none."
        ),
      takeOverVariants: zod
        .object({
          fromRouteSlug: zod
            .string()
            .max(updateRouteBodyRouteTakeOverVariantsFromRouteSlugMax)
            .regex(updateRouteBodyRouteTakeOverVariantsFromRouteSlugRegExp)
            .describe('Slug of the route the new route is the realigned copy of'),
          keptM: zod
            .number()
            .min(updateRouteBodyRouteTakeOverVariantsKeptMMin)
            .describe(
              'Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.'
            ),
          variantSlugs: zod
            .array(
              zod
                .string()
                .max(updateRouteBodyRouteTakeOverVariantsVariantSlugsItemMax)
                .regex(updateRouteBodyRouteTakeOverVariantsVariantSlugsItemRegExp)
            )
            .max(updateRouteBodyRouteTakeOverVariantsVariantSlugsMax)
            .describe('Slugs of the variants to take over, at most 50'),
        })
        .optional()
        .describe(
          'The new route is the realigned copy of takeOverVariants.fromRouteSlug: each listed route of the same team that is a variant of it and is not deleted becomes a variant of the new route, its shared length capped at keptM. Others are skipped, without error. Creation only: ignored on an update.'
        ),
    })
    .optional()
    .describe('Route update request'),
  gpxFile: zod.instanceof(Blob).optional(),
})

export const updateRouteResponseMediaMarkdownMax = 100000

export const UpdateRouteResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(updateRouteResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Route description'),
    excerpt: zod
      .string()
      .optional()
      .describe(
        "Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter."
      ),
    thumbnailUrl: zod
      .string()
      .optional()
      .describe(
        "URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only."
      ),
    thumbnailExtent: zod
      .object({
        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
      })
      .optional()
      .describe(
        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.'
      ),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso
      .datetime({ offset: true })
      .describe(
        "Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it."
      ),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update)."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.'
      ),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('First point of the route'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Last point of the route'),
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
        "The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)"
      ),
    lastUsedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        "When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Route summary data')

/**
 * Get detailed route information including GPS coordinates and statistics. The track is returned exactly as stored — already resampled and Douglas-Peucker-filtered at import, which lands it at roughly one point every 90 m. Every coordinate carries longitude, latitude, elevation and cumulative distance in meters, so a client can draw both the line and its elevation profile from this one payload.
 * @summary Get route details
 */
export const GetRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRouteResponseMediaMarkdownMax = 100000

export const GetRouteResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(getRouteResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Media'),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    createdBy: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .optional()
      .describe(
        'Creator user. Absent when the caller is not a member of the team: member names are never sent to anyone else.'
      ),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    tracks: zod
      .array(
        zod
          .object({
            line: zod.object({
              type: zod.enum(['LineString']),
              coordinates: zod
                .array(zod.array(zod.number()))
                .describe(
                  "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
                ),
            }),
            climbs: zod
              .array(
                zod
                  .object({
                    startDistance: zod.int().describe('Start distance from route start in meters'),
                    endDistance: zod.int().describe('End distance from route start in meters'),
                    elevationGain: zod.int().describe('Elevation gain in meters'),
                    averageGradient: zod.number().describe('Average gradient percentage'),
                    maxGradient: zod
                      .number()
                      .describe(
                        'Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m'
                      ),
                    category: zod
                      .enum(['HC', 'CAT1', 'CAT2', 'CAT3', 'CAT4'])
                      .optional()
                      .describe(
                        'Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.'
                      ),
                    parts: zod
                      .array(
                        zod
                          .object({
                            startDistance: zod
                              .int()
                              .describe('Start distance from route start in meters'),
                            endDistance: zod
                              .int()
                              .describe('End distance from route start in meters'),
                            elevationGain: zod.int().describe('Elevation gain in meters'),
                            grade: zod.number().describe('Gradient percentage'),
                          })
                          .describe('Climb part information')
                      )
                      .describe('Gradient segments making up the climb'),
                    name: zod
                      .string()
                      .optional()
                      .describe(
                        'Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.'
                      ),
                    nameSource: zod
                      .enum(['WAYPOINT', 'OSM'])
                      .optional()
                      .describe(
                        "Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is."
                      ),
                    namePlace: zod
                      .string()
                      .optional()
                      .describe(
                        'The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.'
                      ),
                    nameKind: zod
                      .enum(['COTE', 'MONTEE'])
                      .optional()
                      .describe(
                        'The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.'
                      ),
                  })
                  .describe('Climb segment information')
              )
              .describe('List of climbs on the route'),
            surfaceState: zod
              .enum(['PENDING', 'READY', 'UNAVAILABLE'])
              .optional()
              .describe(
                'Where the surface of the track stands. Absent: never computed (a track saved before the feature, or the feature off), or not included (bulk endpoint with geometry=false, which carries no track)'
              ),
            surfaces: zod
              .array(
                zod
                  .object({
                    from: zod.number().describe('Start, metres along the track'),
                    to: zod.number().describe('End, metres along the track'),
                    surface: zod.enum([
                      'PAVED',
                      'PAVED_ROUGH',
                      'GRAVEL',
                      'DIRT',
                      'PATH',
                      'UNKNOWN',
                      'OFF_NETWORK',
                    ]),
                    traffic: zod
                      .enum(['CALM', 'MODERATE', 'BUSY', 'HEAVY'])
                      .optional()
                      .describe(
                        'The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown'
                      ),
                  })
                  .describe(
                    'A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic'
                  )
              )
              .optional()
              .describe(
                "Surface along the track when surfaceState is READY: contiguous spans from 0 to the track's length, adjacent spans of the same class merged. Derived from OpenStreetMap (© OpenStreetMap contributors, ODbL), VersaTiles vector tiles"
              ),
          })
          .describe('GPX track with track points')
      )
      .describe(
        "Tracks, with the stored geometry untouched — every coordinate carries longitude, latitude, elevation and cumulative distance in meters. Empty when the bulk endpoint was called with 'geometry=false'."
      ),
    waypoints: zod
      .array(
        zod
          .object({
            geometry: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .describe('Location coordinates [longitude, latitude]'),
            name: zod.string().describe('Name, possibly empty'),
            id: zod
              .string()
              .optional()
              .describe(
                'Identifier (TSID) of the waypoint, to send back in the request so that it keeps its origin. Null for a waypoint of a GPX file not saved yet'
              ),
            type: zod
              .enum([
                'REGROUP',
                'SUPPLY',
                'WATER',
                'CAFE',
                'TOILETS',
                'DANGER',
                'SUMMIT',
                'VIEWPOINT',
                'BIKE_SHOP',
                'REAL_START',
                'SPLIT',
                'INFO',
              ])
              .describe('What the waypoint is'),
            description: zod.string().optional().describe('Free text, at most 500 characters'),
            distance: zod
              .number()
              .optional()
              .describe(
                'Metres from the start along the tracks in order (cumulated from one track to the next, in the order of their ids). Null for a waypoint more than 50 m from the track'
              ),
            origin: zod
              .enum(['AUTHOR', 'IMPORTED'])
              .describe(
                "Who put the waypoint: its AUTHOR in the editor, or a GPX file it was IMPORTED from. A new GPX file replaces the imported ones and keeps the author's"
              ),
          })
          .describe(
            'A waypoint of a route. Its geometry is where the author put it: its own position, never its projection on the track'
          )
      )
      .describe('Waypoints'),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment, and the visibilities it may be saved with (allowedVisibilities, on this detail only).'
      ),
    excludedFromGenerator: zod
      .boolean()
      .optional()
      .describe(
        "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Always sent; absent means false for a client reading an older payload."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller may not read it, and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Detailed route information')

/**
 * Soft delete a route. Requires route creator or team admin permissions.
 * @summary Delete route
 */
export const DeleteRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DeleteRouteResponse = zod.void()

/**
 * Creates a copy of the route in the same team under the given name, with the given visibility if any (checked like a created route's), and every other attribute of the source: its visibility otherwise, surface type, tags, description, planner state, waypoints, surfaces, and a copy of its logo, images and attachments (new asset ids, the description's asset directives rewritten). Comments, rides and statistics are not copied. Requires organizer permissions on the source.
 * @summary Duplicate route
 */
export const DuplicateRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const duplicateRouteBodyNameMin = 3
export const duplicateRouteBodyNameMax = 200

export const duplicateRouteBodyNameRegExp = new RegExp('\\S')

export const DuplicateRouteBody = zod
  .object({
    name: zod
      .string()
      .min(duplicateRouteBodyNameMin)
      .max(duplicateRouteBodyNameMax)
      .regex(duplicateRouteBodyNameRegExp)
      .describe('Name of the copy'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .optional()
      .describe(
        "Visibility of the copy, checked like the one of a created route. Omitted: the source's"
      ),
  })
  .describe('Route duplication request')

export const duplicateRouteResponseMediaMarkdownMax = 100000

export const DuplicateRouteResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(duplicateRouteResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Route description'),
    excerpt: zod
      .string()
      .optional()
      .describe(
        "Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter."
      ),
    thumbnailUrl: zod
      .string()
      .optional()
      .describe(
        "URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only."
      ),
    thumbnailExtent: zod
      .object({
        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
      })
      .optional()
      .describe(
        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.'
      ),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso
      .datetime({ offset: true })
      .describe(
        "Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it."
      ),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update)."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.'
      ),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('First point of the route'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Last point of the route'),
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
        "The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)"
      ),
    lastUsedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        "When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Route summary data')

/**
 * Erase a soft-deleted route and everything that hangs off it (track, GPX and FIT files, comments). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
 * @summary Permanently delete route
 */
export const PurgeRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const PurgeRouteResponse = zod.void()

/**
 * The control points, routed pieces and imported ranges the route was last saved with, for its edit page. Reserved to those who may edit the route. 'state' is absent when there is none to read back (never saved with one, track replaced since by a path that does not carry it, several tracks): the editor then opens the saved track as an import.
 * @summary Get the planner state of a route
 */
export const GetRoutePlannerStateParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRoutePlannerStateResponseStateSourcesItemLineMax = 2000000

export const getRoutePlannerStateResponseStateSourcesItemEleMax = 2000000

export const getRoutePlannerStateResponseStateSourcesItemClimbMax = 2000000

export const getRoutePlannerStateResponseStateSourcesItemShapeMax = 2000000

export const getRoutePlannerStateResponseStateSourcesMax = 8

export const getRoutePlannerStateResponseStateJunctionsMax = 2001

export const getRoutePlannerStateResponseStatePiecesItemLineMax = 2000000

export const getRoutePlannerStateResponseStatePiecesItemEleMax = 2000000

export const getRoutePlannerStateResponseStatePiecesItemUnpavedItemFromMin = 0

export const getRoutePlannerStateResponseStatePiecesItemUnpavedItemToMin = 1

export const getRoutePlannerStateResponseStatePiecesItemUnpavedMax = 50000

export const getRoutePlannerStateResponseStatePiecesItemShapeMax = 2000000

export const getRoutePlannerStateResponseStatePiecesMax = 2000

export const GetRoutePlannerStateResponse = zod
  .object({
    state: zod
      .object({
        version: zod.int(),
        profile: zod.enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE']),
        sources: zod
          .array(
            zod.object({
              line: zod
                .string()
                .max(getRoutePlannerStateResponseStateSourcesItemLineMax)
                .describe('Polyline (precision 6, latitude then longitude) of the source track'),
              ele: zod
                .string()
                .max(getRoutePlannerStateResponseStateSourcesItemEleMax)
                .optional()
                .describe(
                  'One-dimension polyline (tenths of a metre), one value per point of line; absent: no elevation'
                ),
              ascendScale: zod
                .number()
                .describe(
                  'Factor that recalibrates the raw climb of the source on a reference ascent (1 without reference); in ]0, 100]'
                ),
              climb: zod
                .string()
                .max(getRoutePlannerStateResponseStateSourcesItemClimbMax)
                .optional()
                .describe(
                  'One-dimension polyline (tenths of a metre), one value per point of line: the ascent accumulated up to each point, as the server measured it (dead-band, non-decreasing, within [0, 100 000 m]). Absent: the client derives it from ele. Requires ele'
                ),
              shape: zod
                .string()
                .max(getRoutePlannerStateResponseStateSourcesItemShapeMax)
                .optional()
                .describe(
                  'Polyline (precision 6, latitude then longitude) of the raw track of the file, as GpxImportTrack.shape gave it, never edited. An imported piece is cut out of it by projecting its junctions (from and to still index line); absent or inconsistent with line: line'
                ),
              generated: zod
                .boolean()
                .optional()
                .describe(
                  'The source is a proposal of the team route generator, or a line the engine fitted on the road graph (POST /api/router/match, which reverses a drawn route), not a file: its imported pieces count as a drawing (PlannerState.drawn, the planner quota). A client sets it on a fitted source that comes from routed legs, so that a drawn route that is reversed keeps counting when saved. Absent: false'
                ),
            })
          )
          .max(getRoutePlannerStateResponseStateSourcesMax),
        junctions: zod
          .array(
            zod.object({
              kind: zod.enum(['CONTROL', 'JOIN']),
              lng: zod.number(),
              lat: zod.number(),
              ele: zod.number().optional(),
              source: zod
                .int()
                .optional()
                .describe(
                  'Index of the source track this point comes from; with idx or not at all'
                ),
              idx: zod.int().optional().describe('Index of this point in that source track'),
            })
          )
          .max(getRoutePlannerStateResponseStateJunctionsMax),
        pieces: zod
          .array(
            zod.object({
              mode: zod.enum(['ROUTED', 'DIRECT', 'IMPORTED']),
              line: zod
                .string()
                .max(getRoutePlannerStateResponseStatePiecesItemLineMax)
                .optional()
                .describe('ROUTED and DIRECT: polyline6 of the points strictly inside the piece'),
              ele: zod
                .string()
                .max(getRoutePlannerStateResponseStatePiecesItemEleMax)
                .optional()
                .describe('ROUTED and DIRECT: one-dimension polyline of their elevations'),
              ascend: zod.number().optional().describe('ROUTED: climb of the piece in metres'),
              source: zod.int().optional().describe('IMPORTED: index of the source track'),
              from: zod
                .int()
                .optional()
                .describe('IMPORTED: index in the source of the first junction'),
              to: zod
                .int()
                .optional()
                .describe('IMPORTED: index in the source of the last junction'),
              unpaved: zod
                .array(
                  zod
                    .object({
                      from: zod
                        .int()
                        .min(getRoutePlannerStateResponseStatePiecesItemUnpavedItemFromMin),
                      to: zod
                        .int()
                        .min(getRoutePlannerStateResponseStatePiecesItemUnpavedItemToMin),
                    })
                    .describe(
                      'Half-open run of unpaved edges [from, to) of a line; edge i joins points i and i + 1'
                    )
                )
                .max(getRoutePlannerStateResponseStatePiecesItemUnpavedMax)
                .optional()
                .describe(
                  'ROUTED: runs of unpaved edges of the piece, half-open, ascending and disjoint; edge 0 joins the first junction to the first interior point, the last edge ends at the last junction. Absent: surface unknown'
                ),
              shape: zod
                .string()
                .max(getRoutePlannerStateResponseStatePiecesItemShapeMax)
                .optional()
                .describe(
                  "ROUTED: polyline6 of the router's raw geometry of the piece, RouterResponse.shape as the router answered it, never edited (its two ends may be kept: a point within 1 m of a junction is dropped). The saved track is derived from it rather than from line; absent or inconsistent with line (ends over 50 m from the junctions, length off by over 20 % + 200 m): line. Unpaved spans keep indexing the edges of line"
                ),
            })
          )
          .max(getRoutePlannerStateResponseStatePiecesMax),
      })
      .optional()
      .describe('The state; absent when there is none to read back'),
  })
  .describe('Editing state of the planner of a route or a preview, if any')

/**
 * Creates a GPX preview owned by the caller from a route they can read: same title, track, planner state and waypoints. Nothing is created in the team and the route is left unchanged. Any signed-in account that can read the route may call it.
 * @summary Create an analysed GPX file from a route
 */
export const CreatePreviewFromRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const CreatePreviewFromRouteResponse = zod
  .object({
    id: zod.string().describe('Public identifier used in URLs'),
    name: zod.string().describe('Track name'),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    hilliness: zod.number().describe('Elevation gain per kilometer'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    owned: zod.boolean().describe('Whether the current user created this preview'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    thumbnailUrl: zod
      .string()
      .optional()
      .describe(
        'Rendered map thumbnail template URL (with a {size} placeholder), used for link previews; null when no thumbnail was generated. Opaque URL: may carry a query string; substitute {size} only.'
      ),
    thumbnailExtent: zod
      .object({
        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
      })
      .optional()
      .describe(
        'Where the tracks are in the thumbnail. Null without one, or for one drawn before this field: show it as any picture.'
      ),
    gpxUrl: zod.string().describe('URL to download the analysed GPX file'),
    fitUrl: zod.string().describe('URL to download the analysed track as a FIT file'),
    drawn: zod
      .boolean()
      .describe(
        'Whether the track was drawn in the route planner (true) rather than imported from a GPX file. A drawn preview can only become a route of a team whose route planner is enabled; false when the origin is unknown'
      ),
    tracks: zod
      .array(
        zod
          .object({
            line: zod.object({
              type: zod.enum(['LineString']),
              coordinates: zod
                .array(zod.array(zod.number()))
                .describe(
                  "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
                ),
            }),
            climbs: zod
              .array(
                zod
                  .object({
                    startDistance: zod.int().describe('Start distance from route start in meters'),
                    endDistance: zod.int().describe('End distance from route start in meters'),
                    elevationGain: zod.int().describe('Elevation gain in meters'),
                    averageGradient: zod.number().describe('Average gradient percentage'),
                    maxGradient: zod
                      .number()
                      .describe(
                        'Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m'
                      ),
                    category: zod
                      .enum(['HC', 'CAT1', 'CAT2', 'CAT3', 'CAT4'])
                      .optional()
                      .describe(
                        'Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.'
                      ),
                    parts: zod
                      .array(
                        zod
                          .object({
                            startDistance: zod
                              .int()
                              .describe('Start distance from route start in meters'),
                            endDistance: zod
                              .int()
                              .describe('End distance from route start in meters'),
                            elevationGain: zod.int().describe('Elevation gain in meters'),
                            grade: zod.number().describe('Gradient percentage'),
                          })
                          .describe('Climb part information')
                      )
                      .describe('Gradient segments making up the climb'),
                    name: zod
                      .string()
                      .optional()
                      .describe(
                        'Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.'
                      ),
                    nameSource: zod
                      .enum(['WAYPOINT', 'OSM'])
                      .optional()
                      .describe(
                        "Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is."
                      ),
                    namePlace: zod
                      .string()
                      .optional()
                      .describe(
                        'The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.'
                      ),
                    nameKind: zod
                      .enum(['COTE', 'MONTEE'])
                      .optional()
                      .describe(
                        'The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.'
                      ),
                  })
                  .describe('Climb segment information')
              )
              .describe('List of climbs on the route'),
            surfaceState: zod
              .enum(['PENDING', 'READY', 'UNAVAILABLE'])
              .optional()
              .describe(
                'Where the surface of the track stands. Absent: never computed (a track saved before the feature, or the feature off), or not included (bulk endpoint with geometry=false, which carries no track)'
              ),
            surfaces: zod
              .array(
                zod
                  .object({
                    from: zod.number().describe('Start, metres along the track'),
                    to: zod.number().describe('End, metres along the track'),
                    surface: zod.enum([
                      'PAVED',
                      'PAVED_ROUGH',
                      'GRAVEL',
                      'DIRT',
                      'PATH',
                      'UNKNOWN',
                      'OFF_NETWORK',
                    ]),
                    traffic: zod
                      .enum(['CALM', 'MODERATE', 'BUSY', 'HEAVY'])
                      .optional()
                      .describe(
                        'The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown'
                      ),
                  })
                  .describe(
                    'A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic'
                  )
              )
              .optional()
              .describe(
                "Surface along the track when surfaceState is READY: contiguous spans from 0 to the track's length, adjacent spans of the same class merged. Derived from OpenStreetMap (© OpenStreetMap contributors, ODbL), VersaTiles vector tiles"
              ),
          })
          .describe('GPX track with track points')
      )
      .describe('Tracks'),
    waypoints: zod
      .array(
        zod
          .object({
            geometry: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .describe('Location coordinates [longitude, latitude]'),
            name: zod.string().describe('Name, possibly empty'),
            id: zod
              .string()
              .optional()
              .describe(
                'Identifier (TSID) of the waypoint, to send back in the request so that it keeps its origin. Null for a waypoint of a GPX file not saved yet'
              ),
            type: zod
              .enum([
                'REGROUP',
                'SUPPLY',
                'WATER',
                'CAFE',
                'TOILETS',
                'DANGER',
                'SUMMIT',
                'VIEWPOINT',
                'BIKE_SHOP',
                'REAL_START',
                'SPLIT',
                'INFO',
              ])
              .describe('What the waypoint is'),
            description: zod.string().optional().describe('Free text, at most 500 characters'),
            distance: zod
              .number()
              .optional()
              .describe(
                'Metres from the start along the tracks in order (cumulated from one track to the next, in the order of their ids). Null for a waypoint more than 50 m from the track'
              ),
            origin: zod
              .enum(['AUTHOR', 'IMPORTED'])
              .describe(
                "Who put the waypoint: its AUTHOR in the editor, or a GPX file it was IMPORTED from. A new GPX file replaces the imported ones and keeps the author's"
              ),
          })
          .describe(
            'A waypoint of a route. Its geometry is where the author put it: its own position, never its projection on the track'
          )
      )
      .describe('Waypoints'),
    departureTime: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        'Departure instant, when the person gave a date. The wall time at the start of the track is this instant in departureTimezone. Present together with departureTimezone'
      ),
    departureTimezone: zod
      .string()
      .optional()
      .describe(
        'IANA time zone of the first point of the track, the one the departure was entered in'
      ),
    averageSpeed: zod
      .number()
      .optional()
      .describe(
        'Average speed in km/h the person gave, null when none (the weather then assumes 25 km/h)'
      ),
  })
  .describe('Analysed GPX file, not attached to any team')

/**
 * Change route URL slug. Requires organizer permissions.
 * @summary Change route slug
 */
export const ChangeRouteSlugParams = zod.object({
  routeSlug: zod.string().describe('Current route URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const changeRouteSlugBodySlugMax = 200

export const changeRouteSlugBodySlugRegExp = new RegExp('^[a-z0-9]+(-[a-z0-9]+)*$')

export const ChangeRouteSlugBody = zod
  .object({
    slug: zod
      .string()
      .max(changeRouteSlugBodySlugMax)
      .regex(changeRouteSlugBodySlugRegExp)
      .describe('New slug (lowercase letters, numbers, and hyphens only)'),
  })
  .describe('Slug change request')

export const changeRouteSlugResponseMediaMarkdownMax = 100000

export const ChangeRouteSlugResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(changeRouteSlugResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Media'),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    createdBy: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .optional()
      .describe(
        'Creator user. Absent when the caller is not a member of the team: member names are never sent to anyone else.'
      ),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    tracks: zod
      .array(
        zod
          .object({
            line: zod.object({
              type: zod.enum(['LineString']),
              coordinates: zod
                .array(zod.array(zod.number()))
                .describe(
                  "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
                ),
            }),
            climbs: zod
              .array(
                zod
                  .object({
                    startDistance: zod.int().describe('Start distance from route start in meters'),
                    endDistance: zod.int().describe('End distance from route start in meters'),
                    elevationGain: zod.int().describe('Elevation gain in meters'),
                    averageGradient: zod.number().describe('Average gradient percentage'),
                    maxGradient: zod
                      .number()
                      .describe(
                        'Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m'
                      ),
                    category: zod
                      .enum(['HC', 'CAT1', 'CAT2', 'CAT3', 'CAT4'])
                      .optional()
                      .describe(
                        'Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.'
                      ),
                    parts: zod
                      .array(
                        zod
                          .object({
                            startDistance: zod
                              .int()
                              .describe('Start distance from route start in meters'),
                            endDistance: zod
                              .int()
                              .describe('End distance from route start in meters'),
                            elevationGain: zod.int().describe('Elevation gain in meters'),
                            grade: zod.number().describe('Gradient percentage'),
                          })
                          .describe('Climb part information')
                      )
                      .describe('Gradient segments making up the climb'),
                    name: zod
                      .string()
                      .optional()
                      .describe(
                        'Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.'
                      ),
                    nameSource: zod
                      .enum(['WAYPOINT', 'OSM'])
                      .optional()
                      .describe(
                        "Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is."
                      ),
                    namePlace: zod
                      .string()
                      .optional()
                      .describe(
                        'The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.'
                      ),
                    nameKind: zod
                      .enum(['COTE', 'MONTEE'])
                      .optional()
                      .describe(
                        'The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.'
                      ),
                  })
                  .describe('Climb segment information')
              )
              .describe('List of climbs on the route'),
            surfaceState: zod
              .enum(['PENDING', 'READY', 'UNAVAILABLE'])
              .optional()
              .describe(
                'Where the surface of the track stands. Absent: never computed (a track saved before the feature, or the feature off), or not included (bulk endpoint with geometry=false, which carries no track)'
              ),
            surfaces: zod
              .array(
                zod
                  .object({
                    from: zod.number().describe('Start, metres along the track'),
                    to: zod.number().describe('End, metres along the track'),
                    surface: zod.enum([
                      'PAVED',
                      'PAVED_ROUGH',
                      'GRAVEL',
                      'DIRT',
                      'PATH',
                      'UNKNOWN',
                      'OFF_NETWORK',
                    ]),
                    traffic: zod
                      .enum(['CALM', 'MODERATE', 'BUSY', 'HEAVY'])
                      .optional()
                      .describe(
                        'The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown'
                      ),
                  })
                  .describe(
                    'A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic'
                  )
              )
              .optional()
              .describe(
                "Surface along the track when surfaceState is READY: contiguous spans from 0 to the track's length, adjacent spans of the same class merged. Derived from OpenStreetMap (© OpenStreetMap contributors, ODbL), VersaTiles vector tiles"
              ),
          })
          .describe('GPX track with track points')
      )
      .describe(
        "Tracks, with the stored geometry untouched — every coordinate carries longitude, latitude, elevation and cumulative distance in meters. Empty when the bulk endpoint was called with 'geometry=false'."
      ),
    waypoints: zod
      .array(
        zod
          .object({
            geometry: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .describe('Location coordinates [longitude, latitude]'),
            name: zod.string().describe('Name, possibly empty'),
            id: zod
              .string()
              .optional()
              .describe(
                'Identifier (TSID) of the waypoint, to send back in the request so that it keeps its origin. Null for a waypoint of a GPX file not saved yet'
              ),
            type: zod
              .enum([
                'REGROUP',
                'SUPPLY',
                'WATER',
                'CAFE',
                'TOILETS',
                'DANGER',
                'SUMMIT',
                'VIEWPOINT',
                'BIKE_SHOP',
                'REAL_START',
                'SPLIT',
                'INFO',
              ])
              .describe('What the waypoint is'),
            description: zod.string().optional().describe('Free text, at most 500 characters'),
            distance: zod
              .number()
              .optional()
              .describe(
                'Metres from the start along the tracks in order (cumulated from one track to the next, in the order of their ids). Null for a waypoint more than 50 m from the track'
              ),
            origin: zod
              .enum(['AUTHOR', 'IMPORTED'])
              .describe(
                "Who put the waypoint: its AUTHOR in the editor, or a GPX file it was IMPORTED from. A new GPX file replaces the imported ones and keeps the author's"
              ),
          })
          .describe(
            'A waypoint of a route. Its geometry is where the author put it: its own position, never its projection on the track'
          )
      )
      .describe('Waypoints'),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment, and the visibilities it may be saved with (allowedVisibilities, on this detail only).'
      ),
    excludedFromGenerator: zod
      .boolean()
      .optional()
      .describe(
        "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Always sent; absent means false for a client reading an older payload."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller may not read it, and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Detailed route information')

/**
 * Restore a soft-deleted route. Requires route creator or team admin permissions.
 * @summary Restore route
 */
export const UndeleteRouteParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const undeleteRouteResponseMediaMarkdownMax = 100000

export const UndeleteRouteResponse = zod
  .object({
    id: zod.string().describe('Route ID (TSID)'),
    slug: zod.string().describe('Route slug'),
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    name: zod.string().describe('Route name'),
    media: zod
      .object({
        markdown: zod.string().max(undeleteRouteResponseMediaMarkdownMax).describe('Markdown'),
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
      .describe('Media'),
    distance: zod.number().describe('Distance in meters'),
    elevationGain: zod.number().describe('Total elevation gain in meters'),
    elevationLoss: zod.number().describe('Total elevation loss in meters'),
    elevationState: zod
      .enum(['PENDING', 'HD', 'FAST'])
      .describe(
        'Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.'
      ),
    surfaceType: zod.enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED']).describe('Surface type'),
    visibility: zod
      .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
      .describe('Whether the route is public'),
    start: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    end: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Location coordinates [longitude, latitude]'),
    createdBy: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .optional()
      .describe(
        'Creator user. Absent when the caller is not a member of the team: member names are never sent to anyone else.'
      ),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    tracks: zod
      .array(
        zod
          .object({
            line: zod.object({
              type: zod.enum(['LineString']),
              coordinates: zod
                .array(zod.array(zod.number()))
                .describe(
                  "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
                ),
            }),
            climbs: zod
              .array(
                zod
                  .object({
                    startDistance: zod.int().describe('Start distance from route start in meters'),
                    endDistance: zod.int().describe('End distance from route start in meters'),
                    elevationGain: zod.int().describe('Elevation gain in meters'),
                    averageGradient: zod.number().describe('Average gradient percentage'),
                    maxGradient: zod
                      .number()
                      .describe(
                        'Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m'
                      ),
                    category: zod
                      .enum(['HC', 'CAT1', 'CAT2', 'CAT3', 'CAT4'])
                      .optional()
                      .describe(
                        'Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.'
                      ),
                    parts: zod
                      .array(
                        zod
                          .object({
                            startDistance: zod
                              .int()
                              .describe('Start distance from route start in meters'),
                            endDistance: zod
                              .int()
                              .describe('End distance from route start in meters'),
                            elevationGain: zod.int().describe('Elevation gain in meters'),
                            grade: zod.number().describe('Gradient percentage'),
                          })
                          .describe('Climb part information')
                      )
                      .describe('Gradient segments making up the climb'),
                    name: zod
                      .string()
                      .optional()
                      .describe(
                        'Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.'
                      ),
                    nameSource: zod
                      .enum(['WAYPOINT', 'OSM'])
                      .optional()
                      .describe(
                        "Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is."
                      ),
                    namePlace: zod
                      .string()
                      .optional()
                      .describe(
                        'The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.'
                      ),
                    nameKind: zod
                      .enum(['COTE', 'MONTEE'])
                      .optional()
                      .describe(
                        'The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.'
                      ),
                  })
                  .describe('Climb segment information')
              )
              .describe('List of climbs on the route'),
            surfaceState: zod
              .enum(['PENDING', 'READY', 'UNAVAILABLE'])
              .optional()
              .describe(
                'Where the surface of the track stands. Absent: never computed (a track saved before the feature, or the feature off), or not included (bulk endpoint with geometry=false, which carries no track)'
              ),
            surfaces: zod
              .array(
                zod
                  .object({
                    from: zod.number().describe('Start, metres along the track'),
                    to: zod.number().describe('End, metres along the track'),
                    surface: zod.enum([
                      'PAVED',
                      'PAVED_ROUGH',
                      'GRAVEL',
                      'DIRT',
                      'PATH',
                      'UNKNOWN',
                      'OFF_NETWORK',
                    ]),
                    traffic: zod
                      .enum(['CALM', 'MODERATE', 'BUSY', 'HEAVY'])
                      .optional()
                      .describe(
                        'The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown'
                      ),
                  })
                  .describe(
                    'A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic'
                  )
              )
              .optional()
              .describe(
                "Surface along the track when surfaceState is READY: contiguous spans from 0 to the track's length, adjacent spans of the same class merged. Derived from OpenStreetMap (© OpenStreetMap contributors, ODbL), VersaTiles vector tiles"
              ),
          })
          .describe('GPX track with track points')
      )
      .describe(
        "Tracks, with the stored geometry untouched — every coordinate carries longitude, latitude, elevation and cumulative distance in meters. Empty when the bulk endpoint was called with 'geometry=false'."
      ),
    waypoints: zod
      .array(
        zod
          .object({
            geometry: zod
              .object({
                type: zod.enum(['Point']),
                coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
              })
              .describe('Location coordinates [longitude, latitude]'),
            name: zod.string().describe('Name, possibly empty'),
            id: zod
              .string()
              .optional()
              .describe(
                'Identifier (TSID) of the waypoint, to send back in the request so that it keeps its origin. Null for a waypoint of a GPX file not saved yet'
              ),
            type: zod
              .enum([
                'REGROUP',
                'SUPPLY',
                'WATER',
                'CAFE',
                'TOILETS',
                'DANGER',
                'SUMMIT',
                'VIEWPOINT',
                'BIKE_SHOP',
                'REAL_START',
                'SPLIT',
                'INFO',
              ])
              .describe('What the waypoint is'),
            description: zod.string().optional().describe('Free text, at most 500 characters'),
            distance: zod
              .number()
              .optional()
              .describe(
                'Metres from the start along the tracks in order (cumulated from one track to the next, in the order of their ids). Null for a waypoint more than 50 m from the track'
              ),
            origin: zod
              .enum(['AUTHOR', 'IMPORTED'])
              .describe(
                "Who put the waypoint: its AUTHOR in the editor, or a GPX file it was IMPORTED from. A new GPX file replaces the imported ones and keeps the author's"
              ),
          })
          .describe(
            'A waypoint of a route. Its geometry is where the author put it: its own position, never its projection on the track'
          )
      )
      .describe('Waypoints'),
    deleted: zod.boolean().describe('Whether the route is soft-deleted'),
    commentCount: zod
      .int()
      .optional()
      .describe(
        'Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.'
      ),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's ROUTE tags the route carries, sorted by label. Empty when it carries none."
      ),
    gpsSyncStatuses: zod
      .array(
        zod
          .object({
            serviceType: zod.enum(['HAMMERHEAD', 'GARMIN', 'WAHOO']).describe('GPS service'),
            state: zod
              .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
              .describe(
                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
              ),
            syncedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'When the route was last sent to the service successfully. Absent while it never was.'
              ),
          })
          .describe("Where the route stands at one of the caller's automatically synced services")
      )
      .optional()
      .describe(
        "Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it."
      ),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the route: edit, delete, comment, and the visibilities it may be saved with (allowedVisibilities, on this detail only).'
      ),
    excludedFromGenerator: zod
      .boolean()
      .optional()
      .describe(
        "Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Always sent; absent means false for a client reading an older payload."
      ),
    derivedFrom: zod
      .object({
        id: zod.string().describe('Parent route ID (TSID)'),
        slug: zod.string().describe('Parent route slug'),
        name: zod.string().describe('Parent route name'),
        sharedM: zod
          .number()
          .describe("Metres the variant shares with this route, at most the variant's distance"),
      })
      .optional()
      .describe(
        "The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller may not read it, and in responses that do not report it (a trip stage's route)."
      ),
    createdForRideId: zod
      .string()
      .optional()
      .describe(
        "ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route)."
      ),
    createdForTripId: zod
      .string()
      .optional()
      .describe(
        'ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.'
      ),
  })
  .describe('Detailed route information')

/**
 * Rides and trips that reference this route, directly or via a group/stage. Results are visibility filtered for the caller.
 * @summary List route usages
 */
export const GetRouteUsagesParams = zod.object({
  routeSlug: zod.string().describe('Route slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRouteUsagesResponse = zod
  .object({
    usages: zod
      .array(
        zod
          .object({
            type: zod.enum(['RIDE', 'POST', 'TRIP']).describe('Publication type (RIDE or TRIP)'),
            slug: zod.string().describe('Publication URL slug'),
            name: zod.string().describe('Publication name'),
            dateTime: zod.iso
              .datetime({ offset: true })
              .describe(
                'When the publication leaves: for a ride, the first departure of its groups, whatever route they ride (its own time without a group), as its card shows it; for a trip, TripDto.dateTime.'
              ),
            timezone: zod
              .string()
              .describe(
                'IANA zone of the publication, as RideDto.timezone / TripDto.timezone: dateTime and endDate are rendezvous in it.'
              ),
            endDate: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'For a trip, the date of its last stage — the same value as TripDto.endDate. Null for a ride, and for a trip with no stage, which lasts a day.'
              ),
            teamSlug: zod.string().describe('Slug of the team owning the publication'),
            referencedDirectly: zod
              .boolean()
              .describe(
                'Whether the publication references the route directly (not only via a child): always false for a ride, which only uses routes through its groups'
              ),
            viaChildNames: zod
              .array(zod.string())
              .describe('Names of the ride groups or trip stages that reference the route, if any'),
          })
          .describe('A ride or trip that uses a route')
      )
      .describe('Usages of the route, most recent first'),
    hiddenCount: zod
      .int()
      .optional()
      .describe(
        'How many other rides and trips (each counted once, deleted ones excluded) use the route without being listed in usages because the caller cannot see them. Only a number, never a name, a date or a type. Present only for a caller who may delete the route, so that it can warn before deleting; absent for anybody else, so that the existence of a draft or a private ride never leaks (docs/LEDGER_*.md API-250).'
      ),
  })
  .describe('Rides and trips that use a route')
