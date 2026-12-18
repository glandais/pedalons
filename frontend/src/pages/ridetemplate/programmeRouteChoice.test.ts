import { beforeAll, describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type { RideDto } from '@/api/dto'
import { createServerI18n } from '@/i18n'
import {
  programmeChoiceRefusal,
  programmeRouteRequest,
  proposalDistanceKm,
  proposalRouteRequest,
  proposalType,
} from './programmeRouteChoice'

let t: TFunction
beforeAll(async () => {
  t = (await createServerI18n('fr')).t as TFunction
})

const RIDE = {
  name: 'Sortie du dimanche #12',
  media: { markdown: 'Café au retour', assets: { images: [], attachments: [] } },
  dateTime: '2027-01-10T08:00:00Z',
  publishAt: '2027-01-04T08:00:00Z',
  timezone: 'Europe/Paris',
  status: 'DRAFT',
  visibility: 'PUBLIC',
  version: 7,
  startPlace: { id: 'p1' },
  endPlace: { id: 'p2' },
  permissions: { canEdit: true },
  groups: [
    { id: 'g1', name: 'A', routeSlug: 'monts', leader: { id: 'u1' }, averageSpeed: 28 },
    { id: 'g2', name: 'B', practice: 'GRAVEL', leader: { id: 'u2' }, maxParticipants: 12 },
    // The same name as the one above: only the id tells them apart.
    { id: 'g3', name: 'B' },
  ],
  tags: [{ id: 'tag1' }],
} as unknown as RideDto

describe('programmeRouteRequest (WEB-254)', () => {
  it('gives the route to that one group and keeps everything else', () => {
    const request = programmeRouteRequest(RIDE, 'g2', 'lac')!
    expect(request.groups.map((g) => [g.id, g.routeSlug])).toEqual([
      ['g1', 'monts'],
      ['g2', 'lac'],
      ['g3', undefined],
    ])
    expect(request.groups[0]).toMatchObject({ leaderId: 'u1', averageSpeed: 28 })
    expect(request.groups[1]).toMatchObject({
      leaderId: 'u2',
      practice: 'GRAVEL',
      maxParticipants: 12,
    })
    expect(request).toMatchObject({
      name: RIDE.name,
      media: RIDE.media,
      status: 'DRAFT',
      visibility: 'PUBLIC',
      startPlaceId: 'p1',
      endPlaceId: 'p2',
      dateTime: '2027-01-10T09:00:00',
      publishAt: '2027-01-04T09:00:00',
    })
  })

  it('sends the version read, and no tags (« unchanged »)', () => {
    const request = programmeRouteRequest(RIDE, 'g2', 'lac')!
    expect(request.expectedVersion).toBe(7)
    expect(JSON.parse(JSON.stringify(request))).not.toHaveProperty('tagIds')
  })

  it.each([
    ['notDraft', { status: 'PUBLISHED' }, 'g2'],
    ['notEditable', { permissions: { canEdit: false } }, 'g2'],
    ['groupGone', {}, 'g9'],
    ['hasRoute', {}, 'g1'],
  ] as const)('sends nothing: %s', (reason, over, groupId) => {
    const ride = { ...RIDE, ...over } as unknown as RideDto
    expect(programmeChoiceRefusal(ride, groupId)).toBe(reason)
    expect(programmeRouteRequest(ride, groupId, 'lac')).toBeUndefined()
  })
})

describe('programmeRouteRequest for a route made from a proposal (WEB-254, lot 3)', () => {
  it('marks it as made for the ride, and only then', () => {
    expect(programmeRouteRequest(RIDE, 'g3', 'boucle', true)).toMatchObject({
      createdRouteSlugs: ['boucle'],
    })
    expect(programmeRouteRequest(RIDE, 'g3', 'lac')).not.toHaveProperty('createdRouteSlugs')
  })
})

describe('proposalType', () => {
  it('is road by default, then road before gravel, and nothing for MTB alone', () => {
    expect(proposalType([])).toBe('ROAD')
    expect(proposalType(['GRAVEL'])).toBe('GRAVEL')
    expect(proposalType(['GRAVEL', 'ROAD'])).toBe('ROAD')
    expect(proposalType(['MTB', 'GRAVEL'])).toBe('GRAVEL')
    expect(proposalType(['MTB'])).toBeUndefined()
  })
})

describe('proposalDistanceKm', () => {
  it('is the server default for « Toutes », else the wanted distance within the bounds', () => {
    expect(proposalDistanceKm(undefined)).toBe(50)
    expect(proposalDistanceKm(80_000)).toBe(80)
    expect(proposalDistanceKm(96_560.64)).toBe(97)
    expect(proposalDistanceKm(3_000)).toBe(10)
    expect(proposalDistanceKm(400_000)).toBe(200)
  })
})

describe('proposalRouteRequest', () => {
  const TEAM = {
    allowedContentVisibilities: { route: ['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'] },
    defaultContentVisibility: 'TEAM',
  } as never
  // (45.7, 4.8) then (45.71, 4.81), precision 6, latitude first
  const route = { polyline: '_yhdvA__~cH_pR_pR' }
  const base = { groupId: 'g2', team: TEAM, route, dateLabel: '10 janv.', language: 'fr' }

  it('names it after the ride and the group, takes the group’s practice and the loop’s points', () => {
    expect(proposalRouteRequest({ ...base, ride: RIDE, type: 'ROAD', t })).toMatchObject({
      name: 'Sortie du dimanche #12 – B',
      surfaceType: 'GRAVEL',
      visibility: 'PUBLIC_UNLISTED',
      excludedFromGenerator: false,
      points: [
        { lat: 45.7, lng: 4.8 },
        { lat: 45.71, lng: 4.81 },
      ],
    })
  })

  it('without a practice, the loop’s type; a team ride keeps its routes to the team', () => {
    const ride = { ...RIDE, visibility: 'TEAM' } as RideDto
    expect(proposalRouteRequest({ ...base, ride, groupId: 'g3', type: 'GRAVEL', t })).toMatchObject(
      { name: 'Sortie du dimanche #12 – B', surfaceType: 'GRAVEL', visibility: 'TEAM' }
    )
    expect(
      proposalRouteRequest({ ...base, ride, groupId: 'g3', type: 'ROAD', t }).surfaceType
    ).toBe('ROAD')
  })

  it('an untitled ride is named by its date', () => {
    const ride = { ...RIDE, name: '' } as RideDto
    expect(proposalRouteRequest({ ...base, ride, type: 'ROAD', t }).name).toContain('10 janv.')
  })
})
