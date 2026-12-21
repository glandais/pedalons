import * as zod from 'zod'

/**
 * Calculate a route between two points using the Stadia Maps routing API, or, with engine PEDALONS on a bicycle profile, the engine of osm-route-details, which falls back silently on Stadia Maps when it cannot answer. Each call is billed against a monthly quota, so the checks come first: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled. Otherwise ROUTE_PLANNER_DISABLED. Once the planner quota the save would draw on is spent — the team's with teamSlug, the caller's own without — the calculation is refused with PLANNER_QUOTA_REACHED (403); past the caller's calculations of the UTC day, whatever the plan, with ROUTING_DAILY_LIMIT_REACHED (429, Retry-After). Routing failures have their own codes: ROUTING_SEGMENT_TOO_LONG and ROUTING_NO_ROUTE (400), ROUTING_QUOTA_EXCEEDED and ROUTING_UNAVAILABLE (503).
 * @summary Calculate route
 */
export const routeBodyFromLngMin = -180
export const routeBodyFromLngMax = 180

export const routeBodyFromLatMin = -90
export const routeBodyFromLatMax = 90

export const routeBodyToLngMin = -180
export const routeBodyToLngMax = 180

export const routeBodyToLatMin = -90
export const routeBodyToLatMax = 90

export const routeBodyTeamSlugMax = 250

export const routeBodyUseHillsMin = 0
export const routeBodyUseHillsMax = 1

export const routeBodyUseRoadsMin = 0
export const routeBodyUseRoadsMax = 1

export const RouteBody = zod.object({
  from: zod.object({
    lng: zod.number().min(routeBodyFromLngMin).max(routeBodyFromLngMax),
    lat: zod.number().min(routeBodyFromLatMin).max(routeBodyFromLatMax),
  }),
  to: zod.object({
    lng: zod.number().min(routeBodyToLngMin).max(routeBodyToLngMax),
    lat: zod.number().min(routeBodyToLatMin).max(routeBodyToLatMax),
  }),
  profile: zod.enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE']),
  teamSlug: zod
    .string()
    .max(routeBodyTeamSlugMax)
    .optional()
    .describe(
      "Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled."
    ),
  useHills: zod
    .number()
    .min(routeBodyUseHillsMin)
    .max(routeBodyUseHillsMax)
    .optional()
    .describe(
      "Propensity to climb, 0 (avoid hills) to 1 (no fear). Absent: the profile's value. Bicycle profiles only; ignored otherwise."
    ),
  useRoads: zod
    .number()
    .min(routeBodyUseRoadsMin)
    .max(routeBodyUseRoadsMax)
    .optional()
    .describe(
      "Propensity to ride with traffic, 0 (cycleways and paths) to 1 (roads). Absent: the profile's value (1 for FASTBIKE). Bicycle profiles only; ignored otherwise."
    ),
  avoidMainRoads: zod
    .boolean()
    .optional()
    .describe(
      'With the PEDALONS engine, main roads (secondary, and more so primary and trunk) cost more without being forbidden. Absent or false: no effect. Ignored by STADIA and by the non-bicycle profiles, and without effect when the engine does not accept it or when the leg falls back on STADIA.'
    ),
  engine: zod
    .enum(['STADIA', 'PEDALONS'])
    .optional()
    .describe(
      'Engine that calculates the leg. Absent: STADIA. PEDALONS applies to the profiles BIKE, FASTBIKE, GRAVEL and MTB when GET /api/router/engines offers it; otherwise, and whenever that engine cannot answer, the leg is calculated by STADIA, with useHills and useRoads, and the response does not say so.'
    ),
})

export const routeResponseUnpavedItemFromMin = 0

export const routeResponseUnpavedItemToMin = 1

export const RouteResponse = zod.object({
  route: zod.object({
    type: zod.enum(['LineString']),
    coordinates: zod
      .array(zod.array(zod.number()))
      .describe(
        "Array of [lon, lat] coordinates, followed by the elevation in metres when the line carries one ([lon, lat, ele]). A route track's geometry (TrackDto.line) adds a 4th component, [lon, lat, ele, dist]: the distance in metres from the start of THAT track, monotonic, restarting at 0 on each track of the route; it is not the distance along the whole route."
      ),
  }),
  dist: zod.number().optional(),
  ascend: zod.number().optional(),
  unpaved: zod
    .array(
      zod
        .object({
          from: zod.int().min(routeResponseUnpavedItemFromMin),
          to: zod.int().min(routeResponseUnpavedItemToMin),
        })
        .describe(
          'Half-open run of unpaved edges [from, to) of a line; edge i joins points i and i + 1'
        )
    )
    .optional()
    .describe(
      "Runs of unpaved edges of route (compacted surface or worse, from the router's own maneuvers), half-open, ascending and disjoint; edge i joins route points i and i + 1. Absent when the router gave no surface; empty when all paved"
    ),
  shape: zod
    .string()
    .optional()
    .describe(
      "Polyline (precision 6, latitude then longitude) of the router's raw geometry, 2D: the leg shapes concatenated as decoded, neither resampled nor simplified; its first and last points are the ends of route. Opaque to the client, which carries it into PlannerPiece.shape. Absent when there is no route"
    ),
})

/**
 * Processes each straight line with the FAST elevations, as a routed leg, and returns its densified track with the ascent accumulated up to each point. Nothing is stored and the routing provider is not called. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled.
 * @summary Read the relief of straight lines
 */
export const lineElevationBodyTeamSlugMax = 250

export const lineElevationBodyLinesItemFromLngMin = -180
export const lineElevationBodyLinesItemFromLngMax = 180

export const lineElevationBodyLinesItemFromLatMin = -90
export const lineElevationBodyLinesItemFromLatMax = 90

export const lineElevationBodyLinesItemToLngMin = -180
export const lineElevationBodyLinesItemToLngMax = 180

export const lineElevationBodyLinesItemToLatMin = -90
export const lineElevationBodyLinesItemToLatMax = 90

export const lineElevationBodyLinesMin = 1
export const lineElevationBodyLinesMax = 50

export const LineElevationBody = zod.object({
  teamSlug: zod
    .string()
    .max(lineElevationBodyTeamSlugMax)
    .optional()
    .describe(
      "Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled."
    ),
  lines: zod
    .array(
      zod.object({
        from: zod.object({
          lng: zod
            .number()
            .min(lineElevationBodyLinesItemFromLngMin)
            .max(lineElevationBodyLinesItemFromLngMax),
          lat: zod
            .number()
            .min(lineElevationBodyLinesItemFromLatMin)
            .max(lineElevationBodyLinesItemFromLatMax),
        }),
        to: zod.object({
          lng: zod
            .number()
            .min(lineElevationBodyLinesItemToLngMin)
            .max(lineElevationBodyLinesItemToLngMax),
          lat: zod
            .number()
            .min(lineElevationBodyLinesItemToLatMin)
            .max(lineElevationBodyLinesItemToLatMax),
        }),
      })
    )
    .min(lineElevationBodyLinesMin)
    .max(lineElevationBodyLinesMax)
    .describe(
      'Straight lines to read the relief of, 1 to 50, at most 100 km each and 200 km together'
    ),
})

export const LineElevationResponse = zod
  .object({
    lines: zod
      .array(
        zod
          .object({
            line: zod
              .string()
              .describe(
                'Polyline (precision 6, latitude then longitude) of the processed track, as PlannerSource.line'
              ),
            ele: zod
              .string()
              .optional()
              .describe(
                'One-dimension polyline (tenths of a metre), one value per point of line; absent when an elevation is not finite'
              ),
            climb: zod
              .string()
              .optional()
              .describe(
                'One-dimension polyline (tenths of a metre): the ascent accumulated up to each point of line (dead-band, non-decreasing, first 0, last = ascend); absent when ele is'
              ),
            dist: zod.number().describe('Length in metres'),
            ascend: zod.number().describe('Reported ascent in metres'),
            shape: zod
              .string()
              .optional()
              .describe(
                "Polyline (precision 6, latitude then longitude) of the raw track of the file, 2D, as sanitized, neither resampled nor simplified. Opaque to the client, which carries it into PlannerSource.shape. Only in the GPX import answer: always absent from the line-elevation answer, and absent from the import answer when the file's raw tracks together exceed the planner's point budget"
              ),
          })
          .describe('A track of an imported GPX file')
      )
      .describe('One track per requested line, in the same order, from its start to its end'),
    elevationFallback: zod
      .boolean()
      .describe('True when part of the elevations could not be read from the elevation source'),
  })
  .describe('The relief of straight lines, processed with the FAST elevations')

/**
 * The engines the planner can ask for a leg and the profiles each calculates. STADIA is always there with every profile; PEDALONS (BIKE, FASTBIKE, GRAVEL and MTB) only when the service behind it is configured and announces itself ready, read on its cached capabilities. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled. Calls no engine and counts for nothing in the daily calculations.
 * @summary List the routing engines on offer
 */
export const routerEnginesQueryTeamSlugMax = 250

export const RouterEnginesQueryParams = zod.object({
  teamSlug: zod.string().max(routerEnginesQueryTeamSlugMax).optional(),
})

export const RouterEnginesResponse = zod.object({
  engines: zod
    .array(
      zod.object({
        engine: zod.enum(['STADIA', 'PEDALONS']),
        profiles: zod.array(
          zod.enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE'])
        ),
        options: zod
          .array(zod.enum(['USE_ROADS', 'AVOID_MAIN_ROADS', 'MATCH']))
          .describe(
            'What the engine really accepts beyond the profiles, from its capabilities: the screen shows a control only when its option is listed. Empty for STADIA.'
          ),
      })
    )
    .describe(
      'The engines the planner can ask for a leg. STADIA is always there, with every profile; PEDALONS only when the service behind it is configured and says it is ready'
    ),
})

/**
 * Processes a GPX file with the FAST elevations and returns its tracks as polylines, with the ascent accumulated up to each point. Nothing is stored and the routing provider is not called. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled.
 * @summary Load a GPX file into the route editor
 */
export const importGpxBodyTeamSlugMax = 250

export const ImportGpxBody = zod.object({
  gpxFile: zod.instanceof(Blob).optional(),
  teamSlug: zod.string().max(importGpxBodyTeamSlugMax).optional(),
})

export const ImportGpxResponse = zod
  .object({
    name: zod
      .string()
      .describe('Name of the file: its metadata, else its first track, else its file name'),
    tracks: zod
      .array(
        zod
          .object({
            line: zod
              .string()
              .describe(
                'Polyline (precision 6, latitude then longitude) of the processed track, as PlannerSource.line'
              ),
            ele: zod
              .string()
              .optional()
              .describe(
                'One-dimension polyline (tenths of a metre), one value per point of line; absent when an elevation is not finite'
              ),
            climb: zod
              .string()
              .optional()
              .describe(
                'One-dimension polyline (tenths of a metre): the ascent accumulated up to each point of line (dead-band, non-decreasing, first 0, last = ascend); absent when ele is'
              ),
            dist: zod.number().describe('Length in metres'),
            ascend: zod.number().describe('Reported ascent in metres'),
            shape: zod
              .string()
              .optional()
              .describe(
                "Polyline (precision 6, latitude then longitude) of the raw track of the file, 2D, as sanitized, neither resampled nor simplified. Opaque to the client, which carries it into PlannerSource.shape. Only in the GPX import answer: always absent from the line-elevation answer, and absent from the import answer when the file's raw tracks together exceed the planner's point budget"
              ),
          })
          .describe('A track of an imported GPX file')
      )
      .describe('Tracks in the order of the file, 1 to 8'),
    waypointCount: zod
      .int()
      .describe('Number of waypoints of the file (the first 500 are in waypoints)'),
    elevationFallback: zod
      .boolean()
      .describe(
        "True when the elevations of a track could not all be read from the elevation source and part of them are the file's own"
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
      .optional()
      .describe(
        'The waypoints of the file, typed from their symbol, at most 500, in file order: imported, with no identifier and no distance (the server places them when the route is saved)'
      ),
  })
  .describe('A GPX file processed for the route editor')

/**
 * Fits each line, already in the direction it will be ridden (reversing a route, a round trip), on the road graph of the engine of osm-route-details so that it can be ridden that way, and flags what the engine could not make legal. 1 to 8 lines: straight lines drawn on purpose stay as they are, the client only sends the pieces between them. Bicycle profiles only (BIKE, FASTBIKE, GRAVEL, MTB). Never falls back on Stadia Maps: the engine not offered (GET /api/router/engines lists the option MATCH), too old, overloaded or too slow is ROUTING_UNAVAILABLE (503); a line the engine cannot fit is ROUTING_NO_ROUTE (400). All or nothing. Same checks as the route calculation, once per request whatever the number of lines: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled (ROUTE_PLANNER_DISABLED); once the planner quota is spent, PLANNER_QUOTA_REACHED (403); the request takes ONE point of the caller's daily calculations (ROUTING_DAILY_LIMIT_REACHED, 429). Nothing is stored. A route saved from fitted lines keeps counting in the planner quota: the client marks the source generated (PlannerSource.generated).
 * @summary Fit lines on the road graph
 */
export const routerMatchBodyTeamSlugMax = 250

export const routerMatchBodyLinesItemMin = 1
export const routerMatchBodyLinesItemMax = 60000

export const routerMatchBodyLinesMin = 1
export const routerMatchBodyLinesMax = 8

export const RouterMatchBody = zod.object({
  profile: zod
    .enum(['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE'])
    .describe(
      'Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road), GRAVEL, MTB. Any other profile is refused (VALIDATION).'
    ),
  teamSlug: zod
    .string()
    .max(routerMatchBodyTeamSlugMax)
    .optional()
    .describe(
      "Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled."
    ),
  lines: zod
    .array(zod.string().min(routerMatchBodyLinesItemMin).max(routerMatchBodyLinesItemMax))
    .min(routerMatchBodyLinesMin)
    .max(routerMatchBodyLinesMax)
    .describe(
      "The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION."
    ),
})

export const RouterMatchResponse = zod
  .object({
    tracks: zod
      .array(
        zod
          .object({
            track: zod
              .object({
                line: zod
                  .string()
                  .describe(
                    'Polyline (precision 6, latitude then longitude) of the processed track, as PlannerSource.line'
                  ),
                ele: zod
                  .string()
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre), one value per point of line; absent when an elevation is not finite'
                  ),
                climb: zod
                  .string()
                  .optional()
                  .describe(
                    'One-dimension polyline (tenths of a metre): the ascent accumulated up to each point of line (dead-band, non-decreasing, first 0, last = ascend); absent when ele is'
                  ),
                dist: zod.number().describe('Length in metres'),
                ascend: zod.number().describe('Reported ascent in metres'),
                shape: zod
                  .string()
                  .optional()
                  .describe(
                    "Polyline (precision 6, latitude then longitude) of the raw track of the file, 2D, as sanitized, neither resampled nor simplified. Opaque to the client, which carries it into PlannerSource.shape. Only in the GPX import answer: always absent from the line-elevation answer, and absent from the import answer when the file's raw tracks together exceed the planner's point budget"
                  ),
              })
              .describe(
                "The fitted line processed with the FAST elevations, as an imported track: shape is the engine's raw geometry, so the editor loads it exactly like a GPX"
              ),
            flags: zod
              .array(
                zod
                  .object({
                    kind: zod.enum(['ON_FOOT', 'WRONG_WAY', 'OFF_NETWORK', 'DETOUR']),
                    line: zod
                      .string()
                      .describe(
                        "Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from the engine's polyline"
                      ),
                    lengthM: zod
                      .number()
                      .describe('Length of the stretch in the fitted line, in metres'),
                    addedM: zod
                      .number()
                      .optional()
                      .describe(
                        'Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided. Absent otherwise'
                      ),
                  })
                  .describe(
                    "A stretch of a fitted line the engine points at. It carries its own geometry (line) because the track beside it is resampled and simplified afterwards: indices into the engine's polyline would no longer match its points."
                  )
              )
              .describe('The stretches the engine flags, in the order of the line'),
          })
          .describe('One fitted line')
      )
      .describe('One entry per requested line, in the same order'),
    elevationFallback: zod
      .boolean()
      .describe(
        'True when the elevations of a track could not all be read from the elevation source'
      ),
  })
  .describe('Lines fitted on the road graph')
