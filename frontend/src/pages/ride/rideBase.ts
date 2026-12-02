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

/** The query string « Continuer » navigates to. */
export function createRideSearch(choice: RideBaseChoice, dateTime: WallTime): string {
  const date = `date=${normalizeWallTime(dateTime)}`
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

/** A template's values as a new ride starts from them: numbered, with new groups routed nowhere. */
export function templateForNewRide(template: RideTemplateDto): RideTemplateDto {
  return {
    ...template,
    name: numberedName(template),
    groups: template.groups.map((g) => ({
      ...g,
      routeSlug: undefined,
      isNew: true,
    })),
  }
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

const bySortOrder = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder

/**
 * A ride redone: groups (name, time, pace, capacity, practice, captain, route), places, text, tags
 * and visibility; a draft, no `publishAt`, nothing of the registrations. Numbered « {template} #n »
 * when its template still exists and counts its rides. `ride` is the full `GET ride`, never a row.
 */
export function rideCopyValues(
  ride: RideDto,
  template: RideTemplateDto | undefined,
  dateTime: WallTime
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
      routeSlug: g.routeSlug,
      leaderId: g.leader?.id,
      practice: g.practice,
    })),
    tagIds: ride.tags.map((t) => t.id),
  }
}

/** The display names of the captains a copied ride already designates, by user id. */
export function rideCopyLeaders(ride: RideDto): Record<string, PublicUserDto> {
  return Object.fromEntries(
    ride.groups
      .map((g) => g.leader)
      .filter((leader): leader is PublicUserDto => !!leader)
      .map((leader) => [leader.id, leader])
  )
}

/** « Social ride #47 » → « Social ride », next ride « #48 »; a name without a number keeps none. */
export function suggestTemplateName(name: string): { name: string; nextNumber?: number } {
  const match = /^(.*\S)\s*#(\d+)\s*$/.exec(name)
  if (!match) return { name }
  return { name: match[1], nextNumber: Number(match[2]) + 1 }
}

/** The template a published ride becomes: no route nor captain (a template carries neither). */
export function rideToTemplateRequest(
  ride: RideDto,
  name: string,
  nextNumber?: number
): RideTemplateRequest {
  return {
    name,
    markdown: ride.media.markdown ?? '',
    visibility: ride.visibility,
    status: Status.PUBLISHED,
    groups: [...ride.groups].sort(bySortOrder).map((g) => ({
      name: g.name,
      time: g.time,
      averageSpeed: g.averageSpeed,
      maxParticipants: g.maxParticipants,
      practice: g.practice,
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

/**
 * The day proposed for a base, with the zone it is read in: the same weekday and hour as the ride
 * redone (or as the latest recent ride made from the template), else next Sunday 08:00 in the team's
 * zone, which a blank ride keeps.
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
        ? recent.find((r) => r.templateId === choice.template.id)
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
  return { dateTime: nextWeekdayWallTime(7, 8, team.timezone, now), zone: team.timezone }
}

/** The day pills: the proposed day, then a week and two weeks later. */
export function dayChoices(first: WallTime): WallTime[] {
  return [first, addDaysToWallTime(first, 7), addDaysToWallTime(first, 14)]
}
