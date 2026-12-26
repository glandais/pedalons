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

export const listAllPublicationsResponsePublicationsItemOneMediaMarkdownMax = 100000

export const listAllPublicationsResponsePublicationsItemTwoMediaMarkdownMax = 100000

export const listAllPublicationsResponsePublicationsItemThreeMediaMarkdownMax = 100000

export const listAllPublicationsResponsePublicationsItemThreeStagesItemRouteMediaMarkdownMax = 100000

export const listAllPublicationsResponsePublicationsItemThreeStagesItemMediaMarkdownMax = 100000

export const ListAllPublicationsResponse = zod
  .object({
    publications: zod
      .array(
        zod
          .union([
            zod
              .object({
                type: zod.enum(['RIDE']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listAllPublicationsResponsePublicationsItemOneMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                dateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "The ride's own time, which a group without a time of its own leaves at (RideGroupDto.startAt holds each group's). The first departure may be another: a group can leave before or after. Not the publication date — that is publishAt for a scheduled one."
                  ),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the ride's times were entered in and read in: its start place's, else the start of the route of its first group (in sort order) that has one, else the team's. dateTime, publishAt, endDateTime and the groups' startAt are rendezvous in this zone."
                  ),
                endDateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "When the ride is over, computed by the server: the latest of its groups, each one its departure plus its own route's length at its average speed — or plus 3 hours when the group has no speed or no route, and for a ride with no group. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                version: zod
                  .int()
                  .describe(
                    'Revision counter of the ride, raised by every save of the ride or of its groups and by a scheduled publication. Sent back as RideRequest.expectedVersion, it makes a stale save fail with 409 RIDE_VERSION_CONFLICT instead of overwriting.'
                  ),
                finished: zod
                  .boolean()
                  .describe(
                    "Whether the ride has left, computed by the server when the response is built: the departure that concerns the caller has passed — their group's startAt when they are registered, else the earliest startAt of the groups, else dateTime. Says nothing of the arrival. Independent of status — a past cancelled ride is both CANCELLED and finished."
                  ),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                participantCount: zod.int().describe('Number of participants'),
                groupCount: zod.int().describe('Number of groups'),
                groups: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Group ID (TSID)'),
                        name: zod.string().describe('Group name'),
                        time: zod
                          .string()
                          .optional()
                          .describe(
                            "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                          ),
                        startAt: zod.iso
                          .datetime({ offset: true })
                          .describe(
                            "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                          ),
                        routeSlug: zod.string().optional().describe('Route slug'),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        maxParticipants: zod
                          .int()
                          .optional()
                          .describe(
                            'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                          ),
                        countParticipants: zod.int().describe('Current number of participants'),
                        participants: zod
                          .array(
                            zod
                              .object({
                                id: zod.string().describe('User ID (TSID)'),
                                displayName: zod.string().describe('User display name'),
                                avatarUrl: zod.string().optional().describe('User avatar URL'),
                              })
                              .describe('Public user information (limited fields)')
                          )
                          .describe(
                            'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                          ),
                        sortOrder: zod.int().describe('Sort order'),
                        registered: zod
                          .boolean()
                          .describe(
                            'Whether the current user is registered in THIS group. False if anonymous.'
                          ),
                        full: zod
                          .boolean()
                          .describe(
                            'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                          ),
                        distance: zod
                          .number()
                          .optional()
                          .describe('Distance in meters of the group route, if it has one'),
                        elevationGain: zod
                          .number()
                          .optional()
                          .describe(
                            'Total elevation gain in meters of the group route, if it has one'
                          ),
                        leader: zod
                          .object({
                            id: zod.string().describe('User ID (TSID)'),
                            displayName: zod.string().describe('User display name'),
                            avatarUrl: zod.string().optional().describe('User avatar URL'),
                          })
                          .optional()
                          .describe(
                            "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                          ),
                        thumbnailLightUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                          ),
                        thumbnailDarkUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                          ),
                        thumbnailUrl: zod
                          .string()
                          .optional()
                          .describe(
                            "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                          ),
                        thumbnailExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                          ),
                        gpsSyncStatuses: zod
                          .array(
                            zod
                              .object({
                                serviceType: zod
                                  .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                                  .describe('GPS service'),
                                state: zod
                                  .enum([
                                    'SENT',
                                    'OUTDATED',
                                    'PENDING',
                                    'FAILING',
                                    'RECONNECT_REQUIRED',
                                  ])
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
                            "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                          ),
                        estimatedArrival: zod.iso
                          .datetime({ offset: true })
                          .optional()
                          .describe(
                            'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                          ),
                        estimatedDurationMinutes: zod
                          .int()
                          .optional()
                          .describe(
                            'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                          ),
                        practice: zod
                          .enum(['ROAD', 'GRAVEL', 'MTB'])
                          .optional()
                          .describe(
                            'What the group rides, when the organiser said so; absent otherwise.'
                          ),
                        rollCall: zod
                          .object({
                            opensAt: zod.iso
                              .datetime({ offset: true })
                              .describe('When the roll call opens'),
                            closesAt: zod.iso
                              .datetime({ offset: true })
                              .describe('When the roll call closes'),
                          })
                          .optional()
                          .describe(
                            "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                          ),
                      })
                      .describe('Ride group information')
                  )
                  .describe('Ride groups'),
                groupSummaries: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Group ID (TSID)'),
                        name: zod.string().describe('Group name'),
                        time: zod
                          .string()
                          .optional()
                          .describe("Start time of the group, when it differs from the ride's"),
                        startAt: zod.iso
                          .datetime({ offset: true })
                          .describe(
                            'When the group leaves, as RideGroupDto.startAt. Replaces time, kept for the clients that still read it.'
                          ),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        countParticipants: zod.int().describe('Current number of participants'),
                        maxParticipants: zod
                          .int()
                          .optional()
                          .describe(
                            'Maximum participants, null when the group is uncapped or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity)'
                          ),
                        full: zod
                          .boolean()
                          .describe(
                            'Whether the group has reached maxParticipants. False when maxParticipants is not set or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                          ),
                        routeSlug: zod
                          .string()
                          .optional()
                          .describe('Slug of the group route, if it has one'),
                        distance: zod
                          .number()
                          .optional()
                          .describe('Distance in meters of the group route, if it has one'),
                        elevationGain: zod
                          .number()
                          .optional()
                          .describe(
                            'Total elevation gain in meters of the group route, if it has one'
                          ),
                        sortOrder: zod.int().describe('Sort order'),
                      })
                      .describe(
                        "One group of a ride, as a list row shows it: name, pace and fill. Same figures as the matching entry of the detail's groups, without the participants nor the leader."
                      )
                  )
                  .describe(
                    'Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.'
                  ),
                distance: zod
                  .number()
                  .optional()
                  .describe(
                    'Distance in meters of the route of the first group of the ride (in sort order) that has one. Null when no group has a route.'
                  ),
                elevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'Total elevation gain in meters, from the same route as distance. Null when no group has a route.'
                  ),
                surfaceType: zod
                  .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
                  .optional()
                  .describe(
                    'Surface type, from the same route as distance. Null when no group has a route.'
                  ),
                displayDistance: zod
                  .number()
                  .optional()
                  .describe(
                    "The distance in meters a card shows to the caller, computed by the server: the route of the group they joined when they are registered; otherwise the route every group of the ride rides; otherwise null — groups on different routes and caller not registered, a group without a route, or no group at all. Anonymous and non-member callers get the not-registered answer. Same value on list rows and on the detail; clients show it as is instead of choosing between distance, registeredGroup.distance and the groups'."
                  ),
                displayElevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'The elevation gain in meters a card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.'
                  ),
                startPlace: zod
                  .object({
                    id: zod.string().describe('Place ID (TSID)'),
                    name: zod.string(),
                    address: zod.string().optional(),
                    link: zod.string().optional(),
                    startPlace: zod.boolean(),
                    endPlace: zod.boolean(),
                    geometry: zod
                      .object({
                        type: zod.enum(['Point']),
                        coordinates: zod
                          .array(zod.number())
                          .describe('Coordinates [longitude, latitude]'),
                      })
                      .optional()
                      .describe('Location coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Start place'),
                endPlace: zod
                  .object({
                    id: zod.string().describe('Place ID (TSID)'),
                    name: zod.string(),
                    address: zod.string().optional(),
                    link: zod.string().optional(),
                    startPlace: zod.boolean(),
                    endPlace: zod.boolean(),
                    geometry: zod
                      .object({
                        type: zod.enum(['Point']),
                        coordinates: zod
                          .array(zod.number())
                          .describe('Coordinates [longitude, latitude]'),
                      })
                      .optional()
                      .describe('Location coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('End place'),
                topParticipants: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .describe('Public user information (limited fields)')
                  )
                  .describe(
                    'Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                  ),
                thumbnailLightUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailDarkUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                  ),
                deleted: zod.boolean().describe('Whether the ride is soft-deleted'),
                registered: zod
                  .boolean()
                  .describe(
                    "Whether the current user is registered in one of this ride's groups. False if anonymous."
                  ),
                registeredGroupId: zod
                  .string()
                  .optional()
                  .describe(
                    'ID (TSID) of the group the current user joined, null if not registered'
                  ),
                registeredGroup: zod
                  .object({
                    id: zod.string().describe('Group ID (TSID)'),
                    name: zod.string().describe('Group name'),
                    time: zod
                      .string()
                      .optional()
                      .describe(
                        "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                      ),
                    startAt: zod.iso
                      .datetime({ offset: true })
                      .describe(
                        "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                      ),
                    routeSlug: zod.string().optional().describe('Route slug'),
                    averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                    maxParticipants: zod
                      .int()
                      .optional()
                      .describe(
                        'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                      ),
                    countParticipants: zod.int().describe('Current number of participants'),
                    participants: zod
                      .array(
                        zod
                          .object({
                            id: zod.string().describe('User ID (TSID)'),
                            displayName: zod.string().describe('User display name'),
                            avatarUrl: zod.string().optional().describe('User avatar URL'),
                          })
                          .describe('Public user information (limited fields)')
                      )
                      .describe(
                        'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                      ),
                    sortOrder: zod.int().describe('Sort order'),
                    registered: zod
                      .boolean()
                      .describe(
                        'Whether the current user is registered in THIS group. False if anonymous.'
                      ),
                    full: zod
                      .boolean()
                      .describe(
                        'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                      ),
                    distance: zod
                      .number()
                      .optional()
                      .describe('Distance in meters of the group route, if it has one'),
                    elevationGain: zod
                      .number()
                      .optional()
                      .describe('Total elevation gain in meters of the group route, if it has one'),
                    leader: zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .optional()
                      .describe(
                        "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                      ),
                    thumbnailLightUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailDarkUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailUrl: zod
                      .string()
                      .optional()
                      .describe(
                        "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                      ),
                    thumbnailExtent: zod
                      .object({
                        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      })
                      .optional()
                      .describe(
                        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                      ),
                    gpsSyncStatuses: zod
                      .array(
                        zod
                          .object({
                            serviceType: zod
                              .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                              .describe('GPS service'),
                            state: zod
                              .enum([
                                'SENT',
                                'OUTDATED',
                                'PENDING',
                                'FAILING',
                                'RECONNECT_REQUIRED',
                              ])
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
                        "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                      ),
                    estimatedArrival: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                      ),
                    estimatedDurationMinutes: zod
                      .int()
                      .optional()
                      .describe(
                        'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                      ),
                    practice: zod
                      .enum(['ROAD', 'GRAVEL', 'MTB'])
                      .optional()
                      .describe(
                        'What the group rides, when the organiser said so; absent otherwise.'
                      ),
                    rollCall: zod
                      .object({
                        opensAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call opens'),
                        closesAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call closes'),
                      })
                      .optional()
                      .describe(
                        "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                      ),
                  })
                  .optional()
                  .describe(
                    'The group the current user joined, in full — the same object as the matching entry of groups. Null if not registered or anonymous. Set on list rows too, where groups is empty: a client rendering "my next ride" needs no second request for its group. Its leader is the group\'s own, null when none was designated.'
                  ),
                full: zod
                  .boolean()
                  .describe(
                    'Whether every group of the ride has reached its capacity. False when the ride has no group, or when at least one group has no maxParticipants.'
                  ),
                maxParticipants: zod
                  .int()
                  .optional()
                  .describe(
                    'Capacity of the whole ride: the sum of its groups\' maxParticipants, to render participantCount against it ("12/40"). Null when the ride has no group, or when at least one group has no maxParticipants — the ride then has no overall limit, and is never full. Set on list rows too, where groups is empty.'
                  ),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this ride — comments are members-only, so an outsider is told nothing, not even zero.'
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
                    "The team's RIDE tags the ride carries, sorted by label. Empty when it carries none."
                  ),
                weather: zod
                  .object({
                    status: zod
                      .enum([
                        'OK',
                        'STALE',
                        'NOT_YET_AVAILABLE',
                        'UNAVAILABLE',
                        'NO_LOCATION',
                        'OUT_OF_RANGE',
                      ])
                      .describe('OK, STALE or NOT_YET_AVAILABLE'),
                    availableFrom: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'
                      ),
                    weatherCode: zod.int().optional().describe('WMO code at the departure hour'),
                    condition: zod
                      .enum([
                        'CLEAR',
                        'MOSTLY_CLEAR',
                        'PARTLY_CLOUDY',
                        'OVERCAST',
                        'FOG',
                        'DRIZZLE',
                        'RAIN',
                        'HEAVY_RAIN',
                        'FREEZING_RAIN',
                        'SHOWERS',
                        'SNOW',
                        'THUNDERSTORM',
                      ])
                      .optional()
                      .describe(
                        'weatherCode folded into a condition, same table as WeatherConditionsDto.condition'
                      ),
                    daylight: zod
                      .boolean()
                      .optional()
                      .describe(
                        'Whether the departure itself (not the round model hour read for it) is between sunrise and sunset'
                      ),
                    temperature: zod
                      .number()
                      .optional()
                      .describe('Air temperature at the departure hour, °C'),
                    temperatureMin: zod
                      .number()
                      .optional()
                      .describe('Lowest temperature over the window, °C'),
                    temperatureMax: zod
                      .number()
                      .optional()
                      .describe('Highest temperature over the window, °C'),
                    maxPrecipitationProbability: zod
                      .int()
                      .optional()
                      .describe(
                        'Highest probability of precipitation over the window, %. Absent when the model gives none.'
                      ),
                    wind: zod
                      .object({
                        speed: zod.number().describe('Mean wind speed, km/h'),
                        gusts: zod
                          .number()
                          .optional()
                          .describe('Gusts, km/h. Absent when the model gives none.'),
                        direction: zod
                          .number()
                          .describe(
                            'Direction the wind comes FROM, degrees clockwise from north (0 = from the north, 90 = from the east)'
                          ),
                        compass: zod
                          .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
                          .describe(
                            'direction on the eight-point rose, still the direction the wind comes FROM'
                          ),
                      })
                      .optional()
                      .describe('Wind at the departure hour'),
                    rainAlert: zod
                      .object({
                        probability: zod
                          .int()
                          .describe('Probability of precipitation then, % (0–100)'),
                        time: zod.iso
                          .datetime({ offset: true })
                          .describe('When — the passage at the checkpoint, or the hour'),
                        distance: zod
                          .number()
                          .optional()
                          .describe(
                            "Where, metres from the start of the leg. Absent in a ride's summary, which only knows the departure point."
                          ),
                        condition: zod
                          .enum([
                            'CLEAR',
                            'MOSTLY_CLEAR',
                            'PARTLY_CLOUDY',
                            'OVERCAST',
                            'FOG',
                            'DRIZZLE',
                            'RAIN',
                            'HEAVY_RAIN',
                            'FREEZING_RAIN',
                            'SHOWERS',
                            'SNOW',
                            'THUNDERSTORM',
                          ])
                          .describe('The condition forecast then'),
                      })
                      .optional()
                      .describe(
                        "The first hour of the window with rain likely (50 % or more). Its distance is absent on a ride's summary, present on a trip stage's (the checkpoint's)"
                      ),
                    timezone: zod
                      .string()
                      .optional()
                      .describe(
                        "IANA zone the times of this summary (rain alert) are read in, as rendezvous with no zone mention. Set on a trip's card, where it is its next stage's zone — not TripDto.timezone, the first stage's. Absent elsewhere: the owner's timezone (RideDto, TripStageDto) applies."
                      ),
                  })
                  .optional()
                  .describe(
                    'The weather line of a card: the meeting point, over the window from the departure to the estimated arrival of the last group. Absent when there is nothing to show — finished or cancelled ride, no place, forecast not in cache yet; present only with status OK, STALE or NOT_YET_AVAILABLE. The full forecast is getRideWeather.'
                  ),
                templateId: zod
                  .string()
                  .optional()
                  .describe(
                    "The ride template this ride was created from (RideRequest.templateId at creation), or was attached to since (RideRequest.templateId on an update), so that a ride made again from it carries on the template's numbering. Null for a ride created without one or before this was kept, and once the template is deleted. An update never detaches it."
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
                    'What the caller may do with the ride: edit, delete, register, comment, see who rides. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Ride summary data'),
            zod
              .object({
                type: zod.enum(['POST']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listAllPublicationsResponsePublicationsItemTwoMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "URL template of the post's first image, the one a card shows. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                dateTime: zod.iso.datetime({ offset: true }).describe('Publication date/time'),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the post's times were entered in and read in: the team's at its last save. dateTime, publishAt are rendezvous in this zone."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                deleted: zod.boolean().describe('Whether the post is soft-deleted'),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this post — comments are members-only, so an outsider is told nothing, not even zero.'
                  ),
                signedAsTeam: zod
                  .boolean()
                  .describe(
                    'Whether the post is signed by the team rather than by its author. Readers are then not told who wrote it: createdBy is absent unless the caller administers the team or wrote the post.'
                  ),
                createdBy: zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .optional()
                  .describe(
                    'Who wrote the post. Absent when the caller is not a member of the team — member names are never sent to anyone else — and when the post is signed by the team (signedAsTeam) and the caller neither administers the team nor wrote it: render the team instead.'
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
                    "The team's POST tags the post carries, sorted by label. Empty when it carries none."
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
                    'What the caller may do with the post: edit, delete, comment. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Post summary data'),
            zod
              .object({
                type: zod.enum(['TRIP']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listAllPublicationsResponsePublicationsItemThreeMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                dateTime: zod.iso.datetime({ offset: true }).describe('Trip start date/time'),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the trip's times were entered in and read in: its first stage's, else its route's, else the team's. dateTime, endDate, endDateTime and publishAt are rendezvous in this zone."
                  ),
                endDate: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe(
                    'Date of the last stage — the day the trip ends. Null when the trip has no stage, in which case it lasts a day and dateTime is both ends.'
                  ),
                endDateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "When the trip is over, computed by the server: the end of its latest stage — its departure plus its route's length at its average speed, or plus 3 hours when the stage has no speed or no route — or dateTime plus 3 hours for a trip with no stage. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                version: zod
                  .int()
                  .describe(
                    'Revision counter of the trip, raised by every save of the trip or of its stages and by a scheduled publication. Sent back as TripRequest.expectedVersion, it makes a stale save fail with 409 TRIP_VERSION_CONFLICT instead of overwriting.'
                  ),
                finished: zod
                  .boolean()
                  .describe(
                    'Whether the trip is over, computed by the server when the response is built: its last stage (endDate, or dateTime when there is none) has started. Independent of status — a past cancelled trip is both CANCELLED and finished.'
                  ),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                routeSlug: zod.string().optional().describe('Route slug'),
                participantCount: zod.int().describe('Number of participants'),
                stageCount: zod.int().describe('Number of stages'),
                totalDistance: zod
                  .number()
                  .optional()
                  .describe(
                    'Distance in metres over every stage that has a route. Null when no stage has one — an unrouted trip has no distance, which is not the same as a distance of zero.'
                  ),
                totalElevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'Elevation gain in metres over every stage that has a route. Null when no stage has one.'
                  ),
                stages: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Stage ID (TSID)'),
                        slug: zod.string().describe('Stage slug'),
                        name: zod.string().describe('Stage name'),
                        dateTime: zod.iso.datetime({ offset: true }).describe('Stage date/time'),
                        timezone: zod
                          .string()
                          .describe(
                            "IANA zone the stage's time was entered in and is read in: its start place's, else its route's, else the previous stage's, else the trip route's, else the team's. A stage may differ from its trip."
                          ),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        route: zod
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
                                  .max(
                                    listAllPublicationsResponsePublicationsItemThreeStagesItemRouteMediaMarkdownMax
                                  )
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                              width: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
                                              height: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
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
                                              width: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
                                              height: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                            surfaceType: zod
                              .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
                              .describe('Surface type'),
                            visibility: zod
                              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                              .describe('Whether the route is public'),
                            createdAt: zod.iso
                              .datetime({ offset: true })
                              .describe('Creation timestamp'),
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
                                      .enum([
                                        'SENT',
                                        'OUTDATED',
                                        'PENDING',
                                        'FAILING',
                                        'RECONNECT_REQUIRED',
                                      ])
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
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('First point of the route'),
                            end: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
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
                          .optional()
                          .describe('Route'),
                        startPlace: zod
                          .object({
                            id: zod.string().describe('Place ID (TSID)'),
                            name: zod.string(),
                            address: zod.string().optional(),
                            link: zod.string().optional(),
                            startPlace: zod.boolean(),
                            endPlace: zod.boolean(),
                            geometry: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('Location coordinates [longitude, latitude]'),
                          })
                          .optional()
                          .describe('Start place'),
                        endPlace: zod
                          .object({
                            id: zod.string().describe('Place ID (TSID)'),
                            name: zod.string(),
                            address: zod.string().optional(),
                            link: zod.string().optional(),
                            startPlace: zod.boolean(),
                            endPlace: zod.boolean(),
                            geometry: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('Location coordinates [longitude, latitude]'),
                          })
                          .optional()
                          .describe('End place'),
                        media: zod
                          .object({
                            markdown: zod
                              .string()
                              .max(
                                listAllPublicationsResponsePublicationsItemThreeStagesItemMediaMarkdownMax
                              )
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                          width: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
                                          height: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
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
                                          width: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
                                          height: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                        sortOrder: zod.int().describe('Sort order'),
                        stageIndex: zod
                          .int()
                          .describe(
                            "Position of this stage among the trip's live stages, 1-based — the 'Day 2' of a stage header. Unlike sortOrder, which is a persisted rank that may have gaps, this is a rank a client can print."
                          ),
                        stageCount: zod
                          .int()
                          .describe(
                            "How many live stages the trip has — the '/ 5' of 'Day 2 / 5'."
                          ),
                        commentCount: zod
                          .int()
                          .optional()
                          .describe(
                            "Number of comments on the stage's own thread. Absent when the caller cannot read comments (not a member of the team), like TripDto.commentCount."
                          ),
                        estimatedArrival: zod.iso
                          .datetime({ offset: true })
                          .optional()
                          .describe(
                            "When the stage is expected to end: dateTime plus its route's length at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime."
                          ),
                        estimatedDurationMinutes: zod
                          .int()
                          .optional()
                          .describe(
                            'Minutes from dateTime to estimatedArrival, rounded. Absent when estimatedArrival is.'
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
                            "What the caller may do with the stage: comment on it, and edit or delete it — through its trip, which a stage is written with. No allowedVisibilities: a stage has its trip's visibility."
                          ),
                      })
                      .describe('Trip stage information')
                  )
                  .describe('Trip stages'),
                participants: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .describe('Public user information (limited fields)')
                  )
                  .describe(
                    'The first participants of the trip (at most 8), earliest registrations first — enough to draw avatars; empty on a list row. participantCount is the total; the whole list is paginated and searched by GET …/trips/{tripSlug}/participants. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                  ),
                thumbnailLightUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailDarkUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                  ),
                deleted: zod.boolean().describe('Whether the trip is soft-deleted'),
                registered: zod
                  .boolean()
                  .describe(
                    'Whether the current user is registered for this trip. False if anonymous.'
                  ),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this trip — comments are members-only, so an outsider is told nothing, not even zero.'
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
                    "The team's TRIP tags the trip carries, sorted by label. Empty when it carries none."
                  ),
                weather: zod
                  .object({
                    status: zod
                      .enum([
                        'OK',
                        'STALE',
                        'NOT_YET_AVAILABLE',
                        'UNAVAILABLE',
                        'NO_LOCATION',
                        'OUT_OF_RANGE',
                      ])
                      .describe('OK, STALE or NOT_YET_AVAILABLE'),
                    availableFrom: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'
                      ),
                    weatherCode: zod.int().optional().describe('WMO code at the departure hour'),
                    condition: zod
                      .enum([
                        'CLEAR',
                        'MOSTLY_CLEAR',
                        'PARTLY_CLOUDY',
                        'OVERCAST',
                        'FOG',
                        'DRIZZLE',
                        'RAIN',
                        'HEAVY_RAIN',
                        'FREEZING_RAIN',
                        'SHOWERS',
                        'SNOW',
                        'THUNDERSTORM',
                      ])
                      .optional()
                      .describe(
                        'weatherCode folded into a condition, same table as WeatherConditionsDto.condition'
                      ),
                    daylight: zod
                      .boolean()
                      .optional()
                      .describe(
                        'Whether the departure itself (not the round model hour read for it) is between sunrise and sunset'
                      ),
                    temperature: zod
                      .number()
                      .optional()
                      .describe('Air temperature at the departure hour, °C'),
                    temperatureMin: zod
                      .number()
                      .optional()
                      .describe('Lowest temperature over the window, °C'),
                    temperatureMax: zod
                      .number()
                      .optional()
                      .describe('Highest temperature over the window, °C'),
                    maxPrecipitationProbability: zod
                      .int()
                      .optional()
                      .describe(
                        'Highest probability of precipitation over the window, %. Absent when the model gives none.'
                      ),
                    wind: zod
                      .object({
                        speed: zod.number().describe('Mean wind speed, km/h'),
                        gusts: zod
                          .number()
                          .optional()
                          .describe('Gusts, km/h. Absent when the model gives none.'),
                        direction: zod
                          .number()
                          .describe(
                            'Direction the wind comes FROM, degrees clockwise from north (0 = from the north, 90 = from the east)'
                          ),
                        compass: zod
                          .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
                          .describe(
                            'direction on the eight-point rose, still the direction the wind comes FROM'
                          ),
                      })
                      .optional()
                      .describe('Wind at the departure hour'),
                    rainAlert: zod
                      .object({
                        probability: zod
                          .int()
                          .describe('Probability of precipitation then, % (0–100)'),
                        time: zod.iso
                          .datetime({ offset: true })
                          .describe('When — the passage at the checkpoint, or the hour'),
                        distance: zod
                          .number()
                          .optional()
                          .describe(
                            "Where, metres from the start of the leg. Absent in a ride's summary, which only knows the departure point."
                          ),
                        condition: zod
                          .enum([
                            'CLEAR',
                            'MOSTLY_CLEAR',
                            'PARTLY_CLOUDY',
                            'OVERCAST',
                            'FOG',
                            'DRIZZLE',
                            'RAIN',
                            'HEAVY_RAIN',
                            'FREEZING_RAIN',
                            'SHOWERS',
                            'SNOW',
                            'THUNDERSTORM',
                          ])
                          .describe('The condition forecast then'),
                      })
                      .optional()
                      .describe(
                        "The first hour of the window with rain likely (50 % or more). Its distance is absent on a ride's summary, present on a trip stage's (the checkpoint's)"
                      ),
                    timezone: zod
                      .string()
                      .optional()
                      .describe(
                        "IANA zone the times of this summary (rain alert) are read in, as rendezvous with no zone mention. Set on a trip's card, where it is its next stage's zone — not TripDto.timezone, the first stage's. Absent elsewhere: the owner's timezone (RideDto, TripStageDto) applies."
                      ),
                  })
                  .optional()
                  .describe(
                    "The weather line of a list card: that of the trip's next leg — its first stage still to leave, else the trip itself when it has no stage — at the start of its route, over the window from its departure to its estimated arrival. Absent when there is nothing to show — trip finished, draft or cancelled, next stage without a route, forecast not in cache yet — and on the trip's own detail, which reads getTripWeather; present only with status OK, STALE or NOT_YET_AVAILABLE."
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
                    'What the caller may do with the trip: edit, delete, register, comment, see who goes. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Trip data'),
          ])
          .and(
            zod.object({
              type: zod.enum(['RIDE', 'POST', 'TRIP']).optional(),
              visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).optional(),
              name: zod.string().optional(),
            })
          )
          .describe('Publication data')
      )
      .describe('List of publications'),
    total: zod.int().describe('Total number of publications'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
    upcomingTotal: zod
      .int()
      .optional()
      .describe(
        "With when=UPCOMING_FIRST only, null otherwise: how many of the 'total' rows are in the first section, « À venir » (rides and trips not over yet). They are the first upcomingTotal rows of the whole list, so the row at position page * size + i (i its index in 'publications') is « À venir » when that position is below upcomingTotal, « Plus tôt » otherwise; the second section counts total - upcomingTotal. Same filters and same instant as the page."
      ),
  })
  .describe('Paginated publication list response')

/**
 * How many publications match the filters, with none of them read. Accepts exactly the same filters as the listing, minus pagination, so a count and the list it opens can never disagree.
 * @summary Count all publications
 */
export const countAllPublicationsQueryDatedDefault = false
export const countAllPublicationsQueryParticipatingDefault = false

export const CountAllPublicationsQueryParams = zod.object({
  dated: zod
    .boolean()
    .default(countAllPublicationsQueryDatedDefault)
    .describe(
      'Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.'
    ),
  from: zod.string().optional().describe('Start date filter (ISO format)'),
  minRole: zod
    .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
    .optional()
    .describe(
      'Only publications from teams where the user has at least this role. Yields zero for an anonymous visitor.'
    ),
  participating: zod
    .boolean()
    .default(countAllPublicationsQueryParticipatingDefault)
    .describe(
      'Only publications the current user is registered to (rides and trips). Yields zero for an anonymous visitor.'
    ),
  search: zod.string().optional().describe('Search by name/markdown'),
  status: zod
    .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
    .optional()
    .describe(
      'Only publications with this status. Narrows the visibility rules, never widens them.'
    ),
  to: zod.string().optional().describe('End date filter (ISO format)'),
  type: zod.enum(['RIDE', 'POST', 'TRIP']).optional().describe('Types'),
  when: zod
    .enum(['UPCOMING', 'PAST', 'UPCOMING_FIRST', 'EARLIER'])
    .optional()
    .describe(
      "Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first."
    ),
})

export const CountAllPublicationsResponse = zod
  .object({
    total: zod.int().describe('Total number of matching items'),
  })
  .describe('Number of items matching a filter set')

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

export const listPublicationsResponsePublicationsItemOneMediaMarkdownMax = 100000

export const listPublicationsResponsePublicationsItemTwoMediaMarkdownMax = 100000

export const listPublicationsResponsePublicationsItemThreeMediaMarkdownMax = 100000

export const listPublicationsResponsePublicationsItemThreeStagesItemRouteMediaMarkdownMax = 100000

export const listPublicationsResponsePublicationsItemThreeStagesItemMediaMarkdownMax = 100000

export const ListPublicationsResponse = zod
  .object({
    publications: zod
      .array(
        zod
          .union([
            zod
              .object({
                type: zod.enum(['RIDE']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listPublicationsResponsePublicationsItemOneMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                dateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "The ride's own time, which a group without a time of its own leaves at (RideGroupDto.startAt holds each group's). The first departure may be another: a group can leave before or after. Not the publication date — that is publishAt for a scheduled one."
                  ),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the ride's times were entered in and read in: its start place's, else the start of the route of its first group (in sort order) that has one, else the team's. dateTime, publishAt, endDateTime and the groups' startAt are rendezvous in this zone."
                  ),
                endDateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "When the ride is over, computed by the server: the latest of its groups, each one its departure plus its own route's length at its average speed — or plus 3 hours when the group has no speed or no route, and for a ride with no group. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                version: zod
                  .int()
                  .describe(
                    'Revision counter of the ride, raised by every save of the ride or of its groups and by a scheduled publication. Sent back as RideRequest.expectedVersion, it makes a stale save fail with 409 RIDE_VERSION_CONFLICT instead of overwriting.'
                  ),
                finished: zod
                  .boolean()
                  .describe(
                    "Whether the ride has left, computed by the server when the response is built: the departure that concerns the caller has passed — their group's startAt when they are registered, else the earliest startAt of the groups, else dateTime. Says nothing of the arrival. Independent of status — a past cancelled ride is both CANCELLED and finished."
                  ),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                participantCount: zod.int().describe('Number of participants'),
                groupCount: zod.int().describe('Number of groups'),
                groups: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Group ID (TSID)'),
                        name: zod.string().describe('Group name'),
                        time: zod
                          .string()
                          .optional()
                          .describe(
                            "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                          ),
                        startAt: zod.iso
                          .datetime({ offset: true })
                          .describe(
                            "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                          ),
                        routeSlug: zod.string().optional().describe('Route slug'),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        maxParticipants: zod
                          .int()
                          .optional()
                          .describe(
                            'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                          ),
                        countParticipants: zod.int().describe('Current number of participants'),
                        participants: zod
                          .array(
                            zod
                              .object({
                                id: zod.string().describe('User ID (TSID)'),
                                displayName: zod.string().describe('User display name'),
                                avatarUrl: zod.string().optional().describe('User avatar URL'),
                              })
                              .describe('Public user information (limited fields)')
                          )
                          .describe(
                            'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                          ),
                        sortOrder: zod.int().describe('Sort order'),
                        registered: zod
                          .boolean()
                          .describe(
                            'Whether the current user is registered in THIS group. False if anonymous.'
                          ),
                        full: zod
                          .boolean()
                          .describe(
                            'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                          ),
                        distance: zod
                          .number()
                          .optional()
                          .describe('Distance in meters of the group route, if it has one'),
                        elevationGain: zod
                          .number()
                          .optional()
                          .describe(
                            'Total elevation gain in meters of the group route, if it has one'
                          ),
                        leader: zod
                          .object({
                            id: zod.string().describe('User ID (TSID)'),
                            displayName: zod.string().describe('User display name'),
                            avatarUrl: zod.string().optional().describe('User avatar URL'),
                          })
                          .optional()
                          .describe(
                            "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                          ),
                        thumbnailLightUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                          ),
                        thumbnailDarkUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                          ),
                        thumbnailUrl: zod
                          .string()
                          .optional()
                          .describe(
                            "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                          ),
                        thumbnailExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                          ),
                        gpsSyncStatuses: zod
                          .array(
                            zod
                              .object({
                                serviceType: zod
                                  .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                                  .describe('GPS service'),
                                state: zod
                                  .enum([
                                    'SENT',
                                    'OUTDATED',
                                    'PENDING',
                                    'FAILING',
                                    'RECONNECT_REQUIRED',
                                  ])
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
                            "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                          ),
                        estimatedArrival: zod.iso
                          .datetime({ offset: true })
                          .optional()
                          .describe(
                            'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                          ),
                        estimatedDurationMinutes: zod
                          .int()
                          .optional()
                          .describe(
                            'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                          ),
                        practice: zod
                          .enum(['ROAD', 'GRAVEL', 'MTB'])
                          .optional()
                          .describe(
                            'What the group rides, when the organiser said so; absent otherwise.'
                          ),
                        rollCall: zod
                          .object({
                            opensAt: zod.iso
                              .datetime({ offset: true })
                              .describe('When the roll call opens'),
                            closesAt: zod.iso
                              .datetime({ offset: true })
                              .describe('When the roll call closes'),
                          })
                          .optional()
                          .describe(
                            "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                          ),
                      })
                      .describe('Ride group information')
                  )
                  .describe('Ride groups'),
                groupSummaries: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Group ID (TSID)'),
                        name: zod.string().describe('Group name'),
                        time: zod
                          .string()
                          .optional()
                          .describe("Start time of the group, when it differs from the ride's"),
                        startAt: zod.iso
                          .datetime({ offset: true })
                          .describe(
                            'When the group leaves, as RideGroupDto.startAt. Replaces time, kept for the clients that still read it.'
                          ),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        countParticipants: zod.int().describe('Current number of participants'),
                        maxParticipants: zod
                          .int()
                          .optional()
                          .describe(
                            'Maximum participants, null when the group is uncapped or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity)'
                          ),
                        full: zod
                          .boolean()
                          .describe(
                            'Whether the group has reached maxParticipants. False when maxParticipants is not set or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                          ),
                        routeSlug: zod
                          .string()
                          .optional()
                          .describe('Slug of the group route, if it has one'),
                        distance: zod
                          .number()
                          .optional()
                          .describe('Distance in meters of the group route, if it has one'),
                        elevationGain: zod
                          .number()
                          .optional()
                          .describe(
                            'Total elevation gain in meters of the group route, if it has one'
                          ),
                        sortOrder: zod.int().describe('Sort order'),
                      })
                      .describe(
                        "One group of a ride, as a list row shows it: name, pace and fill. Same figures as the matching entry of the detail's groups, without the participants nor the leader."
                      )
                  )
                  .describe(
                    'Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.'
                  ),
                distance: zod
                  .number()
                  .optional()
                  .describe(
                    'Distance in meters of the route of the first group of the ride (in sort order) that has one. Null when no group has a route.'
                  ),
                elevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'Total elevation gain in meters, from the same route as distance. Null when no group has a route.'
                  ),
                surfaceType: zod
                  .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
                  .optional()
                  .describe(
                    'Surface type, from the same route as distance. Null when no group has a route.'
                  ),
                displayDistance: zod
                  .number()
                  .optional()
                  .describe(
                    "The distance in meters a card shows to the caller, computed by the server: the route of the group they joined when they are registered; otherwise the route every group of the ride rides; otherwise null — groups on different routes and caller not registered, a group without a route, or no group at all. Anonymous and non-member callers get the not-registered answer. Same value on list rows and on the detail; clients show it as is instead of choosing between distance, registeredGroup.distance and the groups'."
                  ),
                displayElevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'The elevation gain in meters a card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.'
                  ),
                startPlace: zod
                  .object({
                    id: zod.string().describe('Place ID (TSID)'),
                    name: zod.string(),
                    address: zod.string().optional(),
                    link: zod.string().optional(),
                    startPlace: zod.boolean(),
                    endPlace: zod.boolean(),
                    geometry: zod
                      .object({
                        type: zod.enum(['Point']),
                        coordinates: zod
                          .array(zod.number())
                          .describe('Coordinates [longitude, latitude]'),
                      })
                      .optional()
                      .describe('Location coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Start place'),
                endPlace: zod
                  .object({
                    id: zod.string().describe('Place ID (TSID)'),
                    name: zod.string(),
                    address: zod.string().optional(),
                    link: zod.string().optional(),
                    startPlace: zod.boolean(),
                    endPlace: zod.boolean(),
                    geometry: zod
                      .object({
                        type: zod.enum(['Point']),
                        coordinates: zod
                          .array(zod.number())
                          .describe('Coordinates [longitude, latitude]'),
                      })
                      .optional()
                      .describe('Location coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('End place'),
                topParticipants: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .describe('Public user information (limited fields)')
                  )
                  .describe(
                    'Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                  ),
                thumbnailLightUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailDarkUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                  ),
                deleted: zod.boolean().describe('Whether the ride is soft-deleted'),
                registered: zod
                  .boolean()
                  .describe(
                    "Whether the current user is registered in one of this ride's groups. False if anonymous."
                  ),
                registeredGroupId: zod
                  .string()
                  .optional()
                  .describe(
                    'ID (TSID) of the group the current user joined, null if not registered'
                  ),
                registeredGroup: zod
                  .object({
                    id: zod.string().describe('Group ID (TSID)'),
                    name: zod.string().describe('Group name'),
                    time: zod
                      .string()
                      .optional()
                      .describe(
                        "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                      ),
                    startAt: zod.iso
                      .datetime({ offset: true })
                      .describe(
                        "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                      ),
                    routeSlug: zod.string().optional().describe('Route slug'),
                    averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                    maxParticipants: zod
                      .int()
                      .optional()
                      .describe(
                        'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                      ),
                    countParticipants: zod.int().describe('Current number of participants'),
                    participants: zod
                      .array(
                        zod
                          .object({
                            id: zod.string().describe('User ID (TSID)'),
                            displayName: zod.string().describe('User display name'),
                            avatarUrl: zod.string().optional().describe('User avatar URL'),
                          })
                          .describe('Public user information (limited fields)')
                      )
                      .describe(
                        'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                      ),
                    sortOrder: zod.int().describe('Sort order'),
                    registered: zod
                      .boolean()
                      .describe(
                        'Whether the current user is registered in THIS group. False if anonymous.'
                      ),
                    full: zod
                      .boolean()
                      .describe(
                        'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                      ),
                    distance: zod
                      .number()
                      .optional()
                      .describe('Distance in meters of the group route, if it has one'),
                    elevationGain: zod
                      .number()
                      .optional()
                      .describe('Total elevation gain in meters of the group route, if it has one'),
                    leader: zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .optional()
                      .describe(
                        "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                      ),
                    thumbnailLightUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailDarkUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailUrl: zod
                      .string()
                      .optional()
                      .describe(
                        "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                      ),
                    thumbnailExtent: zod
                      .object({
                        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      })
                      .optional()
                      .describe(
                        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                      ),
                    gpsSyncStatuses: zod
                      .array(
                        zod
                          .object({
                            serviceType: zod
                              .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                              .describe('GPS service'),
                            state: zod
                              .enum([
                                'SENT',
                                'OUTDATED',
                                'PENDING',
                                'FAILING',
                                'RECONNECT_REQUIRED',
                              ])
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
                        "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                      ),
                    estimatedArrival: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                      ),
                    estimatedDurationMinutes: zod
                      .int()
                      .optional()
                      .describe(
                        'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                      ),
                    practice: zod
                      .enum(['ROAD', 'GRAVEL', 'MTB'])
                      .optional()
                      .describe(
                        'What the group rides, when the organiser said so; absent otherwise.'
                      ),
                    rollCall: zod
                      .object({
                        opensAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call opens'),
                        closesAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call closes'),
                      })
                      .optional()
                      .describe(
                        "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                      ),
                  })
                  .optional()
                  .describe(
                    'The group the current user joined, in full — the same object as the matching entry of groups. Null if not registered or anonymous. Set on list rows too, where groups is empty: a client rendering "my next ride" needs no second request for its group. Its leader is the group\'s own, null when none was designated.'
                  ),
                full: zod
                  .boolean()
                  .describe(
                    'Whether every group of the ride has reached its capacity. False when the ride has no group, or when at least one group has no maxParticipants.'
                  ),
                maxParticipants: zod
                  .int()
                  .optional()
                  .describe(
                    'Capacity of the whole ride: the sum of its groups\' maxParticipants, to render participantCount against it ("12/40"). Null when the ride has no group, or when at least one group has no maxParticipants — the ride then has no overall limit, and is never full. Set on list rows too, where groups is empty.'
                  ),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this ride — comments are members-only, so an outsider is told nothing, not even zero.'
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
                    "The team's RIDE tags the ride carries, sorted by label. Empty when it carries none."
                  ),
                weather: zod
                  .object({
                    status: zod
                      .enum([
                        'OK',
                        'STALE',
                        'NOT_YET_AVAILABLE',
                        'UNAVAILABLE',
                        'NO_LOCATION',
                        'OUT_OF_RANGE',
                      ])
                      .describe('OK, STALE or NOT_YET_AVAILABLE'),
                    availableFrom: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'
                      ),
                    weatherCode: zod.int().optional().describe('WMO code at the departure hour'),
                    condition: zod
                      .enum([
                        'CLEAR',
                        'MOSTLY_CLEAR',
                        'PARTLY_CLOUDY',
                        'OVERCAST',
                        'FOG',
                        'DRIZZLE',
                        'RAIN',
                        'HEAVY_RAIN',
                        'FREEZING_RAIN',
                        'SHOWERS',
                        'SNOW',
                        'THUNDERSTORM',
                      ])
                      .optional()
                      .describe(
                        'weatherCode folded into a condition, same table as WeatherConditionsDto.condition'
                      ),
                    daylight: zod
                      .boolean()
                      .optional()
                      .describe(
                        'Whether the departure itself (not the round model hour read for it) is between sunrise and sunset'
                      ),
                    temperature: zod
                      .number()
                      .optional()
                      .describe('Air temperature at the departure hour, °C'),
                    temperatureMin: zod
                      .number()
                      .optional()
                      .describe('Lowest temperature over the window, °C'),
                    temperatureMax: zod
                      .number()
                      .optional()
                      .describe('Highest temperature over the window, °C'),
                    maxPrecipitationProbability: zod
                      .int()
                      .optional()
                      .describe(
                        'Highest probability of precipitation over the window, %. Absent when the model gives none.'
                      ),
                    wind: zod
                      .object({
                        speed: zod.number().describe('Mean wind speed, km/h'),
                        gusts: zod
                          .number()
                          .optional()
                          .describe('Gusts, km/h. Absent when the model gives none.'),
                        direction: zod
                          .number()
                          .describe(
                            'Direction the wind comes FROM, degrees clockwise from north (0 = from the north, 90 = from the east)'
                          ),
                        compass: zod
                          .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
                          .describe(
                            'direction on the eight-point rose, still the direction the wind comes FROM'
                          ),
                      })
                      .optional()
                      .describe('Wind at the departure hour'),
                    rainAlert: zod
                      .object({
                        probability: zod
                          .int()
                          .describe('Probability of precipitation then, % (0–100)'),
                        time: zod.iso
                          .datetime({ offset: true })
                          .describe('When — the passage at the checkpoint, or the hour'),
                        distance: zod
                          .number()
                          .optional()
                          .describe(
                            "Where, metres from the start of the leg. Absent in a ride's summary, which only knows the departure point."
                          ),
                        condition: zod
                          .enum([
                            'CLEAR',
                            'MOSTLY_CLEAR',
                            'PARTLY_CLOUDY',
                            'OVERCAST',
                            'FOG',
                            'DRIZZLE',
                            'RAIN',
                            'HEAVY_RAIN',
                            'FREEZING_RAIN',
                            'SHOWERS',
                            'SNOW',
                            'THUNDERSTORM',
                          ])
                          .describe('The condition forecast then'),
                      })
                      .optional()
                      .describe(
                        "The first hour of the window with rain likely (50 % or more). Its distance is absent on a ride's summary, present on a trip stage's (the checkpoint's)"
                      ),
                    timezone: zod
                      .string()
                      .optional()
                      .describe(
                        "IANA zone the times of this summary (rain alert) are read in, as rendezvous with no zone mention. Set on a trip's card, where it is its next stage's zone — not TripDto.timezone, the first stage's. Absent elsewhere: the owner's timezone (RideDto, TripStageDto) applies."
                      ),
                  })
                  .optional()
                  .describe(
                    'The weather line of a card: the meeting point, over the window from the departure to the estimated arrival of the last group. Absent when there is nothing to show — finished or cancelled ride, no place, forecast not in cache yet; present only with status OK, STALE or NOT_YET_AVAILABLE. The full forecast is getRideWeather.'
                  ),
                templateId: zod
                  .string()
                  .optional()
                  .describe(
                    "The ride template this ride was created from (RideRequest.templateId at creation), or was attached to since (RideRequest.templateId on an update), so that a ride made again from it carries on the template's numbering. Null for a ride created without one or before this was kept, and once the template is deleted. An update never detaches it."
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
                    'What the caller may do with the ride: edit, delete, register, comment, see who rides. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Ride summary data'),
            zod
              .object({
                type: zod.enum(['POST']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listPublicationsResponsePublicationsItemTwoMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "URL template of the post's first image, the one a card shows. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                dateTime: zod.iso.datetime({ offset: true }).describe('Publication date/time'),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the post's times were entered in and read in: the team's at its last save. dateTime, publishAt are rendezvous in this zone."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                deleted: zod.boolean().describe('Whether the post is soft-deleted'),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this post — comments are members-only, so an outsider is told nothing, not even zero.'
                  ),
                signedAsTeam: zod
                  .boolean()
                  .describe(
                    'Whether the post is signed by the team rather than by its author. Readers are then not told who wrote it: createdBy is absent unless the caller administers the team or wrote the post.'
                  ),
                createdBy: zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .optional()
                  .describe(
                    'Who wrote the post. Absent when the caller is not a member of the team — member names are never sent to anyone else — and when the post is signed by the team (signedAsTeam) and the caller neither administers the team nor wrote it: render the team instead.'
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
                    "The team's POST tags the post carries, sorted by label. Empty when it carries none."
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
                    'What the caller may do with the post: edit, delete, comment. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Post summary data'),
            zod
              .object({
                type: zod.enum(['TRIP']),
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
                id: zod.string().describe('Publication ID (TSID)'),
                slug: zod.string().describe('Publication URL slug'),
                name: zod.string().describe('Publication name'),
                media: zod
                  .object({
                    markdown: zod
                      .string()
                      .max(listPublicationsResponsePublicationsItemThreeMediaMarkdownMax)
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
                  .describe('Publication media'),
                excerpt: zod
                  .string()
                  .optional()
                  .describe(
                    "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
                  ),
                dateTime: zod.iso.datetime({ offset: true }).describe('Trip start date/time'),
                timezone: zod
                  .string()
                  .describe(
                    "IANA zone the trip's times were entered in and read in: its first stage's, else its route's, else the team's. dateTime, endDate, endDateTime and publishAt are rendezvous in this zone."
                  ),
                endDate: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe(
                    'Date of the last stage — the day the trip ends. Null when the trip has no stage, in which case it lasts a day and dateTime is both ends.'
                  ),
                endDateTime: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "When the trip is over, computed by the server: the end of its latest stage — its departure plus its route's length at its average speed, or plus 3 hours when the stage has no speed or no route — or dateTime plus 3 hours for a trip with no stage. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read."
                  ),
                status: zod
                  .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
                  .describe('Publication status'),
                version: zod
                  .int()
                  .describe(
                    'Revision counter of the trip, raised by every save of the trip or of its stages and by a scheduled publication. Sent back as TripRequest.expectedVersion, it makes a stale save fail with 409 TRIP_VERSION_CONFLICT instead of overwriting.'
                  ),
                finished: zod
                  .boolean()
                  .describe(
                    'Whether the trip is over, computed by the server when the response is built: its last stage (endDate, or dateTime when there is none) has started. Independent of status — a past cancelled trip is both CANCELLED and finished.'
                  ),
                visibility: zod
                  .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                  .describe('Visibility level'),
                publishAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Publication timestamp'),
                createdAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Creation timestamp'),
                updatedAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
                  ),
                routeSlug: zod.string().optional().describe('Route slug'),
                participantCount: zod.int().describe('Number of participants'),
                stageCount: zod.int().describe('Number of stages'),
                totalDistance: zod
                  .number()
                  .optional()
                  .describe(
                    'Distance in metres over every stage that has a route. Null when no stage has one — an unrouted trip has no distance, which is not the same as a distance of zero.'
                  ),
                totalElevationGain: zod
                  .number()
                  .optional()
                  .describe(
                    'Elevation gain in metres over every stage that has a route. Null when no stage has one.'
                  ),
                stages: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('Stage ID (TSID)'),
                        slug: zod.string().describe('Stage slug'),
                        name: zod.string().describe('Stage name'),
                        dateTime: zod.iso.datetime({ offset: true }).describe('Stage date/time'),
                        timezone: zod
                          .string()
                          .describe(
                            "IANA zone the stage's time was entered in and is read in: its start place's, else its route's, else the previous stage's, else the trip route's, else the team's. A stage may differ from its trip."
                          ),
                        averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                        route: zod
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
                                  .max(
                                    listPublicationsResponsePublicationsItemThreeStagesItemRouteMediaMarkdownMax
                                  )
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                              width: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
                                              height: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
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
                                              width: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
                                              height: zod
                                                .number()
                                                .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                                            width: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
                                            height: zod
                                              .number()
                                              .describe('Fraction of the side, in ]0, 1]'),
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
                            surfaceType: zod
                              .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
                              .describe('Surface type'),
                            visibility: zod
                              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
                              .describe('Whether the route is public'),
                            createdAt: zod.iso
                              .datetime({ offset: true })
                              .describe('Creation timestamp'),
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
                                      .enum([
                                        'SENT',
                                        'OUTDATED',
                                        'PENDING',
                                        'FAILING',
                                        'RECONNECT_REQUIRED',
                                      ])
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
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('First point of the route'),
                            end: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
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
                          .optional()
                          .describe('Route'),
                        startPlace: zod
                          .object({
                            id: zod.string().describe('Place ID (TSID)'),
                            name: zod.string(),
                            address: zod.string().optional(),
                            link: zod.string().optional(),
                            startPlace: zod.boolean(),
                            endPlace: zod.boolean(),
                            geometry: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('Location coordinates [longitude, latitude]'),
                          })
                          .optional()
                          .describe('Start place'),
                        endPlace: zod
                          .object({
                            id: zod.string().describe('Place ID (TSID)'),
                            name: zod.string(),
                            address: zod.string().optional(),
                            link: zod.string().optional(),
                            startPlace: zod.boolean(),
                            endPlace: zod.boolean(),
                            geometry: zod
                              .object({
                                type: zod.enum(['Point']),
                                coordinates: zod
                                  .array(zod.number())
                                  .describe('Coordinates [longitude, latitude]'),
                              })
                              .optional()
                              .describe('Location coordinates [longitude, latitude]'),
                          })
                          .optional()
                          .describe('End place'),
                        media: zod
                          .object({
                            markdown: zod
                              .string()
                              .max(
                                listPublicationsResponsePublicationsItemThreeStagesItemMediaMarkdownMax
                              )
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                          width: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
                                          height: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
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
                                          width: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
                                          height: zod
                                            .number()
                                            .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                                        width: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
                                        height: zod
                                          .number()
                                          .describe('Fraction of the side, in ]0, 1]'),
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
                        sortOrder: zod.int().describe('Sort order'),
                        stageIndex: zod
                          .int()
                          .describe(
                            "Position of this stage among the trip's live stages, 1-based — the 'Day 2' of a stage header. Unlike sortOrder, which is a persisted rank that may have gaps, this is a rank a client can print."
                          ),
                        stageCount: zod
                          .int()
                          .describe(
                            "How many live stages the trip has — the '/ 5' of 'Day 2 / 5'."
                          ),
                        commentCount: zod
                          .int()
                          .optional()
                          .describe(
                            "Number of comments on the stage's own thread. Absent when the caller cannot read comments (not a member of the team), like TripDto.commentCount."
                          ),
                        estimatedArrival: zod.iso
                          .datetime({ offset: true })
                          .optional()
                          .describe(
                            "When the stage is expected to end: dateTime plus its route's length at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime."
                          ),
                        estimatedDurationMinutes: zod
                          .int()
                          .optional()
                          .describe(
                            'Minutes from dateTime to estimatedArrival, rounded. Absent when estimatedArrival is.'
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
                            "What the caller may do with the stage: comment on it, and edit or delete it — through its trip, which a stage is written with. No allowedVisibilities: a stage has its trip's visibility."
                          ),
                      })
                      .describe('Trip stage information')
                  )
                  .describe('Trip stages'),
                participants: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .describe('Public user information (limited fields)')
                  )
                  .describe(
                    'The first participants of the trip (at most 8), earliest registrations first — enough to draw avatars; empty on a list row. participantCount is the total; the whole list is paginated and searched by GET …/trips/{tripSlug}/participants. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                  ),
                thumbnailLightUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailDarkUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                  ),
                deleted: zod.boolean().describe('Whether the trip is soft-deleted'),
                registered: zod
                  .boolean()
                  .describe(
                    'Whether the current user is registered for this trip. False if anonymous.'
                  ),
                commentCount: zod
                  .int()
                  .optional()
                  .describe(
                    'Number of comments, replies included. Absent when the caller may not read the comments of this trip — comments are members-only, so an outsider is told nothing, not even zero.'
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
                    "The team's TRIP tags the trip carries, sorted by label. Empty when it carries none."
                  ),
                weather: zod
                  .object({
                    status: zod
                      .enum([
                        'OK',
                        'STALE',
                        'NOT_YET_AVAILABLE',
                        'UNAVAILABLE',
                        'NO_LOCATION',
                        'OUT_OF_RANGE',
                      ])
                      .describe('OK, STALE or NOT_YET_AVAILABLE'),
                    availableFrom: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'
                      ),
                    weatherCode: zod.int().optional().describe('WMO code at the departure hour'),
                    condition: zod
                      .enum([
                        'CLEAR',
                        'MOSTLY_CLEAR',
                        'PARTLY_CLOUDY',
                        'OVERCAST',
                        'FOG',
                        'DRIZZLE',
                        'RAIN',
                        'HEAVY_RAIN',
                        'FREEZING_RAIN',
                        'SHOWERS',
                        'SNOW',
                        'THUNDERSTORM',
                      ])
                      .optional()
                      .describe(
                        'weatherCode folded into a condition, same table as WeatherConditionsDto.condition'
                      ),
                    daylight: zod
                      .boolean()
                      .optional()
                      .describe(
                        'Whether the departure itself (not the round model hour read for it) is between sunrise and sunset'
                      ),
                    temperature: zod
                      .number()
                      .optional()
                      .describe('Air temperature at the departure hour, °C'),
                    temperatureMin: zod
                      .number()
                      .optional()
                      .describe('Lowest temperature over the window, °C'),
                    temperatureMax: zod
                      .number()
                      .optional()
                      .describe('Highest temperature over the window, °C'),
                    maxPrecipitationProbability: zod
                      .int()
                      .optional()
                      .describe(
                        'Highest probability of precipitation over the window, %. Absent when the model gives none.'
                      ),
                    wind: zod
                      .object({
                        speed: zod.number().describe('Mean wind speed, km/h'),
                        gusts: zod
                          .number()
                          .optional()
                          .describe('Gusts, km/h. Absent when the model gives none.'),
                        direction: zod
                          .number()
                          .describe(
                            'Direction the wind comes FROM, degrees clockwise from north (0 = from the north, 90 = from the east)'
                          ),
                        compass: zod
                          .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
                          .describe(
                            'direction on the eight-point rose, still the direction the wind comes FROM'
                          ),
                      })
                      .optional()
                      .describe('Wind at the departure hour'),
                    rainAlert: zod
                      .object({
                        probability: zod
                          .int()
                          .describe('Probability of precipitation then, % (0–100)'),
                        time: zod.iso
                          .datetime({ offset: true })
                          .describe('When — the passage at the checkpoint, or the hour'),
                        distance: zod
                          .number()
                          .optional()
                          .describe(
                            "Where, metres from the start of the leg. Absent in a ride's summary, which only knows the departure point."
                          ),
                        condition: zod
                          .enum([
                            'CLEAR',
                            'MOSTLY_CLEAR',
                            'PARTLY_CLOUDY',
                            'OVERCAST',
                            'FOG',
                            'DRIZZLE',
                            'RAIN',
                            'HEAVY_RAIN',
                            'FREEZING_RAIN',
                            'SHOWERS',
                            'SNOW',
                            'THUNDERSTORM',
                          ])
                          .describe('The condition forecast then'),
                      })
                      .optional()
                      .describe(
                        "The first hour of the window with rain likely (50 % or more). Its distance is absent on a ride's summary, present on a trip stage's (the checkpoint's)"
                      ),
                    timezone: zod
                      .string()
                      .optional()
                      .describe(
                        "IANA zone the times of this summary (rain alert) are read in, as rendezvous with no zone mention. Set on a trip's card, where it is its next stage's zone — not TripDto.timezone, the first stage's. Absent elsewhere: the owner's timezone (RideDto, TripStageDto) applies."
                      ),
                  })
                  .optional()
                  .describe(
                    "The weather line of a list card: that of the trip's next leg — its first stage still to leave, else the trip itself when it has no stage — at the start of its route, over the window from its departure to its estimated arrival. Absent when there is nothing to show — trip finished, draft or cancelled, next stage without a route, forecast not in cache yet — and on the trip's own detail, which reads getTripWeather; present only with status OK, STALE or NOT_YET_AVAILABLE."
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
                    'What the caller may do with the trip: edit, delete, register, comment, see who goes. allowedVisibilities is only on the detail.'
                  ),
              })
              .describe('Trip data'),
          ])
          .and(
            zod.object({
              type: zod.enum(['RIDE', 'POST', 'TRIP']).optional(),
              visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).optional(),
              name: zod.string().optional(),
            })
          )
          .describe('Publication data')
      )
      .describe('List of publications'),
    total: zod.int().describe('Total number of publications'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
    upcomingTotal: zod
      .int()
      .optional()
      .describe(
        "With when=UPCOMING_FIRST only, null otherwise: how many of the 'total' rows are in the first section, « À venir » (rides and trips not over yet). They are the first upcomingTotal rows of the whole list, so the row at position page * size + i (i its index in 'publications') is « À venir » when that position is below upcomingTotal, « Plus tôt » otherwise; the second section counts total - upcomingTotal. Same filters and same instant as the page."
      ),
  })
  .describe('Paginated publication list response')

/**
 * How many of the team's publications match the filters, with none of them read. Accepts exactly the same filters as the listing, minus pagination, so a count and the list it opens can never disagree.
 * @summary Count publications
 */
export const CountPublicationsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const countPublicationsQueryDatedDefault = false
export const countPublicationsQueryParticipatingDefault = false
export const countPublicationsQueryWithFullGroupDefault = false
export const countPublicationsQueryWithoutRouteDefault = false

export const CountPublicationsQueryParams = zod.object({
  dated: zod
    .boolean()
    .default(countPublicationsQueryDatedDefault)
    .describe(
      'Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.'
    ),
  from: zod.string().optional().describe('Start date filter (ISO format)'),
  participating: zod
    .boolean()
    .default(countPublicationsQueryParticipatingDefault)
    .describe(
      'Only publications the current user is registered to (rides and trips). Yields zero for an anonymous visitor.'
    ),
  search: zod.string().optional().describe('Search by name/markdown'),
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
  when: zod
    .enum(['UPCOMING', 'PAST', 'UPCOMING_FIRST', 'EARLIER'])
    .optional()
    .describe(
      "Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first."
    ),
  withFullGroup: zod
    .boolean()
    .default(countPublicationsQueryWithFullGroupDefault)
    .describe(
      'Only the rides with at least one group at capacity (maxParticipants reached), never a ride of a team that does not manage group sizes. Every other type of publication is left out.'
    ),
  withoutRoute: zod
    .boolean()
    .default(countPublicationsQueryWithoutRouteDefault)
    .describe(
      'Only the rides with at least one group still without a route (a route to come). Every other type of publication is left out.'
    ),
})

export const CountPublicationsResponse = zod
  .object({
    total: zod.int().describe('Total number of matching items'),
  })
  .describe('Number of items matching a filter set')
