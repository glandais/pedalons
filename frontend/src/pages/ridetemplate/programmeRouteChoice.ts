import { Status, type RideDto, type RideRequest } from '@/api/dto'
import { rideToRequest } from '@/pages/ride/rideFormData'

/**
 * A route chosen from the programme's table (docs/LEDGER_*.md WEB-254, plan
 * docs/plans/2026-12-15-programme-de-sorties.md §7): when it may be, and the save it makes. Pure.
 */

/**
 * Why the group cannot take a route from the table: the ride is no longer a draft (a route arriving
 * on a published ride notifies its riders, which the programme never does), it may not be edited, or
 * the group is gone or has had a route meanwhile. Each of them is the ride's sheet's business.
 */
export type ProgrammeChoiceRefusal = 'notDraft' | 'notEditable' | 'groupGone' | 'hasRoute'

export function programmeChoiceRefusal(
  ride: Pick<RideDto, 'status' | 'permissions' | 'groups'>,
  groupId: string
): ProgrammeChoiceRefusal | undefined {
  if (ride.status !== Status.DRAFT) return 'notDraft'
  if (!ride.permissions.canEdit) return 'notEditable'
  const group = ride.groups.find((g) => g.id === groupId)
  if (!group) return 'groupGone'
  return group.routeSlug ? 'hasRoute' : undefined
}

/**
 * The save that gives `routeSlug` to one group, found by its id, and leaves the rest of the ride as
 * it was read: the PUT applies every field, absent ones included, hence `rideToRequest`. `tagIds` is
 * left out (« unchanged », as in `rideStatusRequest`), and `expectedVersion` makes a stale save fail
 * instead of overwriting. Undefined when the group cannot take a route: there is nothing to send.
 */
export function programmeRouteRequest(
  ride: RideDto,
  groupId: string,
  routeSlug: string
): RideRequest | undefined {
  if (programmeChoiceRefusal(ride, groupId)) return undefined
  const request = rideToRequest(ride)
  return {
    ...request,
    groups: request.groups.map((group) => (group.id === groupId ? { ...group, routeSlug } : group)),
    tagIds: undefined,
    expectedVersion: ride.version,
  }
}
