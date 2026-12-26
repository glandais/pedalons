import * as zod from 'zod'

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

export const createRideResponseMediaMarkdownMax = 100000

export const CreateRideResponse = zod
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
        markdown: zod.string().max(createRideResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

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

export const updateRideResponseMediaMarkdownMax = 100000

export const UpdateRideResponse = zod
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
        markdown: zod.string().max(updateRideResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

/**
 * Get detailed ride information including groups
 * @summary Get ride details
 */
export const GetRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRideResponseMediaMarkdownMax = 100000

export const GetRideResponse = zod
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
        markdown: zod.string().max(getRideResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

/**
 * Soft delete a ride. Requires organizer permissions.
 * @summary Delete ride
 */
export const DeleteRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DeleteRideResponse = zod.void()

/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 */
export const GetRideCancellationReachParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRideCancellationReachResponse = zod
  .object({
    available: zod.boolean().describe('False when the server cannot send push notifications'),
    total: zod.int().describe('How many people the count is about'),
    reachable: zod
      .int()
      .optional()
      .describe(
        'Rounded down to ten; at least this many. Null when the number could point at someone, or when push is not available. Never who.'
      ),
  })
  .describe('How many people a push notification can reach. Since 23.7.0')

/**
 * Join a ride group
 * @summary Join ride group
 */
export const JoinGroupParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const JoinGroupResponse = zod
  .object({
    id: zod.string().describe('Participation ID (TSID)'),
    userId: zod.string().describe('User ID (TSID)'),
    registeredAt: zod.iso.datetime({ offset: true }).optional().describe('Registration timestamp'),
  })
  .describe('Ride participation information')

/**
 * Leave a ride group
 * @summary Leave ride group
 */
export const LeaveGroupParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const LeaveGroupResponse = zod.void()

/**
 * Ticks or unticks the named people and answers the whole list read again; whoever is no longer registered in the group is ignored. Same rights and window as the read. Since 23.6.0
 * @summary Tick who is there
 */
export const MarkRollCallParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const markRollCallBodyMarksItemUserIdRegExp = new RegExp('\\S')
export const markRollCallBodyMarksMin = 1
export const markRollCallBodyMarksMax = 200

export const MarkRollCallBody = zod
  .object({
    marks: zod
      .array(
        zod
          .object({
            userId: zod
              .string()
              .regex(markRollCallBodyMarksItemUserIdRegExp)
              .describe('User ID (TSID)'),
            present: zod.boolean().describe('Whether the person is there'),
          })
          .describe("One person's tick")
      )
      .min(markRollCallBodyMarksMin)
      .max(markRollCallBodyMarksMax)
      .describe('At most 200, each person once'),
  })
  .describe(
    'The ticks that changed, never the whole list: whoever is not named stays as they are, and the last write wins'
  )

export const MarkRollCallResponse = zod
  .object({
    people: zod
      .array(
        zod
          .object({
            user: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .describe('The person'),
            present: zod.boolean().describe('Whether they are ticked as there'),
          })
          .describe('One person registered in the group')
      )
      .describe('Everyone registered in the group, by name'),
    presentCount: zod.int().describe('How many of them are ticked'),
    closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
  })
  .describe('The roll call of one group')

/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 */
export const GetRollCallParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRollCallResponse = zod
  .object({
    people: zod
      .array(
        zod
          .object({
            user: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .describe('The person'),
            present: zod.boolean().describe('Whether they are ticked as there'),
          })
          .describe('One person registered in the group')
      )
      .describe('Everyone registered in the group, by name'),
    presentCount: zod.int().describe('How many of them are ticked'),
    closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
  })
  .describe('The roll call of one group')

/**
 * Writes the whole after-ride text of one group, once it has left; both fields empty removes it. Organizers, or the group's capitaine while a member of the team.
 * @summary Tell how a group's ride went
 */
export const SaveRideStoryParams = zod.object({
  groupId: zod.string().describe('Group ID (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const saveRideStoryBodyTurnoutMax = 120

export const saveRideStoryBodyTextMax = 2000

export const SaveRideStoryBody = zod
  .object({
    turnout: zod
      .string()
      .max(saveRideStoryBodyTurnoutMax)
      .optional()
      .describe('Who came, in words, up to 120 characters'),
    text: zod
      .string()
      .max(saveRideStoryBodyTextMax)
      .optional()
      .describe('How the ride went, plain text, up to 2000 characters'),
    expectedVersion: zod
      .int()
      .optional()
      .describe(
        'The version of the text being replaced; omitted when none was seen. A mismatch is a 409 RIDE_STORY_CONFLICT.'
      ),
  })
  .describe('The whole text of one group: a field left out is emptied, both empty removes the text')

export const SaveRideStoryResponse = zod
  .object({
    groupId: zod.string().describe('Group ID (TSID)'),
    canEdit: zod.boolean().describe("Whether the caller may write this group's text"),
    story: zod
      .object({
        turnout: zod.string().optional().describe('Free text, never a number to add up'),
        text: zod.string().optional().describe('Plain text about the ride, no markdown'),
        author: zod
          .object({
            id: zod.string().describe('User ID (TSID)'),
            displayName: zod.string().describe('User display name'),
            avatarUrl: zod.string().optional().describe('User avatar URL'),
          })
          .describe('The last person who wrote'),
        authorIsLeader: zod
          .boolean()
          .describe("Whether they were the group's capitaine when they wrote"),
        canReport: zod.boolean().describe('Whether the caller may report this text'),
        updatedAt: zod.iso.datetime({ offset: true }),
        version: zod.int().describe('To send back as expectedVersion'),
      })
      .optional()
      .describe('The text; null when nothing is written'),
  })
  .describe("One group's place in what was written after a ride")

/**
 * Moves the caller from their group of the ride to this one, in one transaction: on any refusal the registration stays where it was. The same checks as join for the group joined (full, already left, ride cancelled or not readable). Switching to the group already joined changes nothing (200). The organisers are told of the new group as of a join.
 * @summary Switch ride group
 */
export const SwitchGroupParams = zod.object({
  groupId: zod.string().describe('Group to move to (TSID)'),
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const SwitchGroupResponse = zod
  .object({
    id: zod.string().describe('Participation ID (TSID)'),
    userId: zod.string().describe('User ID (TSID)'),
    registeredAt: zod.iso.datetime({ offset: true }).optional().describe('Registration timestamp'),
  })
  .describe('Ride participation information')

/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 */
export const DownloadRideIcsParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DownloadRideIcsResponse = zod.unknown()

/**
 * Send a short plain-text message to the people registered to a published ride, all of them or one group, among the groups that have not left. Each receives it in their notifications (a RIDE_UPDATED whose changes are MESSAGE) and, unless turned off, as a push notification; never by e-mail. The sender does not receive it. It cannot be edited or withdrawn. Limited per ride and per person over 24 hours. Requires the right to edit the ride.
 * @summary Message the people registered
 */
export const SendRideMessageParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const sendRideMessageBodyMessageMax = 280

export const sendRideMessageBodyMessageRegExp = new RegExp('\\S')

export const SendRideMessageBody = zod
  .object({
    message: zod
      .string()
      .max(sendRideMessageBodyMessageMax)
      .regex(sendRideMessageBodyMessageRegExp)
      .describe('Plain text; line breaks and runs of spaces are flattened to one space'),
    groupId: zod
      .string()
      .optional()
      .describe('ID (TSID) of the one group to write to; absent for every group'),
  })
  .describe('A short message to the people registered to a ride')

export const SendRideMessageResponse = zod
  .object({
    recipientCount: zod.int().describe('How many people it was written to, the sender left out'),
  })
  .describe('A message was sent')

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

export const GetRideParticipantsResponse = zod
  .object({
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
      .describe('Participants of this page, in registration order (earliest first)'),
    total: zod
      .int()
      .describe(
        'Number of participants matching the search, over every page — the M of « N of M »'
      ),
    page: zod.int().describe('Current page number (0-based)'),
    size: zod.int().describe('Page size actually applied'),
  })
  .describe('Paginated list of the people registered to a ride, a ride group or a trip')

/**
 * Erase a soft-deleted ride and everything that hangs off it (groups, participations, comments, files). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
 * @summary Permanently delete ride
 */
export const PurgeRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const PurgeRideResponse = zod.void()

/**
 * Change ride URL slug. Requires organizer permissions.
 * @summary Change ride slug
 */
export const ChangeRideSlugParams = zod.object({
  rideSlug: zod.string().describe('Current ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const changeRideSlugBodySlugMax = 200

export const changeRideSlugBodySlugRegExp = new RegExp('^[a-z0-9]+(-[a-z0-9]+)*$')

export const ChangeRideSlugBody = zod
  .object({
    slug: zod
      .string()
      .max(changeRideSlugBodySlugMax)
      .regex(changeRideSlugBodySlugRegExp)
      .describe('New slug (lowercase letters, numbers, and hyphens only)'),
  })
  .describe('Slug change request')

export const changeRideSlugResponseMediaMarkdownMax = 100000

export const ChangeRideSlugResponse = zod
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
        markdown: zod.string().max(changeRideSlugResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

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

export const changeRideStatusResponseMediaMarkdownMax = 100000

export const ChangeRideStatusResponse = zod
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
        markdown: zod.string().max(changeRideStatusResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 */
export const GetRideStoriesParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRideStoriesResponse = zod
  .object({
    groups: zod
      .array(
        zod
          .object({
            groupId: zod.string().describe('Group ID (TSID)'),
            canEdit: zod.boolean().describe("Whether the caller may write this group's text"),
            story: zod
              .object({
                turnout: zod.string().optional().describe('Free text, never a number to add up'),
                text: zod.string().optional().describe('Plain text about the ride, no markdown'),
                author: zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .describe('The last person who wrote'),
                authorIsLeader: zod
                  .boolean()
                  .describe("Whether they were the group's capitaine when they wrote"),
                canReport: zod.boolean().describe('Whether the caller may report this text'),
                updatedAt: zod.iso.datetime({ offset: true }),
                version: zod.int().describe('To send back as expectedVersion'),
              })
              .optional()
              .describe('The text; null when nothing is written'),
          })
          .describe("One group's place in what was written after a ride")
      )
      .describe(
        "The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published."
      ),
  })
  .describe('What was written after a ride, per group')

/**
 * Restore a soft-deleted ride. Requires organizer permissions.
 * @summary Restore ride
 */
export const UndeleteRideParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const undeleteRideResponseMediaMarkdownMax = 100000

export const UndeleteRideResponse = zod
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
        markdown: zod.string().max(undeleteRideResponseMediaMarkdownMax).describe('Markdown'),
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
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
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
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    publishAt: zod.iso.datetime({ offset: true }).optional().describe('Publication timestamp'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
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
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            rollCall: zod
              .object({
                opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
                closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
            routeSlug: zod.string().optional().describe('Slug of the group route, if it has one'),
            distance: zod
              .number()
              .optional()
              .describe('Distance in meters of the group route, if it has one'),
            elevationGain: zod
              .number()
              .optional()
              .describe('Total elevation gain in meters of the group route, if it has one'),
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
      .describe('Surface type, from the same route as distance. Null when no group has a route.'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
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
      .describe('ID (TSID) of the group the current user joined, null if not registered'),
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
          .describe('Whether the current user is registered in THIS group. False if anonymous.'),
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
          .describe('What the group rides, when the organiser said so; absent otherwise.'),
        rollCall: zod
          .object({
            opensAt: zod.iso.datetime({ offset: true }).describe('When the roll call opens'),
            closesAt: zod.iso.datetime({ offset: true }).describe('When the roll call closes'),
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
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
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
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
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
        temperature: zod.number().optional().describe('Air temperature at the departure hour, °C'),
        temperatureMin: zod.number().optional().describe('Lowest temperature over the window, °C'),
        temperatureMax: zod.number().optional().describe('Highest temperature over the window, °C'),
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
            probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
  .describe('Ride summary data')

/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 */
export const GetRideWeatherParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetRideWeatherResponse = zod
  .object({
    status: zod
      .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
      .describe(
        "Overall state. OK and STALE (shown, flagged as old) carry the forecast; NOT_YET_AVAILABLE comes with availableFrom; UNAVAILABLE (nothing in cache yet, or the provider failing) offers to retry; NO_LOCATION is worth a word to the organisers only; OUT_OF_RANGE (over — its last group back, the ride's estimated end —, cancelled) shows nothing. A ride that has left but whose groups are still out, or still to leave, keeps its forecast."
      ),
    availableFrom: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'),
    fetchedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('The oldest fetch among the forecasts read'),
    departure: zod
      .object({
        status: zod
          .enum(['OK', 'STALE', 'NOT_YET_AVAILABLE', 'UNAVAILABLE', 'NO_LOCATION', 'OUT_OF_RANGE'])
          .describe(
            'State of the departure forecast. conditions is present for OK and STALE only.'
          ),
        conditions: zod
          .object({
            time: zod.iso
              .datetime({ offset: true })
              .describe('The forecast hour used: the one nearest the moment asked about'),
            weatherCode: zod
              .int()
              .describe(
                'WMO weather interpretation code, as the model gives it. condition is its folding; a client reads condition, this is for the curious.'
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
              .describe(
                'weatherCode folded into what a rider decides on. WMO code → condition: 0 CLEAR; 1 MOSTLY_CLEAR; 2 PARTLY_CLOUDY; 3 OVERCAST; 45, 48 FOG; 51, 53, 55 DRIZZLE; 56, 57, 66, 67 FREEZING_RAIN; 61, 63 RAIN; 65 HEAVY_RAIN; 71, 73, 75, 77, 85, 86 SNOW; 80, 81, 82 SHOWERS; 95, 96, 99 THUNDERSTORM; any other OVERCAST. A client meeting a value it does not know shows a plain cloud.'
              ),
            daylight: zod
              .boolean()
              .describe(
                "Whether the moment asked about (the departure, the checkpoint's passage) falls between sunrise and sunset at that place — not time, the round model hour. Picks the day or night icon"
              ),
            temperature: zod.number().describe('Air temperature at 2 m, °C'),
            apparentTemperature: zod
              .number()
              .describe('Felt temperature (wind chill, humidity), °C'),
            precipitationProbability: zod
              .int()
              .optional()
              .describe(
                'Probability of precipitation, % (0–100). Absent when the model gives none.'
              ),
            precipitation: zod
              .number()
              .describe('Precipitation over the hour (rain, showers, snow), mm'),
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
              .describe('Wind of that hour'),
          })
          .optional()
          .describe('The forecast of the departure hour, for OK and STALE'),
        sunrise: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe("Sunrise at the meeting point, on the departure's local date"),
        sunset: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe("Sunset at the meeting point, on the departure's local date"),
        fetchedAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When the forecast of the meeting point was last fetched'),
      })
      .describe(
        "The meeting point when the ride leaves: the earliest startAt of its groups, its dateTime without one. Each leg carries its own, at the group's start."
      ),
    legs: zod
      .array(
        zod
          .object({
            groupId: zod
              .string()
              .optional()
              .describe(
                "The ride group (TSID). Absent for a ride without groups — the leg has no route — and for a trip's legs, which TripStageWeatherDto.stageId names."
              ),
            status: zod
              .enum([
                'OK',
                'STALE',
                'NOT_YET_AVAILABLE',
                'UNAVAILABLE',
                'NO_LOCATION',
                'OUT_OF_RANGE',
              ])
              .describe(
                "State of this leg's forecast. NO_LOCATION when the leg has no route to sample: then no checkpoint, no segment. NOT_YET_AVAILABLE when it leaves beyond the seven-day horizon: checkpoints and times without weather, and availableFrom. OUT_OF_RANGE for a trip stage already over (its estimated end passed): nothing to show."
              ),
            availableFrom: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                "For NOT_YET_AVAILABLE: when this leg's forecast opens, seven days before it leaves"
              ),
            startTime: zod.iso.datetime({ offset: true }).describe('When the leg leaves'),
            averageSpeed: zod.number().describe('Speed used for the passages, km/h'),
            speedIsDefault: zod
              .boolean()
              .describe(
                'Whether averageSpeed is the 25 km/h default, the group or stage having none — to be said on screen'
              ),
            distance: zod.number().describe("Length of the leg's route, metres"),
            arrivalTime: zod.iso.datetime({ offset: true }).describe('Estimated arrival'),
            fetchedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('The oldest fetch among the forecasts this leg reads'),
            checkpoints: zod
              .array(
                zod
                  .object({
                    index: zod.int().describe('Position of the point on the leg, 0 for the start'),
                    kind: zod
                      .enum(['START', 'EN_ROUTE', 'FINISH'])
                      .describe('Where the point stands on the leg'),
                    distance: zod
                      .number()
                      .describe(
                        "Distance from the start of the leg's route, metres: its tracks laid end to end in the order of their ids, without counting the gap between the end of one track and the start of the next. To place the point on the geometry, add up the lengths of the previous tracks: the 4th coordinate of a track geometry restarts at 0 on each track."
                      ),
                    elevation: zod
                      .number()
                      .optional()
                      .describe('Elevation of the point, metres, from the track'),
                    time: zod.iso
                      .datetime({ offset: true })
                      .describe("Estimated passage, from the leg's start time and speed"),
                    weather: zod
                      .object({
                        time: zod.iso
                          .datetime({ offset: true })
                          .describe(
                            'The forecast hour used: the one nearest the moment asked about'
                          ),
                        weatherCode: zod
                          .int()
                          .describe(
                            'WMO weather interpretation code, as the model gives it. condition is its folding; a client reads condition, this is for the curious.'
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
                          .describe(
                            'weatherCode folded into what a rider decides on. WMO code → condition: 0 CLEAR; 1 MOSTLY_CLEAR; 2 PARTLY_CLOUDY; 3 OVERCAST; 45, 48 FOG; 51, 53, 55 DRIZZLE; 56, 57, 66, 67 FREEZING_RAIN; 61, 63 RAIN; 65 HEAVY_RAIN; 71, 73, 75, 77, 85, 86 SNOW; 80, 81, 82 SHOWERS; 95, 96, 99 THUNDERSTORM; any other OVERCAST. A client meeting a value it does not know shows a plain cloud.'
                          ),
                        daylight: zod
                          .boolean()
                          .describe(
                            "Whether the moment asked about (the departure, the checkpoint's passage) falls between sunrise and sunset at that place — not time, the round model hour. Picks the day or night icon"
                          ),
                        temperature: zod.number().describe('Air temperature at 2 m, °C'),
                        apparentTemperature: zod
                          .number()
                          .describe('Felt temperature (wind chill, humidity), °C'),
                        precipitationProbability: zod
                          .int()
                          .optional()
                          .describe(
                            'Probability of precipitation, % (0–100). Absent when the model gives none.'
                          ),
                        precipitation: zod
                          .number()
                          .describe('Precipitation over the hour (rain, showers, snow), mm'),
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
                          .describe('Wind of that hour'),
                      })
                      .optional()
                      .describe(
                        'The forecast at the passage. Absent when nothing is in cache for that place yet.'
                      ),
                    relativeWind: zod
                      .enum(['HEAD', 'CROSS', 'TAIL'])
                      .optional()
                      .describe(
                        'How the rider meets the wind on the stretch that starts here (for the finish, the stretch that ends here). Absent without weather.'
                      ),
                    headwind: zod
                      .number()
                      .optional()
                      .describe(
                        'Mean head component of the wind on that stretch, km/h, signed: positive against the rider, negative behind'
                      ),
                    relativeWindAngle: zod
                      .number()
                      .optional()
                      .describe(
                        'Direction the wind blows TOWARDS, relative to the direction of travel, degrees clockwise: 0 = from behind (pushing), 90 = from the left, 180 = in the face. Draw the arrow pointing forward, then rotate it by this angle.'
                      ),
                  })
                  .describe(
                    'A forecast point along a leg, about every 15 km plus the finish. Deliberately carries no coordinates: place it by distance on the route geometry the client may read.'
                  )
              )
              .describe('Forecast points, start to finish'),
            segments: zod
              .array(
                zod
                  .object({
                    fromDistance: zod
                      .number()
                      .describe(
                        "Start of the stretch, equal to its checkpoint's distance: metres from the start of the route, its tracks laid end to end in the order of their ids, without counting the gap between the end of one track and the start of the next (unlike the 4th coordinate of a track geometry, which restarts at 0 on each track)."
                      ),
                    toDistance: zod
                      .number()
                      .describe(
                        "End of the stretch, equal to the next checkpoint's distance: metres from the start of the route, its tracks laid end to end in the order of their ids, without counting the gap between the end of one track and the start of the next (unlike the 4th coordinate of a track geometry, which restarts at 0 on each track)."
                      ),
                    relativeWind: zod
                      .enum(['HEAD', 'CROSS', 'TAIL'])
                      .describe(
                        'HEAD when the head component exceeds half the wind speed, TAIL below minus half, CROSS otherwise. Always shown with its label and an arrow, not by colour alone.'
                      ),
                    headwind: zod
                      .number()
                      .describe('Mean head component, km/h, signed: positive against the rider'),
                  })
                  .describe(
                    'The wind on the stretch between two checkpoints, as the rider meets it'
                  )
              )
              .describe('The wind stretch by stretch, from one checkpoint to the next'),
            windExposure: zod
              .object({
                head: zod.number().describe('Metres with a HEAD wind'),
                cross: zod.number().describe('Metres with a CROSS wind'),
                tail: zod.number().describe('Metres with a TAIL wind'),
              })
              .describe('Distance ridden against, across and with the wind'),
            prevailingWind: zod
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
              .describe(
                "The leg's dominant wind: circular mean of the directions, mean speed, highest gust"
              ),
            rainAlert: zod
              .object({
                probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
              .describe('The first checkpoint where rain becomes likely, if any'),
            summary: zod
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
                    probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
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
                "The leg's weather in one line, for its card: the first checkpoint's hour, the extremes over the checkpoints, the rain alert — as TripStageWeatherDto.summary for a stage. Present when status is OK, STALE or NOT_YET_AVAILABLE (then status and availableFrom only)."
              ),
            departure: zod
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
                  .describe(
                    'State of the departure forecast. conditions is present for OK and STALE only.'
                  ),
                conditions: zod
                  .object({
                    time: zod.iso
                      .datetime({ offset: true })
                      .describe('The forecast hour used: the one nearest the moment asked about'),
                    weatherCode: zod
                      .int()
                      .describe(
                        'WMO weather interpretation code, as the model gives it. condition is its folding; a client reads condition, this is for the curious.'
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
                      .describe(
                        'weatherCode folded into what a rider decides on. WMO code → condition: 0 CLEAR; 1 MOSTLY_CLEAR; 2 PARTLY_CLOUDY; 3 OVERCAST; 45, 48 FOG; 51, 53, 55 DRIZZLE; 56, 57, 66, 67 FREEZING_RAIN; 61, 63 RAIN; 65 HEAVY_RAIN; 71, 73, 75, 77, 85, 86 SNOW; 80, 81, 82 SHOWERS; 95, 96, 99 THUNDERSTORM; any other OVERCAST. A client meeting a value it does not know shows a plain cloud.'
                      ),
                    daylight: zod
                      .boolean()
                      .describe(
                        "Whether the moment asked about (the departure, the checkpoint's passage) falls between sunrise and sunset at that place — not time, the round model hour. Picks the day or night icon"
                      ),
                    temperature: zod.number().describe('Air temperature at 2 m, °C'),
                    apparentTemperature: zod
                      .number()
                      .describe('Felt temperature (wind chill, humidity), °C'),
                    precipitationProbability: zod
                      .int()
                      .optional()
                      .describe(
                        'Probability of precipitation, % (0–100). Absent when the model gives none.'
                      ),
                    precipitation: zod
                      .number()
                      .describe('Precipitation over the hour (rain, showers, snow), mm'),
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
                      .describe('Wind of that hour'),
                  })
                  .optional()
                  .describe('The forecast of the departure hour, for OK and STALE'),
                sunrise: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe("Sunrise at the meeting point, on the departure's local date"),
                sunset: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe("Sunset at the meeting point, on the departure's local date"),
                fetchedAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('When the forecast of the meeting point was last fetched'),
              })
              .optional()
              .describe(
                "For a ride's leg: the weather at the ride's meeting point when this group leaves (startTime), sunrise and sunset included — RideWeatherDto.departure is the same at the ride's own time. Same states: conditions for OK and STALE only, UNAVAILABLE when the cache has no hour near the group's start, NOT_YET_AVAILABLE when the group leaves beyond the horizon. Absent on a trip's legs, whose departure TripStageWeatherDto.departure carries."
              ),
          })
          .describe(
            'The weather along one ridden route: a group of a ride, or a stage of a trip. Passages are estimated from startTime at averageSpeed.'
          )
      )
      .describe(
        'One per group, in group order; a single one without groupId for a ride without groups. Empty for OUT_OF_RANGE, NO_LOCATION and NOT_YET_AVAILABLE.'
      ),
    attribution: zod
      .object({
        name: zod.string().describe('Name to display, e.g. "Open-Meteo.com"'),
        url: zod.string().describe('Link of the credit'),
      })
      .describe("The credit the forecast's licence asks for"),
  })
  .describe(
    "A ride's weather, for its detail page: the meeting point at departure, then one leg per group. Read from the server's cache only — the forecast is refreshed in the background, never on request."
  )
