import { describe, it, expect } from 'vitest'
import type { RideDto, RideTemplateDto } from '@/api/dto'
import { rideBaseFiltersAlias, rideBaseFiltersSchema } from '@/hooks/filters/rideBaseFilters'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import {
  changeBaseSearch,
  createRideSearch,
  ensureGroup,
  rideCopyLosses,
  templateForNewRide,
  templateRideValues,
  dayChoices,
  defaultDayFor,
  templateDepartureTime,
  nextSameWeekday,
  readCreateRideBase,
  readDateParam,
  rideCopyLeaders,
  rideCopyValues,
  rideToTemplateRequest,
  suggestTemplateName,
  templateLeaders,
  templateLosses,
} from './rideBase'

const RIDE = {
  id: 'r1',
  slug: 'social-ride-47',
  name: 'Social ride #47',
  // Saturday 2026-11-28 09:30 in Paris
  dateTime: '2026-11-28T08:30:00Z',
  timezone: 'Europe/Paris',
  visibility: 'PUBLIC',
  status: 'PUBLISHED',
  templateId: 't1',
  media: { markdown: 'Texte', assets: {} },
  startPlace: { id: 'p1', name: 'Place' },
  endPlace: { id: 'p2', name: 'Parc' },
  tags: [{ id: 'tag1' }],
  groups: [
    {
      id: 'g2',
      name: 'B',
      sortOrder: 1,
      time: '09:45',
      routeSlug: 'monts',
      leader: { id: 'u1', displayName: 'Léa' },
      practice: 'MTB',
      averageSpeed: 20,
      maxParticipants: 8,
    },
    { id: 'g1', name: 'A', sortOrder: 0, time: '09:30' },
  ],
} as unknown as RideDto

const TEMPLATE = (nextNumber?: number) =>
  ({ id: 't1', slug: 'social', name: 'Social ride', nextNumber }) as unknown as RideTemplateDto

// Wednesday 2026-12-02
const NOW = new Date('2026-12-02T10:00:00Z')

describe('rideCopyValues', () => {
  it('copies the groups in order, without ids, with captain, practice and route', () => {
    const values = rideCopyValues(RIDE, undefined, '2026-12-05T09:30:00')
    expect(values.groups.map((g) => g.name)).toEqual(['A', 'B'])
    expect(values.groups.every((g) => g.id === undefined)).toBe(true)
    expect(values.groups[1]).toMatchObject({
      time: '09:45',
      routeSlug: 'monts',
      leaderId: 'u1',
      practice: 'MTB',
      averageSpeed: 20,
      maxParticipants: 8,
    })
    expect(values.groups[0].leaderId).toBeUndefined()
  })

  it('copies places, text, tags and visibility as a draft with no publication date', () => {
    const values = rideCopyValues(RIDE, undefined, '2026-12-05T09:30:00')
    expect(values).toMatchObject({
      startPlaceId: 'p1',
      endPlaceId: 'p2',
      tagIds: ['tag1'],
      visibility: 'PUBLIC',
      status: 'DRAFT',
      dateTime: '2026-12-05T09:30:00',
    })
    expect(values.media.markdown).toBe('Texte')
    expect(values.publishAt).toBeUndefined()
  })

  it('numbers the name from a template that counts, else keeps the original name', () => {
    expect(rideCopyValues(RIDE, TEMPLATE(48), '2026-12-05T09:30:00').name).toBe('Social ride #48')
    expect(rideCopyValues(RIDE, undefined, '2026-12-05T09:30:00').name).toBe('Social ride #47')
    expect(rideCopyValues(RIDE, TEMPLATE(undefined), '2026-12-05T09:30:00').name).toBe(
      'Social ride #47'
    )
  })

  it('names the captains', () => {
    expect(Object.keys(rideCopyLeaders(RIDE))).toEqual(['u1'])
  })
})

describe('rideToTemplateRequest', () => {
  it("keeps the groups' captains and routes and is published", () => {
    const request = rideToTemplateRequest(RIDE, 'Social ride', 48)
    expect(request).toMatchObject({
      name: 'Social ride',
      markdown: 'Texte',
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      tagIds: ['tag1'],
      nextNumber: 48,
      startPlaceId: 'p1',
      endPlaceId: 'p2',
    })
    expect(request.groups.map((g) => g.name)).toEqual(['A', 'B'])
    for (const g of request.groups) expect(g).not.toHaveProperty('id')
    expect(request.groups[1]).toMatchObject({
      practice: 'MTB',
      routeSlug: 'monts',
      leaderId: 'u1',
    })
  })

  it('leaves the routes out when asked, and what no longer exists', () => {
    const without = rideToTemplateRequest(RIDE, 'x', undefined, { keepRoutes: false })
    expect(without.groups[1]).toMatchObject({ routeSlug: undefined, leaderId: 'u1' })

    const gone = { routeSlugs: new Set<string>(), leaderIds: new Set<string>() }
    const lost = rideToTemplateRequest(RIDE, 'x', undefined, { keep: gone })
    expect(lost.groups[1]).toMatchObject({ routeSlug: undefined, leaderId: undefined })
  })
})

describe('suggestTemplateName', () => {
  it('strips a trailing number and proposes the next', () => {
    expect(suggestTemplateName('Social ride du samedi #47')).toEqual({
      name: 'Social ride du samedi',
      nextNumber: 48,
    })
  })
  it('keeps a name without number', () => {
    expect(suggestTemplateName('Sortie')).toEqual({ name: 'Sortie' })
  })
  it('keeps a name that is only a number', () => {
    expect(suggestTemplateName('#12')).toEqual({ name: '#12' })
  })
})

describe('days', () => {
  it('nextSameWeekday takes the next saturday at the same hour', () => {
    expect(nextSameWeekday('2026-11-28T09:30:00', 'Europe/Paris', NOW)).toBe('2026-12-05T09:30:00')
  })
  it('never proposes today', () => {
    expect(nextSameWeekday('2026-11-25T18:00:00', 'Europe/Paris', NOW)).toBe('2026-12-09T18:00:00')
  })
  it('a template takes the day of the recent ride made from it, else Sunday 08:00', () => {
    const team = { timezone: 'Europe/Paris' }
    const template = { id: 't1', groups: [] as RideTemplateDto['groups'] } as RideTemplateDto
    expect(defaultDayFor({ kind: 'template', template }, [RIDE], team, NOW)).toEqual({
      dateTime: '2026-12-05T09:30:00',
      zone: 'Europe/Paris',
    })
    expect(defaultDayFor({ kind: 'template', template }, [], team, NOW).dateTime).toBe(
      '2026-12-06T08:00:00'
    )
    expect(defaultDayFor({ kind: 'blank' }, [RIDE], team, NOW).dateTime).toBe('2026-12-06T08:00:00')
    expect(defaultDayFor({ kind: 'ride', ride: RIDE }, [], team, NOW).dateTime).toBe(
      '2026-12-05T09:30:00'
    )
  })
  it('dayChoices gives three pills a week apart', () => {
    expect(dayChoices('2026-12-05T09:30:00')).toEqual([
      '2026-12-05T09:30:00',
      '2026-12-12T09:30:00',
      '2026-12-19T09:30:00',
    ])
  })
})

describe('the address', () => {
  const params = (s: string) => new URLSearchParams(s)
  it('names no base without a parameter', () => {
    expect(readCreateRideBase(null, params(''))).toBeNull()
    expect(readCreateRideBase(undefined, params('date=2026-12-05T09:30'))).toBeNull()
  })
  it('reads the base by precedence', () => {
    const template = TEMPLATE()
    expect(readCreateRideBase({ template }, params('template=a&from=b&blank=1'))).toEqual({
      kind: 'stateTemplate',
      template,
    })
    expect(readCreateRideBase(null, params('template=a&from=b&blank=1'))).toEqual({
      kind: 'template',
      slug: 'a',
    })
    expect(readCreateRideBase(null, params('from=b&blank=1'))).toEqual({ kind: 'ride', slug: 'b' })
    expect(readCreateRideBase(null, params('blank=1'))).toEqual({ kind: 'blank' })
  })
  it('reads a valid date and ignores an invalid one', () => {
    expect(readDateParam(params('date=2026-12-12T09:30'))).toBe('2026-12-12T09:30:00')
    expect(readDateParam(params('date=demain'))).toBeUndefined()
    expect(readDateParam(params(''))).toBeUndefined()
  })
  it('writes the three forms', () => {
    const day = '2026-12-05T09:30:00'
    expect(createRideSearch({ kind: 'template', template: TEMPLATE() }, day)).toBe(
      `template=social&date=${day}`
    )
    expect(createRideSearch({ kind: 'ride', ride: RIDE }, day)).toBe(
      `from=social-ride-47&date=${day}`
    )
    expect(createRideSearch({ kind: 'blank' }, day)).toBe(`blank=1&date=${day}`)
  })
  it('keeps the page of the recent rides, last (WEB-270)', () => {
    expect(createRideSearch({ kind: 'blank' }, '2026-12-05T09:30:00', 2)).toBe(
      'blank=1&date=2026-12-05T09:30:00&p=2'
    )
  })

  // « Changer de base » writes what the screen reads (WEB-270)
  const back = (search: string) =>
    readUrlFilters(new URLSearchParams(search), {
      schema: rideBaseFiltersSchema,
      alias: rideBaseFiltersAlias,
    })
  it('gives the base and the page back to the screen, whatever the base', () => {
    const template = TEMPLATE()
    expect(back(changeBaseSearch({ kind: 'template', slug: 'a' }, 0))).toEqual({
      base: 'template:a',
      page: 0,
    })
    expect(back(changeBaseSearch({ kind: 'stateTemplate', template }, 0)).base).toBe(
      'template:social'
    )
    expect(back(changeBaseSearch({ kind: 'ride', slug: 'b' }, 3))).toEqual({
      base: 'ride:b',
      page: 3,
    })
    expect(back(changeBaseSearch({ kind: 'blank' }, 0)).base).toBe('blank')
    // Never a parameter that skips the screen
    expect(readCreateRideBase(null, params(changeBaseSearch({ kind: 'blank' }, 1)))).toBeNull()
  })
  it('ignores a tampered base', () => {
    for (const base of ['', 'ride:', 'autre:x', 'blank2', 'template']) {
      expect(back(`base=${base}&p=1`)).toEqual({ base: undefined, page: 1 })
    }
  })
})

describe('templateForNewRide (WEB-263)', () => {
  it("drops the template's group ids: the ride's groups are created by its first save", () => {
    const template = {
      id: 't1',
      name: 'Social',
      markdown: '',
      tags: [],
      groups: [
        {
          id: 'tg1',
          name: 'A',
          sortOrder: 0,
          routeSlug: 'x',
          leader: { id: 'u1', displayName: 'Léa' },
          routeUnavailable: false,
          leaderUnavailable: false,
        },
      ],
    } as unknown as RideTemplateDto
    const values = templateRideValues(templateForNewRide(template), '2026-12-05T09:30:00')
    expect(values.groups.every((g) => g.id === undefined)).toBe(true)
    expect(values.groups[0]).toMatchObject({ routeSlug: 'x', leaderId: 'u1' })
    // A request, not the template's DTO
    for (const key of ['leader', 'sortOrder', 'routeUnavailable', 'leaderUnavailable']) {
      expect(values.groups[0]).not.toHaveProperty(key)
    }
    expect(Object.keys(templateLeaders(template))).toEqual(['u1'])
  })
})

describe('templateLosses (API-339)', () => {
  it('counts what the server says it can no longer use', () => {
    const template = {
      groups: [
        { routeUnavailable: true, leaderUnavailable: true },
        { routeUnavailable: true, leaderUnavailable: false },
      ],
    } as unknown as RideTemplateDto
    expect(templateLosses(template)).toEqual({ routes: 2, leaders: 1 })
  })
})

describe('rideCopyValues with what still exists (WEB-271)', () => {
  const keep = { routeSlugs: new Set<string>(), leaderIds: new Set<string>() }

  it('clears a deleted route and a captain who left, and counts them', () => {
    const values = rideCopyValues(RIDE, undefined, '2026-12-05T09:30:00', keep)
    expect(values.groups[1].routeSlug).toBeUndefined()
    expect(values.groups[1].leaderId).toBeUndefined()
    expect(rideCopyLosses(RIDE, keep)).toEqual({ routes: 1, leaders: 1 })
  })

  it('keeps those that are still there', () => {
    const still = { routeSlugs: new Set(['monts']), leaderIds: new Set(['u1']) }
    const values = rideCopyValues(RIDE, undefined, '2026-12-05T09:30:00', still)
    expect(values.groups[1]).toMatchObject({ routeSlug: 'monts', leaderId: 'u1' })
    expect(rideCopyLosses(RIDE, still)).toEqual({ routes: 0, leaders: 0 })
    expect(Object.keys(rideCopyLeaders(RIDE, still))).toEqual(['u1'])
    expect(Object.keys(rideCopyLeaders(RIDE, keep))).toEqual([])
  })

  it('adds a group to a base that has none', () => {
    const empty = { ...RIDE, groups: [] } as unknown as RideDto
    const values = ensureGroup(rideCopyValues(empty, undefined, '2026-12-05T09:30:00'), 'Groupe 1')
    expect(values.groups.map((g) => g.name)).toEqual(['Groupe 1'])
    expect(ensureGroup(values, 'Autre').groups).toHaveLength(1)
  })
})

describe('rideToTemplateRequest (WEB-269)', () => {
  it("writes the ride's own time into a group that has none of its own", () => {
    const request = rideToTemplateRequest(RIDE, 'Social ride')
    // A has 09:30 itself; give B none to see the ride's time (Paris, 09:30)
    const noTime = {
      ...RIDE,
      groups: [{ id: 'g', name: 'A', sortOrder: 0 }],
    } as unknown as RideDto
    expect(rideToTemplateRequest(noTime, 'x').groups[0].time).toBe('09:30')
    expect(request.groups.map((g) => g.time)).toEqual(['09:30', '09:45'])
  })
})

describe('defaultDayFor with several rides of the template (WEB-270)', () => {
  it('takes the latest ride made from the template, whatever the order of the rows', () => {
    const rides = [
      { ...RIDE, id: 'old', templateId: 't1', dateTime: '2026-10-06T16:30:00Z' },
      { ...RIDE, id: 'new', templateId: 't1', dateTime: '2026-11-24T17:30:00Z' },
      { ...RIDE, id: 'other', templateId: 't2', dateTime: '2026-11-29T07:00:00Z' },
    ] as unknown as RideDto[]
    const day = defaultDayFor(
      { kind: 'template', template: { id: 't1' } as unknown as RideTemplateDto },
      rides,
      { timezone: 'Europe/Paris' },
      NOW
    )
    expect(day.dateTime.slice(11, 16)).toBe('18:30')
  })
})

describe('the template’s departure (WEB-408)', () => {
  const groups = (...times: (string | undefined)[]) =>
    ({
      id: 'sans-sortie',
      groups: times.map((time, sortOrder) => ({ name: `G${sortOrder}`, sortOrder, time })),
    }) as unknown as Parameters<typeof templateDepartureTime>[0] & { id: string }
  const team = { timezone: 'Europe/Paris' }
  const now = new Date('2026-12-02T12:00:00Z')
  const day = (template: ReturnType<typeof groups>) =>
    defaultDayFor({ kind: 'template', template: template as never }, [], team, now).dateTime

  it('is the earliest group time, minutes included, not the first by sort order', () => {
    expect(templateDepartureTime(groups('09:00:00', undefined, '08:45:00'))).toBe('08:45')
    expect(day(groups('09:00:00', '08:45:00'))).toBe('2026-12-06T08:45:00')
  })

  it('is 08:00 only when no group has a time', () => {
    expect(templateDepartureTime(groups(undefined))).toBeUndefined()
    expect(day(groups(undefined))).toBe('2026-12-06T08:00:00')
  })
})
