import { Status, type RideDto, type RideTemplateDto, type RouteDetailDto } from '@/api/dto'
import {
  addDaysToWallTime,
  instantToWallTime,
  normalizeWallTime,
  wallTimeToInstant,
  type WallTime,
} from '@/utils/wallTime'
import { leavesNextDay } from '@/utils/groupStart'

/**
 * A programme of rides from one template (docs/LEDGER_*.md WEB-254, plan
 * docs/plans/2026-12-15-programme-de-sorties.md): the dates a rule proposes, the ones already in
 * the programme, and the table « dates × groupes ». Pure, so the page and its tests share it.
 */

/** The most dates one programme creates at once — the API's own bound (RideSeriesRequest). */
export const MAX_PROGRAMME_DATES = 26

/** The most days before a ride its publication may be scheduled (RideSeriesPublication). */
export const MAX_PUBLICATION_DAYS = 30

/** A programme's scheduled publication: `daysBefore` days before each ride, at `time` (`HH:mm`). */
export interface ProgrammePublication {
  daysBefore: number
  time: string
}

/** What becomes of one date's publication: scheduled, or the ride stays a draft and why. */
export interface ProgrammedPublication {
  at: WallTime
  state: 'scheduled' | 'past' | 'afterStart'
}

/**
 * The preview of the server's rule (docs/LEDGER_*.md WEB-410, `PublishAtRule.daysBefore`) for the
 * ride of one date: the publication time, and whether it is still to come and before the first
 * departure of the template's groups. The server decides; this only warns before the creation.
 */
export function programmePublication(
  date: WallTime,
  groups: RideTemplateDto['groups'],
  { daysBefore, time }: ProgrammePublication,
  zone: string,
  now: Date = new Date()
): ProgrammedPublication {
  const ride = normalizeWallTime(date)
  const rideTime = ride.slice(11, 16)
  const at = addDaysToWallTime(normalizeWallTime(`${wallDay(date)}T${time}`), -daysBefore)
  // A group without a time of its own leaves with the ride.
  const departures = groups.map((group) => {
    const own = group.time?.slice(0, 5)
    if (!own) return ride
    const departure = normalizeWallTime(`${wallDay(date)}T${own}`)
    return leavesNextDay(rideTime, own) ? addDaysToWallTime(departure, 1) : departure
  })
  const firstDeparture = departures.sort()[0] ?? ride
  if (wallTimeToInstant(at, zone).getTime() <= now.getTime()) return { at, state: 'past' }
  return { at, state: at >= firstDeparture ? 'afterStart' : 'scheduled' }
}

/** The rhythm of a programme, in weeks between two dates. */
export type ProgrammeRhythm = 1 | 2

/**
 * `count` dates from `first`, every `rhythm` weeks, at the same wall-clock time — on the wall time
 * itself, so a daylight-saving change between two dates never moves the hour.
 */
export function programmeDates(
  first: WallTime,
  rhythm: ProgrammeRhythm,
  count: number
): WallTime[] {
  const n = Math.max(0, Math.min(MAX_PROGRAMME_DATES, Math.floor(count)))
  const start = normalizeWallTime(first)
  return Array.from({ length: n }, (_, i) => addDaysToWallTime(start, i * 7 * rhythm))
}

/** The calendar day of a wall time, `yyyy-MM-dd`. */
export function wallDay(wall: WallTime): string {
  return normalizeWallTime(wall).slice(0, 10)
}

/** The days (`yyyy-MM-dd`, read in each ride's own zone) on which the template already has a ride. */
export function programmedDays(
  rides: readonly Pick<RideDto, 'dateTime' | 'timezone'>[]
): Set<string> {
  return new Set(rides.map((ride) => wallDay(instantToWallTime(ride.dateTime, ride.timezone))))
}

/**
 * The dates to send: the proposed ones not unchecked, then the added ones, without duplicates,
 * soonest first. The API numbers them in chronological order whatever the order sent.
 */
export function datesToCreate(
  proposed: readonly WallTime[],
  unchecked: ReadonlySet<WallTime>,
  added: readonly WallTime[]
): WallTime[] {
  const all = [...proposed.filter((d) => !unchecked.has(d)), ...added].map(normalizeWallTime)
  return [...new Set(all)].sort()
}

/**
 * The dates a programme proposes unchecked by default: those of a day that already has a ride of
 * the template (« Déjà au programme »). The person may check them again — two rides on the same day
 * are allowed.
 */
export function defaultUnchecked(
  proposed: readonly WallTime[],
  programmed: ReadonlySet<string>
): Set<WallTime> {
  return new Set(proposed.filter((d) => programmed.has(wallDay(d))))
}

/** What a route is worth, as the ride's row gives it; either figure may be absent. */
export interface ProgrammeRouteFigures {
  /** In meters. */
  distance?: number
  /** In meters; 0 is a real value. */
  elevationGain?: number
}

/** One cell of a programme's row: one or several neighbouring groups on the same route. */
export interface ProgrammeCell extends ProgrammeRouteFigures {
  /** The template groups (columns) the cell spans, in order. */
  columns: string[]
  /** The ids of the ride's groups in those columns, in the same order: two groups may share a name. */
  groupIds: string[]
  /** The route of those groups; undefined for « Parcours à venir ». */
  routeSlug?: string
  /** The ride has no group of that name: an empty cell. */
  missing: boolean
}

/** A group of the ride that matches no column of the template any more. */
export interface ProgrammeOtherGroup extends ProgrammeRouteFigures {
  id: string
  name: string
  /** In km/h: no column header carries it for such a group. */
  averageSpeed?: number
  routeSlug?: string
}

/** The columns of the table: the template's groups as they are today, in their order. */
export function programmeColumns(template: Pick<RideTemplateDto, 'groups'>): string[] {
  return columnGroups(template).map((g) => g.name)
}

/** The average speed (km/h) of each column of {@link programmeColumns}, in the same order. */
export function programmeColumnSpeeds(
  template: Pick<RideTemplateDto, 'groups'>
): (number | undefined)[] {
  return columnGroups(template).map((g) => g.averageSpeed ?? undefined)
}

const columnGroups = (template: Pick<RideTemplateDto, 'groups'>) =>
  [...template.groups].sort((a, b) => a.sortOrder - b.sortOrder)

/**
 * A ride's row: its groups matched to the columns by name (a ride keeps no link to the template's
 * groups, plan §4.1), neighbouring groups on the same route merged into one cell (plan §5, « une
 * case commune »), and the groups matching no column apart, for « Autres groupes ». Two groups
 * still waiting for their route are never merged: each has its own route to choose.
 * Read from `groupSummaries`: a list row leaves `groups` empty, whatever the view.
 */
export function programmeRow(
  ride: Pick<RideDto, 'groupSummaries'>,
  columns: readonly string[]
): { cells: ProgrammeCell[]; others: ProgrammeOtherGroup[] } {
  const unmatched = [...ride.groupSummaries].sort((a, b) => a.sortOrder - b.sortOrder)
  const cells: ProgrammeCell[] = []
  for (const column of columns) {
    // Taken once: of two groups with the same name, each has its own cell, and its own id to aim at
    const at = unmatched.findIndex((g) => g.name === column)
    const group = at < 0 ? undefined : unmatched.splice(at, 1)[0]
    const missing = !group
    const routeSlug = group?.routeSlug ?? undefined
    const previous = cells.at(-1)
    if (previous && group && routeSlug && !previous.missing && previous.routeSlug === routeSlug) {
      previous.columns.push(column)
      previous.groupIds.push(group.id)
    } else {
      cells.push({
        columns: [column],
        groupIds: group ? [group.id] : [],
        routeSlug,
        missing,
        distance: group?.distance ?? undefined,
        elevationGain: group?.elevationGain ?? undefined,
      })
    }
  }
  const others = unmatched.map((g) => ({
    id: g.id,
    name: g.name,
    routeSlug: g.routeSlug ?? undefined,
    averageSpeed: g.averageSpeed ?? undefined,
    distance: g.distance ?? undefined,
    elevationGain: g.elevationGain ?? undefined,
  }))
  return { cells, others }
}

/** What a row says of its ride: how many routes it still waits for, or that it may be published. */
export interface ProgrammeRowState {
  /** The ride's groups without a route; a column the ride has no group for does not count. */
  missingRoutes: number
  ready: boolean
}

/**
 * Whether a ride still waits for routes, or is ready to be published. Information only: nothing is
 * blocked, and a scheduled draft is published even without its routes (docs/LEDGER_*.md WEB-410),
 * which is why it is told what it lacks but never « ready ». A deleted route stays attached to its
 * group and keeps its slug in the row: « ready » needs every route confirmed by `routes`, so the row
 * says nothing while they load or when they cannot be read.
 */
export function programmeRowState(
  ride: Pick<RideDto, 'groupSummaries' | 'status' | 'finished' | 'publishAt' | 'permissions'>,
  routes: ReadonlyMap<string, Pick<RouteDetailDto, 'deleted'>>
): ProgrammeRowState {
  if (ride.finished || ride.status === Status.CANCELLED) return { missingRoutes: 0, ready: false }
  const groups = ride.groupSummaries
  const usable = (slug: string | undefined) => {
    const route = slug ? routes.get(slug) : undefined
    return !!route && !route.deleted
  }
  return {
    missingRoutes: groups.filter((g) => !g.routeSlug).length,
    ready:
      ride.status === Status.DRAFT &&
      !ride.publishAt &&
      ride.permissions.canEdit &&
      groups.length > 0 &&
      groups.every((g) => usable(g.routeSlug)),
  }
}

/** Every route slug the rows name, deduplicated and sorted — the `/routes/bulk` call's key. */
export function programmeRouteSlugs(rides: readonly Pick<RideDto, 'groupSummaries'>[]): string[] {
  const slugs = rides.flatMap((ride) => ride.groupSummaries.map((g) => g.routeSlug).filter(Boolean))
  return [...new Set(slugs as string[])].sort()
}

/**
 * The first date a new programme proposes: one rhythm after the latest ride already programmed, at
 * its time, read in its zone; else `fallback` (the ride form's own default for the template).
 */
export function firstProgrammeDate(
  rides: readonly Pick<RideDto, 'dateTime' | 'timezone'>[],
  rhythm: ProgrammeRhythm,
  fallback: { dateTime: WallTime; zone: string }
): { dateTime: WallTime; zone: string } {
  const latest = rides.reduce<Pick<RideDto, 'dateTime' | 'timezone'> | undefined>(
    (best, r) => (!best || Date.parse(r.dateTime) > Date.parse(best.dateTime) ? r : best),
    undefined
  )
  if (!latest) return fallback
  return {
    dateTime: addDaysToWallTime(instantToWallTime(latest.dateTime, latest.timezone), 7 * rhythm),
    zone: latest.timezone,
  }
}

/** The button of a cell: the focus comes back to it when its panel closes without a choice. */
export const programmeChooseId = (groupId: string) => `programme-choose-${groupId}`

/** The link to a group's route, whichever groups share its cell. */
export const programmeRouteLinkSelector = (groupId: string) =>
  `[data-programme-groups~="${groupId}"] a`
