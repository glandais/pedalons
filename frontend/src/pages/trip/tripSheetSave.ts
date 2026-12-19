import type { TripDto, TripRequest } from '@/api/dto'
import { createTrip, updateTrip } from '@/api/endpoints/trips/trips'
import type { SaveContext } from '@/hooks/useDraftAutosave'

/**
 * The one request of a save of the trip sheet: a POST while the trip has no address, a PUT after. A
 * save nobody asked for (`ctx.silent`) shows no toast: the sheet's foot says what went wrong.
 */
export function saveSheetTrip(
  teamSlug: string,
  request: TripRequest,
  ctx: SaveContext
): Promise<TripDto> {
  const options = ctx.silent ? { skipErrorToast: true } : undefined
  return ctx.slug
    ? updateTrip(teamSlug, ctx.slug, request, options)
    : createTrip(teamSlug, request, options)
}
