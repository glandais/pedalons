import { describe, expect, it } from 'vitest'
import type { GroupRequest, RideRequest } from '@/api/dto'
import { defaultMedia } from '@/lib/apiUtils'
import { autosaveSignature, carryGroupIds, invalidFields, namedGroups } from './rideAutosave'

const g = (name: string, id?: string): GroupRequest => ({ name, id })

describe('namedGroups', () => {
  it('drops the groups without a name, as the previous form did', () => {
    expect(namedGroups([g('A'), g('  '), g('B')]).map((x) => x.name)).toEqual(['A', 'B'])
  })
})

describe('autosaveSignature', () => {
  const ride = (groups: GroupRequest[]) => ({ name: 'Sortie', groups }) as unknown as RideRequest

  it('does not change when the server hands ids back', () => {
    expect(autosaveSignature(ride([g('A'), g('B')]))).toBe(
      autosaveSignature(ride([g('A', 'a1'), g('B', 'b1')]))
    )
  })

  it('does not see a group without a name, which is not sent', () => {
    expect(autosaveSignature(ride([g('A'), g('')]))).toBe(autosaveSignature(ride([g('A')])))
  })

  it('changes with any field', () => {
    expect(autosaveSignature(ride([g('A')]))).not.toBe(autosaveSignature(ride([g('A2')])))
  })
})

describe('carryGroupIds', () => {
  it('gives each created group the id found at its position in the list sent', () => {
    const ids = carryGroupIds([g('A'), g('B')], [{ id: 'a1' }, { id: 'b1' }], [g('A'), g('B')])
    expect([...ids]).toEqual([
      [0, 'a1'],
      [1, 'b1'],
    ])
  })

  it('counts the positions of the list sent, after the empty name was filtered out', () => {
    // The form holds A, an empty line, then B: B is the second group sent, the third of the form
    const form = [g('A'), g(''), g('B')]
    const ids = carryGroupIds([g('A'), g('B')], [{ id: 'a1' }, { id: 'b1' }], form)
    expect(ids.get(0)).toBe('a1')
    expect(ids.has(1)).toBe(false)
    expect(ids.get(2)).toBe('b1')
  })

  it('leaves the groups that already had an id', () => {
    const ids = carryGroupIds(
      [g('A', 'a1'), g('B')],
      [{ id: 'a1' }, { id: 'b1' }],
      [g('A', 'a1'), g('B')]
    )
    expect([...ids]).toEqual([[1, 'b1']])
  })

  it('looks a group up by name when the form moved on while the save was in flight', () => {
    // A group was added in front meanwhile: positions no longer match, names still do
    const ids = carryGroupIds(
      [g('A'), g('B')],
      [{ id: 'a1' }, { id: 'b1' }],
      [g('Z'), g('A'), g('B')]
    )
    expect(ids.get(1)).toBe('a1')
    expect(ids.get(2)).toBe('b1')
    expect(ids.has(0)).toBe(false)
  })

  it('gives nothing to a group renamed meanwhile, which the next save will settle', () => {
    const ids = carryGroupIds([g('A')], [{ id: 'a1' }], [g('A bis')])
    expect(ids.size).toBe(0)
  })

  it('never gives one id twice to two groups of the same name', () => {
    const ids = carryGroupIds(
      [g('Groupe'), g('Groupe')],
      [{ id: 'x' }, { id: 'y' }],
      [g('Groupe'), g('Groupe')]
    )
    expect([...ids.values()].sort()).toEqual(['x', 'y'])
  })
})

describe('invalidFields (WEB-268)', () => {
  it('names the fields the form refuses, in the order of the sheet', () => {
    const fields = invalidFields({ name: '', groups: [] } as unknown as RideRequest)
    expect(fields).toContain('name')
    expect(fields.indexOf('name')).toBeLessThan(fields.indexOf('dateTime'))
  })

  it('does not say a name is missing when it is too long', () => {
    const fields = invalidFields({
      name: 'x'.repeat(300),
      dateTime: '2030-01-06T08:00:00',
      startPlaceId: 'p1',
      media: defaultMedia(),
      status: 'DRAFT',
      visibility: 'TEAM',
      groups: [{ name: 'Groupe 1' }],
    } as unknown as RideRequest)
    expect(fields).not.toContain('name')
    expect(fields).toContain('other')
  })

  it('is empty for a ride the form accepts', () => {
    expect(
      invalidFields({
        name: 'Sortie du dimanche',
        dateTime: '2030-01-06T08:00:00',
        startPlaceId: 'p1',
        media: defaultMedia(),
        status: 'DRAFT',
        visibility: 'TEAM',
        groups: [{ name: 'Groupe 1' }],
      } as unknown as RideRequest)
    ).toEqual([])
  })
})
