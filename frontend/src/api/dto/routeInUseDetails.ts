import type { RouteInUseDetailsType } from './routeInUseDetailsType.ts'
import type { RouteInUseUsageDto } from './routeInUseUsageDto.ts'

export interface RouteInUseDetails {
  type: RouteInUseDetailsType
  /** Distinct rides with at least one group on the route, deleted or not */
  rides: number
  /** Trips whose own route is this one, deleted or not */
  trips: number
  /** Trip stages on the route, deleted or not */
  stages: number
  /** Where the route is used, most recent first, at most 50. Empty when the caller may not read the trash of the team: only the counts are then given. */
  usages: RouteInUseUsageDto[]
  /** More usages exist than the list holds */
  truncated: boolean
}
