import type { RideDto } from '@/api/dto'

/**
 * How many people have to be told before a ride is deleted or unpublished (docs/LEDGER_*.md
 * NOTIF-32): those registered in the groups of a published ride that has not started. Zero for any
 * other ride — the confirmation then stays the plain one. « Not started » reads the ride's own
 * `dateTime`, as the backend does before it tells anyone (`rideWithdrawn`): a first departure
 * (`firstDeparture`) would promise a notification that is never sent, or keep one quiet. The app's
 * `rideRegisteredToWarn` is the same rule.
 */
export function peopleToWarn(ride: RideDto, now: number = Date.now()): number {
  if (ride.status !== 'PUBLISHED' || ride.deleted) return 0
  if (!(Date.parse(ride.dateTime) > now)) return 0
  // A list row has no `groups`: its fill is in `groupSummaries`.
  const groups = ride.groups?.length ? ride.groups : (ride.groupSummaries ?? [])
  return groups.reduce((total, group) => total + group.countParticipants, 0)
}
