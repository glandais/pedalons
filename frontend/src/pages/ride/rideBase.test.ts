import { describe, it, expect } from 'vitest'
import type { RideDto, RideTemplateDto } from '@/api/dto'
import {
  createRideSearch,
  dayChoices,
  defaultDayFor,
  nextSameWeekday,
  readCreateRideBase,
  readDateParam,
  rideCopyLeaders,
  rideCopyValues,
  rideToTemplateRequest,
  suggestTemplateName,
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
  it('carries no route nor captain and is published', () => {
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
    for (const g of request.groups) {
      expect(g).not.toHaveProperty('routeSlug')
      expect(g).not.toHaveProperty('leaderId')
      expect(g).not.toHaveProperty('id')
    }
    expect(request.groups[1].practice).toBe('MTB')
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
    const template = { id: 't1' } as RideTemplateDto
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
})
