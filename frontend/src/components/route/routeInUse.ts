import { ErrorCode } from '@/api/dto'
import type { RouteInUseDetails } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

/**
 * The details of a `ROUTE_IN_USE` refusal (permanent deletion of a route that a ride, a trip or a
 * stage still uses), or undefined for any other failure. The counts and the list are always there:
 * the list is empty for a caller who may not read the trash of the team.
 */
export function routeInUseOf(error: unknown): RouteInUseDetails | undefined {
  if (!(error instanceof ApiClientError)) return undefined
  if (error.error.code !== ErrorCode.ROUTE_IN_USE) return undefined
  const details = error.error.errorDetails as Partial<RouteInUseDetails> | undefined
  return {
    type: 'ROUTE_IN_USE',
    rides: details?.rides ?? 0,
    trips: details?.trips ?? 0,
    stages: details?.stages ?? 0,
    usages: details?.usages ?? [],
    truncated: details?.truncated ?? false,
  }
}
