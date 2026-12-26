import type { RideDto } from '@/api/dto'

/**
 * How many people have to be told before a ride is deleted or unpublished (docs/LEDGER_*.md
 * NOTIF-32): those registered in the groups of a published ride that have not left yet — whom the
 * backend tells (`rideWithdrawn`, API-343). Zero for any other ride — the confirmation then stays
 * the plain one. The app's `rideRegisteredToWarn` is the same rule.
 */
export function peopleToWarn(ride: RideDto, now: number = Date.now()): number {
  if (ride.status !== 'PUBLISHED' || ride.deleted) return 0
  // A list row has no `groups`: its fill is in `groupSummaries`.
  const groups = ride.groups?.length ? ride.groups : (ride.groupSummaries ?? [])
  return groups.reduce(
    (total, group) => total + (Date.parse(group.startAt) > now ? group.countParticipants : 0),
    0
  )
}

/**
 * The first departure of the ride still to come, among its groups; the ride's own date when none
 * is (docs/LEDGER_*.md NOTIF-34).
 */
export function nextDeparture(ride: RideDto, now: number = Date.now()): string {
  const groups = ride.groups?.length ? ride.groups : (ride.groupSummaries ?? [])
  const upcoming = groups
    .map((group) => group.startAt)
    .filter((startAt) => Date.parse(startAt) > now)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
  return upcoming[0] ?? ride.dateTime
}
