import type { RouteUsageDto } from './routeUsageDto.ts'

/**
 * Rides and trips that use a route
 */
export interface RouteUsagesResponse {
  /** Usages of the route, most recent first */
  usages: RouteUsageDto[]
  /** How many other rides and trips (each counted once, deleted ones excluded) use the route without being listed in usages because the caller cannot see them. Only a number, never a name, a date or a type. Present only for a caller who may delete the route, so that it can warn before deleting; absent for anybody else, so that the existence of a draft or a private ride never leaks (docs/LEDGER_*.md API-250). */
  hiddenCount?: number
}
