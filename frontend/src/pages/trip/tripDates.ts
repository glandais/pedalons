import type { StageRequest } from '@/api/dto'
import {
  addDaysToWallTime,
  instantToWallTime,
  normalizeWallTime,
  wallTimeToInstant,
  type WallTime,
} from '@/utils/wallTime'

/**
 * The dates of a trip's form form a series (docs/LEDGER_*.md WEB-361, plan
 * `docs/plans/archive/2026-12-19-feuille-de-voyage.md` §5): the trip leaves with the earliest of its
 * stages, moving its departure moves them all, and what does not follow is said, never refused.
 *
 * Pure, without React: the app writes the same rule (MOB-281) against the same numbered cases, the
 * thirteen of `tripDates.test.ts`. Wall times throughout, each read in its own stage's zone: days
 * are counted on the calendar, and only an order between two stages compares instants.
 */

/** The only field of a stage this module reads; a moved stage keeps every other one. */
export type DatedStage = Pick<StageRequest, 'dateTime'>

/** Calendar days from `from` to `to`, their hours aside: Monday 23:00 to Tuesday 01:00 is 1. */
export function daysBetweenWallTimes(from: WallTime, to: WallTime): number {
  const day = (wall: WallTime) => Date.parse(`${normalizeWallTime(wall).slice(0, 10)}T00:00:00Z`)
  return Math.round((day(to) - day(from)) / 86_400_000)
}

function instantOf(stage: DatedStage, zone: string): number {
  return wallTimeToInstant(stage.dateTime, zone).getTime()
}

/** The position of the earliest stage, the first of the list on a tie; -1 without stages. */
export function earliestStageIndex(stages: readonly DatedStage[], zones: readonly string[]) {
  let earliest = -1
  let earliestAt = Infinity
  stages.forEach((stage, index) => {
    const at = instantOf(stage, zones[index]!)
    if (at < earliestAt) {
      earliest = index
      earliestAt = at
    }
  })
  return earliest
}

/**
 * The departure the stages give the trip: the earliest one's, as a wall time of `tripZone` (the
 * first of the list's). `undefined` without stages: the trip's date is then its own.
 */
export function departureOfStages(
  stages: readonly DatedStage[],
  zones: readonly string[],
  tripZone: string
): WallTime | undefined {
  const index = earliestStageIndex(stages, zones)
  if (index < 0) return undefined
  const wall = normalizeWallTime(stages[index]!.dateTime)
  const zone = zones[index]!
  return zone === tripZone ? wall : instantToWallTime(wallTimeToInstant(wall, zone), tripZone)
}

/**
 * The stages once the trip leaves at `departure` (a wall time of `tripZone`): all of them move by
 * the same number of calendar days, each at its own hour, and only the earliest takes a new hour.
 * Counted from the departure the stages give, not from the one that was recorded: the trip then
 * leaves on the day that was asked, even when the two disagreed.
 */
export function moveDeparture<S extends DatedStage>(
  stages: readonly S[],
  zones: readonly string[],
  tripZone: string,
  departure: WallTime
): { stages: S[]; days: number } {
  const current = departureOfStages(stages, zones, tripZone)
  if (current === undefined) return { stages: [...stages], days: 0 }
  const next = normalizeWallTime(departure)
  const days = daysBetweenWallTimes(current, next)
  const hourChanged = current.slice(11) !== next.slice(11)
  const first = earliestStageIndex(stages, zones)
  return {
    days,
    stages: stages.map((stage, index) => {
      if (index === first && hourChanged) {
        const zone = zones[index]!
        const dateTime =
          zone === tripZone ? next : instantToWallTime(wallTimeToInstant(next, tripZone), zone)
        return { ...stage, dateTime }
      }
      return days === 0 ? stage : { ...stage, dateTime: addDaysToWallTime(stage.dateTime, days) }
    }),
  }
}

/** What a stage's date says next to the previous one's. */
export type StageDateFinding =
  /** C1: it leaves before the previous stage. */
  | { kind: 'before-previous' }
  /** C2: it leaves the same calendar day. */
  | { kind: 'same-day' }
  /** C3: whole days without a stage between the two. */
  | { kind: 'gap'; days: number }

/** One entry per stage, `undefined` when it simply follows the previous one (and for the first). */
export function stageDateFindings(
  stages: readonly DatedStage[],
  zones: readonly string[]
): (StageDateFinding | undefined)[] {
  return stages.map((stage, index) => {
    const previous = stages[index - 1]
    if (!previous) return undefined
    if (instantOf(stage, zones[index]!) < instantOf(previous, zones[index - 1]!)) {
      return { kind: 'before-previous' }
    }
    const days = daysBetweenWallTimes(previous.dateTime, stage.dateTime)
    if (days === 0) return { kind: 'same-day' }
    return days > 1 ? { kind: 'gap', days: days - 1 } : undefined
  })
}

/**
 * The order of the stages by date, as positions in `stages`; two stages at the same minute keep
 * theirs. Positions rather than stages: the zones and the open tab follow.
 */
export function dateOrder(stages: readonly DatedStage[], zones: readonly string[]): number[] {
  const instants = stages.map((stage, index) => instantOf(stage, zones[index]!))
  return stages.map((_, index) => index).sort((a, b) => instants[a]! - instants[b]! || a - b)
}

/** The stages with those at `from` and `to` trading places, not days: each takes the other's date. */
export function swapStages<S extends DatedStage>(
  stages: readonly S[],
  from: number,
  to: number
): S[] {
  const moved = stages[from]
  const other = stages[to]
  const next = [...stages]
  if (!moved || !other) return next
  next[to] = { ...moved, dateTime: other.dateTime }
  next[from] = { ...other, dateTime: moved.dateTime }
  return next
}

/**
 * C4: the recorded departure is not the one the stages give (a trip written before the rule, or by
 * another client).
 */
export function departureDiffers(
  recorded: WallTime,
  stages: readonly DatedStage[],
  zones: readonly string[],
  tripZone: string
): boolean {
  const deduced = departureOfStages(stages, zones, tripZone)
  return deduced !== undefined && deduced.slice(0, 16) !== normalizeWallTime(recorded).slice(0, 16)
}
