import type { RideDto, RideRequest } from '@/api/dto'
import { createRide, updateRide } from '@/api/endpoints/rides/rides'
import type { SaveContext } from '@/components/ride/sheet/useRideAutosave'

/**
 * The one request of a save of the ride sheet: a POST while the ride has no address, a PUT after.
 * A save nobody asked for (`ctx.silent`) shows no toast — the sheet's foot says what went wrong, and
 * a toast every two seconds would only repeat it.
 */
export function saveSheetRide(
  teamSlug: string,
  request: RideRequest,
  ctx: SaveContext
): Promise<RideDto> {
  const options = ctx.silent ? { skipErrorToast: true } : undefined
  return ctx.slug
    ? updateRide(teamSlug, ctx.slug, request, options)
    : createRide(teamSlug, request, options)
}
