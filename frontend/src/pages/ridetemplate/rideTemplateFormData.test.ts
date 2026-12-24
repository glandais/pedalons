import { describe, expect, it } from 'vitest'
import type { RideTemplateDto } from '@/api/dto'
import { templateSaveRequest, templateToRequest } from './rideTemplateFormData'

const group = (over: object) => ({
  id: 'g1',
  name: 'A',
  sortOrder: 0,
  routeUnavailable: false,
  leaderUnavailable: false,
  ...over,
})
const templateWith = (over: object) =>
  ({
    name: 'Social',
    markdown: '',
    visibility: 'TEAM',
    status: 'PUBLISHED',
    tags: [],
    groups: [group(over)],
  }) as unknown as RideTemplateDto
const LEA = { id: 'u1', displayName: 'Léa' }
const ON = { enableGroupLeader: true }

const save = (template: RideTemplateDto, over: object = {}, team = ON) => {
  const values = templateToRequest(template)
  return templateSaveRequest(
    { ...values, groups: values.groups.map((g) => ({ ...g, ...over })) },
    template,
    team
  ).groups[0]
}

describe('templateSaveRequest (API-339)', () => {
  const linked = templateWith({ routeSlug: 'monts', leader: LEA })

  it('sends the stored links back untouched, and nothing to clear', () => {
    expect(save(linked)).toMatchObject({ id: 'g1', routeSlug: 'monts', leaderId: 'u1' })
    expect(save(linked).clearRoute).toBeUndefined()
    expect(save(linked).clearLeader).toBeUndefined()
  })

  it('sends a changed value as it is', () => {
    const sent = save(linked, { routeSlug: 'lac', leaderId: 'u2' })
    expect(sent).toMatchObject({ routeSlug: 'lac', leaderId: 'u2' })
    expect(sent.clearRoute).toBeUndefined()
  })

  it('says a field was emptied', () => {
    const sent = save(linked, { routeSlug: undefined, leaderId: undefined })
    expect(sent).toMatchObject({ clearRoute: true, clearLeader: true })
  })

  it('clears what can no longer be used', () => {
    const lost = templateWith({ routeUnavailable: true, leaderUnavailable: true })
    expect(save(lost)).toMatchObject({ clearRoute: true, clearLeader: true })
  })

  it('clears nothing on a new group', () => {
    const sent = save(linked, { id: undefined, routeSlug: undefined, leaderId: undefined })
    expect(sent.clearRoute).toBeUndefined()
    expect(sent.clearLeader).toBeUndefined()
  })

  it('sends neither captain field in a team without capitaines', () => {
    const lost = templateWith({ leaderUnavailable: true })
    const sent = save(lost, {}, { enableGroupLeader: false })
    expect(sent.leaderId).toBeUndefined()
    expect(sent.clearLeader).toBeUndefined()
  })
})
