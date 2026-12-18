import { describe, expect, it } from 'vitest'
import type { RideDto } from '@/api/dto'
import { programmeChoiceRefusal, programmeRouteRequest } from './programmeRouteChoice'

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
