/** The two layers a route's climbs are drawn with, for the map's interactive layers (WEB-339). */
export const CLIMB_LAYERS = ['route-climbs', 'route-climbs-selected'] as const

/** The layer the halos go under: the casing of the route's own line. */
export const ROUTE_CASING_LAYER = 'route-line-casing'

/** A map feature of a climb's halos (not a waypoint or the route's line). */
export const isClimbFeature = (feature: { layer?: { id?: string } }) =>
  (CLIMB_LAYERS as readonly string[]).includes(feature.layer?.id ?? '')
