import { formatInTimeZone } from 'date-fns-tz'
import { Status } from '@/api/dto'
import type {
  PublicUserDto,
  RideDto,
  RideRequest,
  RideTemplateDto,
  RideTemplateRequest,
  TeamDetailDto,
} from '@/api/dto'
import { defaultMedia } from '@/lib/apiUtils'
import {
  addDaysToWallTime,
  instantToWallTime,
  nextWeekdayWallTime,
  normalizeWallTime,
  type WallTime,
} from '@/utils/wallTime'

/**
 * « Créer une sortie » starts from a base (docs/ledger WEB-252, plan 2026-12-01-feuille-de-sortie
 * §4.1): a template, a recent ride to redo, or nothing. What the page learns from its address.
 * Pure, with no import of a page, so the screen, the page and the prefetch share it.
 */
export type CreateRideBase =
  | { kind: 'stateTemplate'; template: RideTemplateDto }
  | { kind: 'template'; slug: string }
  | { kind: 'ride'; slug: string }
  | { kind: 'blank' }

/** What the « Sur quelle base » screen hands over. A ride is a list row (`view=COMPACT`). */
export type RideBaseChoice =
  | { kind: 'template'; template: RideTemplateDto }
  | { kind: 'ride'; ride: RideDto }
  | { kind: 'blank' }

const WALL_PARAM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

/** Precedence: router state template, `?template`, `?from`, `?blank`, else null (the screen). */
export function readCreateRideBase(state: unknown, params: URLSearchParams): CreateRideBase | null {
  const stateTemplate = (state as { template?: RideTemplateDto } | null | undefined)?.template
  if (stateTemplate) return { kind: 'stateTemplate', template: stateTemplate }
  const template = params.get('template')
  if (template) return { kind: 'template', slug: template }
  const from = params.get('from')
  if (from) return { kind: 'ride', slug: from }
  if (params.has('blank')) return { kind: 'blank' }
  return null
}

/** `?date=` when it is a wall time, normalised to `yyyy-MM-ddTHH:mm:ss`; anything else is ignored. */
export function readDateParam(params: URLSearchParams): WallTime | undefined {
  const value = params.get('date')
  return value && WALL_PARAM.test(value) ? normalizeWallTime(value) : undefined
}

/** A base as the screen names it, in `?base=` and in its cards: `rideBaseFiltersSchema`. */
export const BLANK_BASE = 'blank'
export const templateBaseKey = (slug: string) => `template:${slug}`
export const rideBaseKey = (slug: string) => `ride:${slug}`

/** The slug of a `template:<slug>` key, or of a `ride:<slug>` one; undefined for another kind. */
export function slugOfBase(kind: 'template' | 'ride', key: string | undefined): string | undefined {
  return key?.startsWith(`${kind}:`) ? key.slice(kind.length + 1) : undefined
}

/**
 * The template the screen opens on when the address names no base (docs/LEDGER_*.md WEB-405): the
 * one last used, read on the recent rides (most recent first), else the first of the list, which is
 * sorted by name.
 */
export function defaultTemplate(
  templates: RideTemplateDto[],
  recentRides: Pick<RideDto, 'templateId'>[]
): RideTemplateDto | undefined {
  for (const { templateId } of recentRides) {
    const used = templateId && templates.find((template) => template.id === templateId)
    if (used) return used
  }
  return templates[0]
}

/**
 * The query string « Changer de base » goes back to the screen with: the base the editor was
 * opened on and the page of the recent rides it was on (docs/LEDGER_*.md WEB-270).
 */
export function changeBaseSearch(base: CreateRideBase, page: number): string {
  const key =
    base.kind === 'blank'
      ? BLANK_BASE
      : base.kind === 'ride'
        ? rideBaseKey(base.slug)
        : templateBaseKey(base.kind === 'template' ? base.slug : base.template.slug)
  return new URLSearchParams({ base: key, ...(page > 0 && { p: String(page) }) }).toString()
}

/**
 * The query string « Continuer » navigates to. `page`, the one of the recent rides, is only there
 * for « Changer de base » to give it back.
 */
export function createRideSearch(choice: RideBaseChoice, dateTime: WallTime, page = 0): string {
  const date = `date=${normalizeWallTime(dateTime)}${page > 0 ? `&p=${page}` : ''}`
  switch (choice.kind) {
    case 'template':
      return `template=${encodeURIComponent(choice.template.slug)}&${date}`
    case 'ride':
      return `from=${encodeURIComponent(choice.ride.slug)}&${date}`
    default:
      return `blank=1&${date}`
  }
}

/** « {name} #{nextNumber} » when the template counts its rides (ledger API-108), else its name. */
export function numberedName(template: RideTemplateDto): string {
  return template.nextNumber != null ? `${template.name} #${template.nextNumber}` : template.name
}

/** A template's values as a new ride starts from them: numbered, with new groups of its own. */
export function templateForNewRide(template: RideTemplateDto): RideTemplateDto {
  return {
    ...template,
    name: numberedName(template),
    // The template's group ids belong to the template: a ride's own groups are created by the first
    // save, and one sent back with a foreign id is a 404 (docs/LEDGER_*.md WEB-263).
    groups: template.groups.map((g) => ({
      ...g,
      // the form's group is a request: no id until the server gives one
      id: undefined as unknown as string,
      isNew: true,
    })),
  }
}

/** A ride always has a group (plan 2026-12-01 §8, §10): a base with none gets the default one. */
export function ensureGroup(values: RideRequest, groupName: string): RideRequest {
  if (values.groups.length > 0) return values
  const group = {
    name: groupName,
    time: undefined,
    averageSpeed: undefined,
    maxParticipants: undefined,
    routeSlug: undefined,
    isNew: true,
  }
  return { ...values, groups: [group] }
}

/** The initial values of a ride created from a template (already through `templateForNewRide`). */
export function templateRideValues(template: RideTemplateDto, dateTime: WallTime): RideRequest {
  return {
    ...template,
    media: {
      markdown: template.markdown,
      assets: defaultMedia().assets,
    },
    dateTime,
    publishAt: undefined,
    routeSlug: undefined,
    // A request field by field: what the template's DTO says besides (the captain as an object,
    // what it can no longer use) is not sent. The ride takes a copy of each route and captain.
    groups: template.groups.map((g) => ({
      // set by `templateForNewRide`
      isNew: true,
      name: g.name,
      time: g.time,
      averageSpeed: g.averageSpeed,
      maxParticipants: g.maxParticipants,
      practice: g.practice,
      routeSlug: g.routeSlug,
      leaderId: g.leader?.id,
    })),
    // The template's tags are copied onto the ride, then editable like any other (plan D14).
    tagIds: template.tags.map((tag) => tag.id),
    // Only the template's places: the team's default places are for a blank ride.
    startPlaceId: template.startPlace?.id,
    endPlaceId: template.endPlace?.id,
  } as RideRequest
}

/** The initial values of a blank ride: one group, the team's default visibility and places. */
export function blankRideValues(
  team: TeamDetailDto,
  dateTime: WallTime,
  groupName: string
): RideRequest {
  const values = {
    name: '',
    media: defaultMedia(),
    dateTime,
    visibility: team.defaultContentVisibility,
    status: Status.DRAFT,
    publishAt: undefined,
    routeSlug: undefined,
    startPlaceId: team.defaultStartPlace?.id,
    endPlaceId: team.defaultEndPlace?.id,
    groups: [
      {
        name: groupName,
        time: undefined,
        averageSpeed: undefined,
        maxParticipants: undefined,
        routeSlug: undefined,
        isNew: true,
      },
    ],
  }
  return values
}

/**
 * What of a ride to redo still exists: the slugs of its routes the bulk read gave back (a deleted
 * route is left out of the answer) and the ids of its captains still in the team's directory.
 */
export interface RideCopyKeep {
  routeSlugs: ReadonlySet<string>
  leaderIds: ReadonlySet<string>
}

/** What the copy of `ride` drops for want of `keep`: groups' deleted routes, departed captains. */
export function rideCopyLosses(
  ride: RideDto,
  keep: RideCopyKeep
): { routes: number; leaders: number } {
  return {
    routes: ride.groups.filter((g) => g.routeSlug && !keep.routeSlugs.has(g.routeSlug)).length,
    leaders: ride.groups.filter((g) => g.leader && !keep.leaderIds.has(g.leader.id)).length,
  }
}

const bySortOrder = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder

/**
 * A ride redone: groups (name, time, pace, capacity, practice, captain, route), places, text, tags
 * and visibility; a draft, no `publishAt`, nothing of the registrations. Numbered « {template} #n »
 * when its template still exists and counts its rides. `ride` is the full `GET ride`, never a row.
 * With `keep`, a route deleted since and a captain who left the team are not copied (the creation
 * would be refused, docs/LEDGER_*.md WEB-271); the logo, images and attachments are never copied.
 */
export function rideCopyValues(
  ride: RideDto,
  template: RideTemplateDto | undefined,
  dateTime: WallTime,
  keep?: RideCopyKeep
): RideRequest {
  return {
    name: template?.nextNumber != null ? numberedName(template) : ride.name,
    media: { markdown: ride.media.markdown ?? '', assets: defaultMedia().assets },
    dateTime,
    status: Status.DRAFT,
    visibility: ride.visibility,
    startPlaceId: ride.startPlace?.id,
    endPlaceId: ride.endPlace?.id,
    publishAt: undefined,
    groups: [...ride.groups].sort(bySortOrder).map((g) => ({
      name: g.name,
      time: g.time,
      averageSpeed: g.averageSpeed,
      maxParticipants: g.maxParticipants,
      routeSlug:
        !keep || (g.routeSlug && keep.routeSlugs.has(g.routeSlug)) ? g.routeSlug : undefined,
      leaderId: !keep || (g.leader && keep.leaderIds.has(g.leader.id)) ? g.leader?.id : undefined,
      practice: g.practice,
    })),
    tagIds: ride.tags.map((t) => t.id),
  }
}

/** The captains of these groups that `keeps` accepts, by user id. */
function leadersById(
  groups: { leader?: PublicUserDto }[],
  keeps: (id: string) => boolean = () => true
): Record<string, PublicUserDto> {
  return Object.fromEntries(
    groups
      .map((g) => g.leader)
      .filter((leader): leader is PublicUserDto => !!leader && keeps(leader.id))
      .map((leader) => [leader.id, leader])
  )
}

/** The display names of the captains a copied ride already designates, by user id. */
export function rideCopyLeaders(
  ride: RideDto,
  keep?: Pick<RideCopyKeep, 'leaderIds'>
): Record<string, PublicUserDto> {
  return leadersById(ride.groups, (id) => !keep || keep.leaderIds.has(id))
}

/** The same for the captains a template keeps. */
export function templateLeaders(template: RideTemplateDto): Record<string, PublicUserDto> {
  return leadersById(template.groups)
}

/**
 * What a ride made from the template does not get, as the server says it: routes deleted or closed
 * to the team, captains who left it.
 */
export function templateLosses(template: RideTemplateDto): { routes: number; leaders: number } {
  return {
    routes: template.groups.filter((g) => g.routeUnavailable).length,
    leaders: template.groups.filter((g) => g.leaderUnavailable).length,
  }
}

/** « Social ride #47 » → « Social ride », next ride « #48 »; a name without a number keeps none. */
export function suggestTemplateName(name: string): { name: string; nextNumber?: number } {
  const match = /^(.*\S)\s*#(\d+)\s*$/.exec(name)
  if (!match) return { name }
  return { name: match[1], nextNumber: Number(match[2]) + 1 }
}

/**
 * The template a published ride becomes: it keeps each group's captain and, unless `keepRoutes` is
 * false, its route; with `keep`, not those that no longer exist (as `rideCopyValues`). A group
 * that leaves at the ride's own time has no `time` of its own: it is written out, a template has no
 * date to take it from (docs/LEDGER_*.md WEB-269).
 */
export function rideToTemplateRequest(
  ride: RideDto,
  name: string,
  nextNumber?: number,
  { keep, keepRoutes = true }: { keep?: RideCopyKeep; keepRoutes?: boolean } = {}
): RideTemplateRequest {
  return {
    name,
    markdown: ride.media.markdown ?? '',
    visibility: ride.visibility,
    status: Status.PUBLISHED,
    groups: [...ride.groups].sort(bySortOrder).map((g) => ({
      name: g.name,
      time: g.time ?? instantToWallTime(ride.dateTime, ride.timezone).slice(11, 16),
      averageSpeed: g.averageSpeed,
      maxParticipants: g.maxParticipants,
      practice: g.practice,
      routeSlug:
        keepRoutes && (!keep || (g.routeSlug && keep.routeSlugs.has(g.routeSlug)))
          ? g.routeSlug
          : undefined,
      leaderId: !keep || (g.leader && keep.leaderIds.has(g.leader.id)) ? g.leader?.id : undefined,
    })),
    tagIds: ride.tags.map((t) => t.id),
    nextNumber,
    startPlaceId: ride.startPlace?.id,
    endPlaceId: ride.endPlace?.id,
  }
}

/**
 * The next occurrence (never today, « today » read in `timeZone`) of `wall`'s weekday, at the same
 * wall-clock time.
 */
export function nextSameWeekday(
  wall: WallTime,
  timeZone: string,
  now: Date = new Date()
): WallTime {
  const normalized = normalizeWallTime(wall)
  const weekday = new Date(`${normalized.slice(0, 10)}T00:00:00Z`).getUTCDay() || 7
  const todayWeekday = Number(formatInTimeZone(now, timeZone, 'i'))
  const days = (weekday - todayWeekday + 7) % 7 || 7
  const today = `${formatInTimeZone(now, timeZone, 'yyyy-MM-dd')}${normalized.slice(10)}`
  return addDaysToWallTime(today, days)
}

const latestOf = (rides: RideDto[]): RideDto | undefined =>
  rides.reduce<RideDto | undefined>(
    (best, r) => (!best || Date.parse(r.dateTime) > Date.parse(best.dateTime) ? r : best),
    undefined
  )

/**
 * When a template's first group leaves, `HH:mm`: the earliest time among its groups, not the first by
 * sort order (docs/LEDGER_*.md WEB-408). Undefined when no group has a time. The template's card and
 * the day proposed for it share it.
 */
export function templateDepartureTime(
  template: Pick<RideTemplateDto, 'groups'>
): string | undefined {
  return template.groups.flatMap((group) => (group.time ? [group.time.slice(0, 5)] : [])).sort()[0]
}

/**
 * The day proposed for a base, with the zone it is read in: the same weekday and hour as the ride
 * redone (or as the latest recent ride made from the template), else next Sunday in the team's zone:
 * at the template's earliest group time, at 08:00 for a blank ride or a template without times.
 */
export function defaultDayFor(
  choice: RideBaseChoice,
  recent: RideDto[],
  team: { timezone: string },
  now: Date = new Date()
): { dateTime: WallTime; zone: string } {
  const source =
    choice.kind === 'ride'
      ? choice.ride
      : choice.kind === 'template'
        ? latestOf(recent.filter((r) => r.templateId === choice.template.id))
        : undefined
  if (source) {
    return {
      dateTime: nextSameWeekday(
        instantToWallTime(source.dateTime, source.timezone),
        source.timezone,
        now
      ),
      zone: source.timezone,
    }
  }
  const sunday = nextWeekdayWallTime(7, 8, team.timezone, now)
  const time = choice.kind === 'template' ? templateDepartureTime(choice.template) : undefined
  return {
    dateTime: time ? `${sunday.slice(0, 11)}${time}:00` : sunday,
    zone: team.timezone,
  }
}

/** The day pills: the proposed day, then a week and two weeks later. */
export function dayChoices(first: WallTime): WallTime[] {
  return [first, addDaysToWallTime(first, 7), addDaysToWallTime(first, 14)]
}
