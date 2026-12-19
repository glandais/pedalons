import type { GeoPoint, PlaceDetailDto, RouteDetailDto, StageRequest, TripRequest } from '@/api/dto'
import { geoPointOf, metersBetween, ROUTE_GAP_THRESHOLD_M } from '@/lib/rideRouteGap'

/**
 * What ties a trip's stages together on the map (docs/LEDGER_*.md WEB-360, plan §4.3), read off the
 * places and the routes' own ends: nothing here asks the engine, and nothing is an error — a train
 * between two stages is an ordinary trip.
 */

type PlaceOf = (placeId: string | undefined) => PlaceDetailDto | undefined
type RouteOf = (slug: string | undefined) => RouteDetailDto | undefined

/**
 * Where a stage starts: its start place, else its route's start. A place that is not loaded, or has
 * no position, says nothing rather than letting the route speak for it.
 */
export function stageStart(
  stage: StageRequest,
  placeOf: PlaceOf,
  routeOf: RouteOf
): GeoPoint | undefined {
  return stage.startPlaceId
    ? geoPointOf(placeOf(stage.startPlaceId)?.geometry)
    : geoPointOf(routeOf(stage.routeSlug)?.start)
}

/** Where a stage ends: its finish place, else its route's end. */
export function stageEnd(
  stage: StageRequest,
  placeOf: PlaceOf,
  routeOf: RouteOf
): GeoPoint | undefined {
  return stage.endPlaceId
    ? geoPointOf(placeOf(stage.endPlaceId)?.geometry)
    : geoPointOf(routeOf(stage.routeSlug)?.end)
}

/** Meters from the previous stage's end to each stage's start, over the threshold only. */
export function stageTransfers(
  stages: readonly StageRequest[],
  placeOf: PlaceOf,
  routeOf: RouteOf
): (number | undefined)[] {
  return stages.map((stage, index) => {
    const previous = stages[index - 1]
    const from = previous && stageEnd(previous, placeOf, routeOf)
    const to = stageStart(stage, placeOf, routeOf)
    if (!from || !to) return undefined
    const meters = metersBetween(from, to)
    return meters > ROUTE_GAP_THRESHOLD_M ? meters : undefined
  })
}

/**
 * Meters between a stage's places and its route's ends, over the threshold only. A stage without a
 * finish place is not a loop: its route's end is then its finish, and there is nothing to compare.
 */
export function stageRouteGap(
  stage: StageRequest,
  placeOf: PlaceOf,
  routeOf: RouteOf
): { start?: number; end?: number } {
  const route = routeOf(stage.routeSlug)
  const away = (placeId: string | undefined, point: GeoPoint | undefined) => {
    const place = geoPointOf(placeOf(placeId)?.geometry)
    if (!place || !point) return undefined
    const meters = metersBetween(place, point)
    return meters > ROUTE_GAP_THRESHOLD_M ? meters : undefined
  }
  return {
    start: away(stage.startPlaceId, geoPointOf(route?.start)),
    end: away(stage.endPlaceId, geoPointOf(route?.end)),
  }
}

/**
 * What decides whether the form holds unsaved work. The rich-text editor hands its text back when
 * it opens, at most with other blank lines around it: opening a stage is not a change.
 */
export function tripSignature(values: TripRequest): string {
  const media = (value: TripRequest['media']) => ({ ...value, markdown: value.markdown.trim() })
  return JSON.stringify({
    ...values,
    media: media(values.media),
    // The ids a save hands back are no change of their own (`carryIds`)
    stages: values.stages.map((stage) => ({ ...stage, id: undefined, media: media(stage.media) })),
  })
}

/** The ids the focus comes back to, by the stage's key: a position is stale once stages move. */
export const stageElementId = (
  key: string,
  part: 'block' | 'panel' | 'edit' | 'name' | 'up' | 'down' | 'route'
) => `trip-stage-${key}-${part}`
