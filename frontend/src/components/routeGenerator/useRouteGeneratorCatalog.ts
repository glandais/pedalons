import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type {
  CompassPoint,
  GeoPoint,
  Instant,
  RouteGeneratorCatalogEntryDto,
  RouteGeneratorType,
  TeamDetailDto,
} from '@/api/dto'
import {
  getGetRouteGeneratorCatalogQueryKey,
  getRouteGeneratorCatalog,
} from '@/api/endpoints/route-generator/route-generator'
import { distance } from '@/components/map/gradientColors'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'

/**
 * How far the start on screen may be from the team's usual start for the night's loops to stand for
 * it: the backend's `START_MOVED_M`, past which it considers the usual start moved and drops them.
 */
export const CATALOG_START_TOLERANCE_M = 200

export interface RouteGeneratorCatalog {
  /** The loops, at most one per bearing, from north clockwise. Never empty. */
  routes: RouteGeneratorCatalogEntryDto[]
  /** The distance band served, in km: the one nearest the distance asked. */
  band: number
  preparedAt?: Instant
  /** The loops of the previous type or distance, kept on screen while the new ones load. */
  stale?: true
}

interface CatalogOptions {
  type: RouteGeneratorType
  distanceKm: number
  /** The start on screen: the loops are shown only when it is the team's usual start. */
  start: GeoPoint | undefined
  enabled: boolean
  /** Keeps the previous loops, marked `stale`, while those of another type or distance load. */
  keepPrevious?: boolean
}

/**
 * The loops the generator prepared during the night from the team's usual start (ledger `API-207`,
 * lot 7; `WEB-312`). Null while there is nothing to show: disabled, loading, failed, empty (the
 * catalog ships off), or a start on screen that is not the usual one. A failure says nothing: the
 * rose is a bonus, the generator stays the page's purpose. Client-only: never prefetched.
 */
export function useRouteGeneratorCatalog(
  team: TeamDetailDto,
  { type, distanceKm, start, enabled, keepPrevious = false }: CatalogOptions
): RouteGeneratorCatalog | null {
  const params = { type, distanceKm }
  const query = useQuery({
    queryKey: getGetRouteGeneratorCatalogQueryKey(team.slug, params),
    queryFn: ({ signal }) =>
      getRouteGeneratorCatalog(team.slug, params, { skipErrorToast: true }, signal),
    enabled,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    staleTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { [CLIENT_ONLY_QUERY]: true },
  })
  const data = enabled ? query.data : undefined
  if (!data || !start || !data.start || data.routes.length === 0) return null
  const gap = distance(start.lng, start.lat, data.start.lng, data.start.lat)
  if (gap > CATALOG_START_TOLERANCE_M) return null
  return {
    routes: data.routes,
    band: data.distanceKm,
    preparedAt: data.preparedAt,
    ...(query.isPlaceholderData && { stale: true as const }),
  }
}

/**
 * The index of the loop shown: the one of the bearing in the query string, otherwise the first one
 * served (a bearing without a loop leaves the URL as it is and falls back on the first).
 */
export function shownIndex(
  routes: RouteGeneratorCatalogEntryDto[],
  bearing: CompassPoint | undefined
): number {
  const index = bearing ? routes.findIndex((entry) => entry.bearing === bearing) : -1
  return index < 0 ? 0 : index
}
