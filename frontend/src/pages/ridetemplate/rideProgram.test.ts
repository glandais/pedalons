import { describe, expect, it } from 'vitest'
import type { RideDto } from '@/api/dto'
import {
  MAX_PROGRAMME_DATES,
  datesToCreate,
  defaultUnchecked,
  firstProgrammeDate,
  programmeColumns,
  programmeColumnSpeeds,
  programmeDates,
  programmePublication,
  programmeRouteSlugs,
  programmeRow,
  programmeRowState,
  programmedDays,
} from './rideProgram'

type Group = { name: string; id?: string; routeSlug?: string; sortOrder: number }
// As a list row comes: its groups in `groupSummaries`, `groups` left empty.
const ride = (groupSummaries: Group[]) =>
  ({
    groups: [],
    groupSummaries: groupSummaries.map((g) => ({ id: `id-${g.name}`, ...g })),
  }) as unknown as Pick<RideDto, 'groupSummaries'>

describe('programmeDates (WEB-254)', () => {
  it('proposes eight Sundays at the same wall time', () => {
    const dates = programmeDates('2026-03-01T08:00:00', 1, 8)
    expect(dates).toHaveLength(8)
    expect(dates[0]).toBe('2026-03-01T08:00:00')
    expect(dates[7]).toBe('2026-04-19T08:00:00')
  })

  it('keeps 08:00 across the spring and autumn changes of time in Europe/Paris', () => {
    // 29 March 2026 and 25 October 2026 are the change days.
    expect(programmeDates('2026-03-22T08:00', 1, 3)).toEqual([
      '2026-03-22T08:00:00',
      '2026-03-29T08:00:00',
      '2026-04-05T08:00:00',
    ])
    expect(programmeDates('2026-10-18T08:00:00', 1, 2)).toEqual([
      '2026-10-18T08:00:00',
      '2026-10-25T08:00:00',
    ])
  })

  it('every two weeks, across a month and a year', () => {
    expect(programmeDates('2026-12-20T09:30:00', 2, 3)).toEqual([
      '2026-12-20T09:30:00',
      '2027-01-03T09:30:00',
      '2027-01-17T09:30:00',
    ])
  })

  it('never proposes more than the API takes, nor a negative number', () => {
    expect(programmeDates('2026-03-01T08:00:00', 1, 100)).toHaveLength(MAX_PROGRAMME_DATES)
    expect(programmeDates('2026-03-01T08:00:00', 1, -3)).toEqual([])
  })
})

describe('dates already in the programme', () => {
  const rides = [
    // 07:00Z is 08:00 in Paris on 1 March, and the day is read in the ride's zone.
    { dateTime: '2026-03-01T07:00:00Z', timezone: 'Europe/Paris' },
    // 23:30Z on 7 March is already Sunday 8 March in Paris.
    { dateTime: '2026-03-07T23:30:00Z', timezone: 'Europe/Paris' },
  ]

  it('reads each ride’s day in its own zone', () => {
    expect([...programmedDays(rides)].sort()).toEqual(['2026-03-01', '2026-03-08'])
  })

  it('unchecks by default the proposed dates of those days', () => {
    const proposed = programmeDates('2026-03-01T08:00:00', 1, 3)
    expect([...defaultUnchecked(proposed, programmedDays(rides))]).toEqual([
      '2026-03-01T08:00:00',
      '2026-03-08T08:00:00',
    ])
  })

  it('sends the checked and added dates, deduplicated and sorted', () => {
    const proposed = programmeDates('2026-03-01T08:00:00', 1, 3)
    expect(
      datesToCreate(proposed, new Set(['2026-03-08T08:00:00']), [
        '2026-02-25T18:00',
        '2026-03-15T08:00:00',
      ])
    ).toEqual(['2026-02-25T18:00:00', '2026-03-01T08:00:00', '2026-03-15T08:00:00'])
  })
})

describe('the first date proposed', () => {
  const fallback = { dateTime: '2026-03-01T08:00:00', zone: 'Europe/Paris' }

  it('is the fallback when nothing is programmed', () => {
    expect(firstProgrammeDate([], 1, fallback)).toBe(fallback)
  })

  it('is one rhythm after the latest ride, at its time', () => {
    const rides = [
      { dateTime: '2026-03-15T07:30:00Z', timezone: 'Europe/Paris' },
      { dateTime: '2026-03-08T07:30:00Z', timezone: 'Europe/Paris' },
    ]
    expect(firstProgrammeDate(rides, 2, fallback)).toEqual({
      dateTime: '2026-03-29T08:30:00',
      zone: 'Europe/Paris',
    })
  })
})

describe('the table: columns, cells, other groups', () => {
  const template = {
    groups: [
      { name: 'B', sortOrder: 1 },
      { name: 'A', sortOrder: 0 },
      { name: 'C', sortOrder: 2 },
    ],
  } as never
  const columns = programmeColumns(template)

  it('takes the template’s groups in their order', () => {
    expect(columns).toEqual(['A', 'B', 'C'])
  })

  it('merges neighbouring groups on the same route, never two routes to come', () => {
    const row = programmeRow(
      ride([
        { name: 'A', routeSlug: 'monts', sortOrder: 0 },
        { name: 'B', routeSlug: 'monts', sortOrder: 1 },
        { name: 'C', sortOrder: 2 },
      ]),
      columns
    )
    expect(row.cells).toEqual([
      { columns: ['A', 'B'], groupIds: ['id-A', 'id-B'], routeSlug: 'monts', missing: false },
      { columns: ['C'], groupIds: ['id-C'], routeSlug: undefined, missing: false },
    ])
    const toCome = programmeRow(
      ride([
        { name: 'A', sortOrder: 0 },
        { name: 'B', sortOrder: 1 },
        { name: 'C', sortOrder: 2 },
      ]),
      columns
    )
    expect(toCome.cells).toHaveLength(3)
  })

  it('does not merge the same route across a column in between', () => {
    const row = programmeRow(
      ride([
        { name: 'A', routeSlug: 'monts', sortOrder: 0 },
        { name: 'B', routeSlug: 'lac', sortOrder: 1 },
        { name: 'C', routeSlug: 'monts', sortOrder: 2 },
      ]),
      columns
    )
    expect(row.cells.map((c) => c.columns)).toEqual([['A'], ['B'], ['C']])
  })

  it('leaves a column the ride lacks empty and puts its new groups apart', () => {
    const row = programmeRow(
      ride([
        { name: 'A', routeSlug: 'monts', sortOrder: 0 },
        { name: 'Découverte', routeSlug: 'plat', sortOrder: 1 },
      ]),
      columns
    )
    expect(row.cells).toEqual([
      { columns: ['A'], groupIds: ['id-A'], routeSlug: 'monts', missing: false },
      { columns: ['B'], groupIds: [], routeSlug: undefined, missing: true },
      { columns: ['C'], groupIds: [], routeSlug: undefined, missing: true },
    ])
    expect(row.others).toEqual([{ id: 'id-Découverte', name: 'Découverte', routeSlug: 'plat' }])
  })

  it('gives each of two groups with the same name its own cell and its own id', () => {
    const twins = ride([
      { id: 'a2', name: 'A', sortOrder: 1 },
      { id: 'a1', name: 'A', routeSlug: 'monts', sortOrder: 0 },
    ])
    expect(programmeRow(twins, ['A', 'A']).cells.map((c) => [c.groupIds, c.routeSlug])).toEqual([
      [['a1'], 'monts'],
      [['a2'], undefined],
    ])
    // One column of that name: the second group is not lost, it goes with the other groups.
    const row = programmeRow(twins, ['A'])
    expect(row.cells[0].groupIds).toEqual(['a1'])
    expect(row.others).toEqual([{ id: 'a2', name: 'A', routeSlug: undefined }])
  })

  it('names each route once, sorted', () => {
    expect(
      programmeRouteSlugs([
        ride([{ name: 'A', routeSlug: 'monts', sortOrder: 0 }]),
        ride([
          { name: 'A', routeSlug: 'lac', sortOrder: 0 },
          { name: 'B', routeSlug: 'monts', sortOrder: 1 },
          { name: 'C', sortOrder: 2 },
        ]),
      ])
    ).toEqual(['lac', 'monts'])
  })
})

describe('the figures of the table (WEB-254)', () => {
  it('gives the template’s speeds in the order of the columns', () => {
    const template = {
      groups: [
        { name: 'B', sortOrder: 1 },
        { name: 'A', sortOrder: 0, averageSpeed: 28 },
      ],
    } as never
    expect(programmeColumns(template)).toEqual(['A', 'B'])
    expect(programmeColumnSpeeds(template)).toEqual([28, undefined])
  })

  it('carries a route’s figures once for a shared cell, and those of the other groups', () => {
    const figures = { routeSlug: 'monts', distance: 80000, elevationGain: 0 }
    const groups = [
      { name: 'A', sortOrder: 0, ...figures },
      { name: 'B', sortOrder: 1, ...figures },
      { name: 'Découverte', sortOrder: 2, averageSpeed: 20, ...figures },
    ]
    const row = programmeRow(ride(groups), ['A', 'B'])
    expect(row.cells).toHaveLength(1)
    expect(row.cells[0]).toMatchObject({ distance: 80000, elevationGain: 0 })
    expect(row.others[0]).toMatchObject({ averageSpeed: 20, distance: 80000, elevationGain: 0 })
  })
})

describe('programmeRowState (WEB-254)', () => {
  const routes = new Map([
    ['monts', { deleted: false }],
    ['lac', { deleted: false }],
    ['perdu', { deleted: true }],
  ])
  const publishAt = '2026-02-24T17:00:00Z'
  const stateOf = (slugs: (string | undefined)[], over: object = {}, known = routes) =>
    programmeRowState(
      {
        ...ride(slugs.map((routeSlug, i) => ({ name: `${i}`, routeSlug, sortOrder: i }))),
        status: 'DRAFT',
        finished: false,
        permissions: { canEdit: true },
        ...over,
      } as unknown as RideDto,
      known
    )
  const full = ['monts', 'lac']
  const partial = ['monts', undefined, undefined]

  it.each([
    ['a draft', {}, 2, true],
    ['a scheduled draft', { publishAt }, 2, false],
    ['a published ride', { status: 'PUBLISHED' }, 2, false],
    ['a cancelled ride', { status: 'CANCELLED' }, 0, false],
    ['a ride already gone', { finished: true }, 0, false],
    ['a draft the reader may not edit', { permissions: { canEdit: false } }, 2, false],
  ])('%s', (_case, over, missingRoutes, ready) => {
    expect(stateOf(partial, over)).toEqual({ missingRoutes, ready: false })
    expect(stateOf(full, over)).toEqual({ missingRoutes: 0, ready })
  })

  it('is not ready without a group, nor on a deleted or unread route, and counts neither', () => {
    const silent = { missingRoutes: 0, ready: false }
    expect(stateOf([])).toEqual(silent)
    expect(stateOf(['monts', 'perdu'])).toEqual(silent)
    expect(stateOf(full, {}, new Map())).toEqual(silent)
  })
})

describe('programmePublication (WEB-410)', () => {
  const ZONE = 'Europe/Paris'
  const NOW = new Date('2026-03-01T00:00:00Z')
  const groups = (...times: (string | undefined)[]) =>
    times.map((time, i) => ({
      id: `g${i}`,
      name: `${i}`,
      sortOrder: i,
      time,
      routeUnavailable: false,
      leaderUnavailable: false,
    }))
  const rule = (daysBefore: number, time: string) => ({ daysBefore, time })
  const plan = (date: string, days: number, time: string, ...times: (string | undefined)[]) =>
    programmePublication(date, groups(...times), rule(days, time), ZONE, NOW)

  it('counts the days back from the date, at the wall time', () => {
    expect(plan('2026-03-15T08:00:00', 5, '18:00')).toEqual({
      at: '2026-03-10T18:00:00',
      state: 'scheduled',
    })
    // The clocks move on 29 March: the hour does not.
    expect(plan('2026-04-01T08:00:00', 5, '18:00').at).toBe('2026-03-27T18:00:00')
  })

  it('says when the publication is already past, with no tolerance', () => {
    const at = (now: string) =>
      programmePublication('2026-03-15T08:00:00', [], rule(5, '18:00'), ZONE, new Date(now)).state
    expect(at('2026-03-10T17:00:00Z')).toBe('past')
    expect(at('2026-03-10T16:59:59Z')).toBe('scheduled')
  })

  it('says when the publication would not be before the first departure', () => {
    expect(plan('2026-03-15T08:00:00', 0, '20:00').state).toBe('afterStart')
    expect(plan('2026-03-15T18:30:00', 0, '12:00').state).toBe('scheduled')
    expect(plan('2026-03-15T18:30:00', 0, '18:30').state).toBe('afterStart')
    // A group leaving before the ride's time, then one of the next day only.
    expect(plan('2026-03-15T08:00:00', 0, '07:45', '07:30', undefined).state).toBe('afterStart')
    expect(plan('2026-03-15T23:00:00', 0, '23:30', '00:30').state).toBe('scheduled')
  })
})
