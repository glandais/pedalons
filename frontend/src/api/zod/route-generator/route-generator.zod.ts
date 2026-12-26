import * as zod from 'zod'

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

export const GenerateRoutesResponse = zod
  .object({
    candidates: zod
      .array(
        zod
          .object({
            polyline: zod
              .string()
              .describe(
                "Geometry as a polyline of precision 6 (latitude then longitude), the encoding of the planner's GPX import"
              ),
            fingerprint: zod
              .string()
              .describe(
                'Identifies this proposal: give it to saveGeneratedRoute with the request that produced it. The fingerprint of an entry of the nightly catalog is not saved by this operation: no request reproduces it'
              ),
            distanceM: zod.number().describe('Distance in metres'),
            ascentM: zod
              .number()
              .optional()
              .describe(
                'Elevation gain in metres. Absent when the profile was not ready in time: the editor computes it'
              ),
            descentM: zod
              .number()
              .optional()
              .describe('Elevation loss in metres. Absent like the gain'),
            bearingDeviationDeg: zod
              .number()
              .optional()
              .describe(
                "Angle in degrees between the wished bearing and the route's. Absent when the bearing did not apply"
              ),
            teamShare: zod
              .number()
              .describe(
                "Share of the distance on the team's roads, short gaps between them included, 0 to 1"
              ),
            unpavedShare: zod
              .number()
              .describe(
                'Share of the distance off pavement, 0 to 1, as the route page of a saved route measures it (surface tag, then track type, then road class)'
              ),
            unpavedTarget: zod
              .number()
              .optional()
              .describe(
                'The share of unpaved asked for, 0 to 1. Absent when no target was sent: a road ride, a request without it, or an engine that does not steer'
              ),
            unpavedTargetReached: zod
              .boolean()
              .optional()
              .describe(
                "Whether unpavedShare is within the engine's tolerance of unpavedTarget. Absent like unpavedTarget. False: the area has no better route, compare the two to tell more from less"
              ),
            sharedM: zod
              .number()
              .describe('Metres ridden twice (the way to and from the loop), counted once'),
            crossings: zod
              .int()
              .describe('Junctions crossed more than once outside the shared part'),
            bounds: zod
              .object({
                minLon: zod.number().describe('Western edge'),
                minLat: zod.number().describe('Southern edge'),
                maxLon: zod.number().describe('Eastern edge'),
                maxLat: zod.number().describe('Northern edge'),
              })
              .describe('Map frame of the route'),
          })
          .describe('A route proposed by the generator')
      )
      .describe('One to three routes, best first, different from each other'),
    networkPreparedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        "When the team's roads were last prepared for the generator (the night before at best). Absent when the request did not use them (discovery)"
      ),
    partialCoverage: zod
      .boolean()
      .describe(
        'True when part of the area around the start leaves the region the generator covers: proposals are rarer there'
      ),
  })
  .describe('Routes proposed by the route generator')

/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export const GetRouteGeneratorCatalogParams = zod.object({
  teamSlug: zod.string(),
})

export const GetRouteGeneratorCatalogQueryParams = zod.object({
  distanceKm: zod
    .number()
    .optional()
    .describe('Wished distance in kilometres, 10 to 200, 50 by default'),
  type: zod.enum(['ROAD', 'GRAVEL', 'MTB']).optional().describe('Ride type, ROAD by default'),
})

export const getRouteGeneratorCatalogResponseStartLngMin = -180
export const getRouteGeneratorCatalogResponseStartLngMax = 180

export const getRouteGeneratorCatalogResponseStartLatMin = -90
export const getRouteGeneratorCatalogResponseStartLatMax = 90

export const GetRouteGeneratorCatalogResponse = zod
  .object({
    type: zod.enum(['ROAD', 'GRAVEL', 'MTB']).describe('The ride type served'),
    distanceKm: zod
      .int()
      .describe('The distance band served, in kilometres: the one nearest the distance asked'),
    start: zod
      .object({
        lng: zod
          .number()
          .min(getRouteGeneratorCatalogResponseStartLngMin)
          .max(getRouteGeneratorCatalogResponseStartLngMax),
        lat: zod
          .number()
          .min(getRouteGeneratorCatalogResponseStartLatMin)
          .max(getRouteGeneratorCatalogResponseStartLatMax),
      })
      .optional()
      .describe(
        "The team's usual start: its default start place, otherwise its location. Absent when it has neither"
      ),
    preparedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the oldest of the routes was prepared. Absent when nothing is prepared'),
    routes: zod
      .array(
        zod
          .object({
            bearing: zod
              .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
              .describe('The bearing the loop was asked towards'),
            route: zod
              .object({
                polyline: zod
                  .string()
                  .describe(
                    "Geometry as a polyline of precision 6 (latitude then longitude), the encoding of the planner's GPX import"
                  ),
                fingerprint: zod
                  .string()
                  .describe(
                    'Identifies this proposal: give it to saveGeneratedRoute with the request that produced it. The fingerprint of an entry of the nightly catalog is not saved by this operation: no request reproduces it'
                  ),
                distanceM: zod.number().describe('Distance in metres'),
                ascentM: zod
                  .number()
                  .optional()
                  .describe(
                    'Elevation gain in metres. Absent when the profile was not ready in time: the editor computes it'
                  ),
                descentM: zod
                  .number()
                  .optional()
                  .describe('Elevation loss in metres. Absent like the gain'),
                bearingDeviationDeg: zod
                  .number()
                  .optional()
                  .describe(
                    "Angle in degrees between the wished bearing and the route's. Absent when the bearing did not apply"
                  ),
                teamShare: zod
                  .number()
                  .describe(
                    "Share of the distance on the team's roads, short gaps between them included, 0 to 1"
                  ),
                unpavedShare: zod
                  .number()
                  .describe(
                    'Share of the distance off pavement, 0 to 1, as the route page of a saved route measures it (surface tag, then track type, then road class)'
                  ),
                unpavedTarget: zod
                  .number()
                  .optional()
                  .describe(
                    'The share of unpaved asked for, 0 to 1. Absent when no target was sent: a road ride, a request without it, or an engine that does not steer'
                  ),
                unpavedTargetReached: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Whether unpavedShare is within the engine's tolerance of unpavedTarget. Absent like unpavedTarget. False: the area has no better route, compare the two to tell more from less"
                  ),
                sharedM: zod
                  .number()
                  .describe('Metres ridden twice (the way to and from the loop), counted once'),
                crossings: zod
                  .int()
                  .describe('Junctions crossed more than once outside the shared part'),
                bounds: zod
                  .object({
                    minLon: zod.number().describe('Western edge'),
                    minLat: zod.number().describe('Southern edge'),
                    maxLon: zod.number().describe('Eastern edge'),
                    maxLat: zod.number().describe('Northern edge'),
                  })
                  .describe('Map frame of the route'),
              })
              .describe('The loop'),
          })
          .describe("One loop of the route generator's catalog: the one prepared for a bearing")
      )
      .describe(
        'The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team)'
      ),
  })
  .describe(
    "The loops the route generator prepared during the night from the team's usual start: at most one per bearing, for one ride type and one distance band"
  )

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

export const saveGeneratedRouteResponseMediaMarkdownMax = 100000

export const SaveGeneratedRouteResponse = zod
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
        markdown: zod.string().max(saveGeneratedRouteResponseMediaMarkdownMax).describe('Markdown'),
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

export const RetouchRouteResponse = zod
  .object({
    operation: zod.enum(['RESIZE', 'MOVE_END']).describe('The operation answered'),
    originalDistanceM: zod
      .number()
      .describe("Length of the original route's raw track in metres, the engine's own"),
    originalAscentM: zod
      .number()
      .optional()
      .describe(
        "Elevation gain of the original track, computed in the same batch as the proposals' so that before and after compare like with like"
      ),
    originalDescentM: zod.number().optional().describe('Elevation loss of the original track'),
    targetDistanceM: zod
      .number()
      .optional()
      .describe('RESIZE: the total distance asked, in metres'),
    candidates: zod
      .array(
        zod
          .object({
            polyline: zod
              .string()
              .describe(
                "The WHOLE retouched route as a polyline of precision 6 (latitude then longitude), the encoding of the planner's GPX import"
              ),
            fingerprint: zod
              .string()
              .describe(
                'Identifies this proposal: give it to saveRetouchedRoute with the request that produced it'
              ),
            distanceM: zod.number().describe('Distance in metres'),
            ascentM: zod
              .number()
              .optional()
              .describe(
                "Elevation gain in metres, measured as the original's (originalAscentM). Absent when the profile was not ready in time"
              ),
            descentM: zod
              .number()
              .optional()
              .describe('Elevation loss in metres. Absent like the gain'),
            kind: zod
              .enum(['SHORTEN', 'LENGTHEN', 'MOVE_END', 'TRUNCATE'])
              .describe('What changed'),
            variant: zod
              .enum(['BEST', 'KEEP_ALL', 'NEAREST'])
              .optional()
              .describe('Which choice a MOVE_END route makes. Absent for the others'),
            keptShare: zod
              .number()
              .describe('Share of the original route kept as it was drawn, 0 to 1'),
            unmatchedM: zod
              .number()
              .describe(
                'Metres of the kept parts that the engine could not match to its map: there, the route may ride a road twice and nothing was checked'
              ),
            endSnapM: zod
              .number()
              .optional()
              .describe(
                'MOVE_END and TRUNCATE: distance in metres from the asked finish to the last point of the route'
              ),
            changed: zod
              .object({
                fromM: zod
                  .number()
                  .describe(
                    'Where on the ORIGINAL route, in metres from its start, the replaced stretch begins'
                  ),
                toM: zod
                  .number()
                  .describe(
                    'Where on the original route the replaced stretch ends; its length for MOVE_END and TRUNCATE (the rest is dropped)'
                  ),
                newM: zod.number().describe('Length of the new stretch in metres, 0 for TRUNCATE'),
                startIndex: zod
                  .int()
                  .describe(
                    'Index in the polyline of the first point of the new stretch (up to it the polyline is the original route)'
                  ),
                endIndex: zod
                  .int()
                  .describe('Index in the polyline of the last point of the new stretch'),
                teamShare: zod
                  .number()
                  .describe(
                    "Share of the new stretch on the team's roads, 0 to 1 (measured on that stretch alone)"
                  ),
                unpavedShare: zod
                  .number()
                  .describe('Share of the new stretch off pavement, 0 to 1 (as the route page)'),
                crossings: zod.int().describe('Junctions the new stretch crosses more than once'),
              })
              .describe('The stretch that changed'),
            bounds: zod
              .object({
                minLon: zod.number().describe('Western edge'),
                minLat: zod.number().describe('Southern edge'),
                maxLon: zod.number().describe('Eastern edge'),
                maxLat: zod.number().describe('Northern edge'),
              })
              .describe('Map frame of the whole route'),
          })
          .describe("A route retouched by the generator's engine")
      )
      .describe('One to three proposals, best first'),
    networkPreparedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        "When the team's roads were last prepared for the generator. Absent when the request did not use them (discovery)"
      ),
  })
  .describe('Proposals to retouch a saved route')

/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export const GetRouteRetouchOfferParams = zod.object({
  routeSlug: zod.string(),
  teamSlug: zod.string(),
})

export const GetRouteRetouchOfferResponse = zod
  .object({
    available: zod.boolean().describe('The retouch can be asked for now'),
    unavailableReason: zod
      .enum(['NOT_ALLOWED', 'ENGINE_UNAVAILABLE', 'NOT_READY', 'UNSUPPORTED'])
      .optional()
      .describe(
        'Why not. NOT_ALLOWED and ENGINE_UNAVAILABLE: show nothing. NOT_READY: the route is still being analysed (show the action disabled). UNSUPPORTED: show nothing. Absent when available'
      ),
    operations: zod
      .array(zod.enum(['RESIZE', 'MOVE_END']))
      .describe('The operations offered; empty when not available'),
    originalDistanceM: zod
      .number()
      .optional()
      .describe("Length of the route's raw track in metres. Absent when not available"),
    minDistanceKm: zod
      .number()
      .optional()
      .describe('Smallest total distance of a RESIZE, in kilometres, rounded inwards to the tenth'),
    maxDistanceKm: zod
      .number()
      .optional()
      .describe('Largest total distance of a RESIZE, in kilometres, rounded inwards to the tenth'),
    minChangeKm: zod
      .number()
      .optional()
      .describe("Smallest change of a RESIZE, in kilometres, above or below the route's length"),
    maxChangeShare: zod
      .number()
      .optional()
      .describe("Largest change of a RESIZE as a share of the route's length, 0 to 1"),
    endSnapM: zod
      .number()
      .optional()
      .describe('How far from a way of the ride type the new finish may be, in metres'),
    proposalsMax: zod.int().optional().describe('Proposals returned at most'),
    rideType: zod
      .enum(['ROAD', 'GRAVEL', 'MTB'])
      .optional()
      .describe("The ride type the engine is asked for, from the route's surface type"),
  })
  .describe(
    "Whether a route can be retouched by the caller now, and within which bounds. Nothing is computed to answer: the engine's capabilities and the heads of the route's stored documents"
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

export const saveRetouchedRouteResponseMediaMarkdownMax = 100000

export const SaveRetouchedRouteResponse = zod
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
        markdown: zod.string().max(saveRetouchedRouteResponseMediaMarkdownMax).describe('Markdown'),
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
