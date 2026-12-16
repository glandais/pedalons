import type { TripDto } from '@/api/dto'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import { mapTraces, type MapTraces } from '@/lib/mapTraces'

/**
 * A trip's map: one layer per stage that has a route — two stages on the same route are two layers
 * (each its day, its wind) —, the item id being the stage's. A trip without stages riding its own
 * route: one item, the trip's (no child). The trip's own route counts only without stages
 * (docs/LEDGER_*.md WEB-329): with stages, the stages are what is drawn.
 *
 * Pure and free of the map chunk: `tripDetailData.ts`, loaded at once, derives the bulk's slugs
 * from it.
 */
export function tripMapStages(trip: TripDto | undefined): MapTraces {
  if (!trip) return mapTraces([], new Map())
  const stages = trip.stages ?? []
  if (stages.length === 0) {
    const items: MapRouteItem[] = trip.routeSlug
      ? [{ id: trip.id, name: trip.name, routeSlug: trip.routeSlug }]
      : []
    return mapTraces(items, new Map())
  }
  const items: MapRouteItem[] = []
  const itemIdByStageId = new Map<string, string>()
  for (const stage of stages) {
    if (!stage.route?.slug) continue
    items.push({ id: stage.id, name: stage.name, routeSlug: stage.route.slug })
    itemIdByStageId.set(stage.id, stage.id)
  }
  return mapTraces(items, itemIdByStageId)
}
