/**
 * Whether a ride group leaves at another time than its ride (docs/LEDGER_*.md API-60).
 *
 * `RideGroupDto.startAt` is always set — it equals `RideDto.dateTime` for a group that leaves with
 * the ride — and `time` is deprecated, so the rule « no time of its own, nothing shown » compares
 * the two **instants**, never the strings (one instant has many spellings) nor `time` (an editor
 * may have stored the ride's own time in it). Mobile's `groupLeavesAtOwnTime` is the same rule.
 */
export function groupLeavesAtOwnTime(
  startAt: string | null | undefined,
  rideDateTime: string | null | undefined
): boolean {
  if (!startAt || !rideDateTime) return false
  const start = Date.parse(startAt)
  const ride = Date.parse(rideDateTime)
  return Number.isFinite(start) && Number.isFinite(ride) && start !== ride
}

/**
 * Whether the groups of a ride print their departure: as soon as one leaves at another time than
 * `reference` (the header's departure), every group does, so none reads as « no time ». Mobile's
 * `someGroupLeavesAtOwnTime` is the same rule.
 */
export function someGroupLeavesAtOwnTime(
  groups: ReadonlyArray<{ startAt?: string | null }>,
  reference: string | null | undefined
): boolean {
  return groups.some((group) => groupLeavesAtOwnTime(group.startAt, reference))
}

export interface RideStartSource {
  dateTime: string
  registeredGroup?: { startAt?: string | null } | null
  registeredGroupId?: string | null
  groups?: ReadonlyArray<{ id: string; startAt?: string | null }> | null
  /** What a list row carries in place of `groups`. */
  groupSummaries?: ReadonlyArray<{ startAt?: string | null }> | null
}

/**
 * When a ride's first group leaves (docs/LEDGER_*.md WEB-404): the earliest `startAt` of its groups
 * (`groups` on a detail, `groupSummaries` on a list row), else its `dateTime`, which nothing forces
 * to be the first departure. Mobile's `rideFirstDeparture` is the same rule.
 */
export function firstDeparture(
  ride: Pick<RideStartSource, 'dateTime' | 'groups' | 'groupSummaries'>
): string {
  let first: string | undefined
  for (const { startAt } of [...(ride.groups ?? []), ...(ride.groupSummaries ?? [])]) {
    if (!startAt || !Number.isFinite(Date.parse(startAt))) continue
    if (first === undefined || Date.parse(startAt) < Date.parse(first)) first = startAt
  }
  return first ?? ride.dateTime
}

/**
 * The group the caller joined: `registeredGroup`, which list rows carry although `groups` is empty
 * there, else the matching entry of `groups`. Undefined when not registered.
 */
export function registeredGroupOf<R extends RideStartSource>(
  ride: R
): NonNullable<R['registeredGroup']> | NonNullable<R['groups']>[number] | undefined {
  if (ride.registeredGroup) return ride.registeredGroup as NonNullable<R['registeredGroup']>
  if (!ride.registeredGroupId) return undefined
  return ride.groups?.find((g) => g.id === ride.registeredGroupId)
}

/**
 * The departure that concerns the reader (docs/LEDGER_*.md WEB-136): their group's `startAt` when
 * they joined one, else the ride's first departure (`firstDeparture`, WEB-404) — read in the ride's
 * zone. `group` defaults to the caller's registered group; pass `null` to ask for the departure of a
 * reader in no group. An unreadable `startAt` falls back the same way. Mobile's `myStartAt`
 * (group_start.dart) is the same rule.
 */
export function startFor(
  ride: RideStartSource,
  group: { startAt?: string | null } | null | undefined = registeredGroupOf(ride)
): string {
  const startAt = group?.startAt
  return startAt && Number.isFinite(Date.parse(startAt)) ? startAt : firstDeparture(ride)
}

/** Beyond this gap before the ride, a group's time is the next day's (docs/LEDGER_*.md API-343). */
const MAX_EARLY_MINUTES = 12 * 60

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/**
 * Whether a group's time (`HH:mm`) is the day after a ride leaving at `rideTime`: the server's rule,
 * `EventTimezoneResolver.enteredDayOffset`.
 */
export function leavesNextDay(rideTime: string, time: string): boolean {
  return minutesOf(rideTime) - minutesOf(time) > MAX_EARLY_MINUTES
}
