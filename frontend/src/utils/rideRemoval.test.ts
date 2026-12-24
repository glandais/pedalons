import { describe, expect, it } from 'vitest'
import type { RideDto } from '@/api/dto'
import { peopleToWarn } from './rideRemoval'

const NOW = Date.parse('2026-12-24T08:30:00Z')

const ride = (over: object): RideDto =>
  ({
    status: 'PUBLISHED',
    deleted: false,
    dateTime: '2026-12-24T09:00:00Z',
    groups: [],
    groupSummaries: [
      { countParticipants: 2, startAt: '2026-12-24T09:00:00Z' },
      { countParticipants: 1, startAt: '2026-12-24T10:00:00Z' },
    ],
    ...over,
  }) as unknown as RideDto

describe('peopleToWarn (NOTIF-32)', () => {
  it('sums the groups of a list row or of a detail', () => {
    expect(peopleToWarn(ride({}), NOW)).toBe(3)
    const groups = [{ countParticipants: 4, startAt: '2026-12-24T09:00:00Z' }]
    expect(peopleToWarn(ride({ groups, groupSummaries: [] }), NOW)).toBe(4)
  })

  it.each([
    { status: 'DRAFT' },
    { status: 'CANCELLED' },
    { deleted: true },
    { groupSummaries: [{ countParticipants: 2, startAt: '2026-12-24T08:00:00Z' }] },
  ])('is zero for %j', (over) => {
    expect(peopleToWarn(ride(over), NOW)).toBe(0)
  })

  it("counts only the groups that have not left, whatever the ride's own time (API-343)", () => {
    const at = (startAt: string, countParticipants: number) => ({ countParticipants, startAt })
    const groupSummaries = [at('2026-12-24T08:00:00Z', 2), at('2026-12-24T10:00:00Z', 5)]
    expect(peopleToWarn(ride({ dateTime: '2026-12-24T08:00:00Z', groupSummaries }), NOW)).toBe(5)
    expect(peopleToWarn(ride({ groupSummaries }), Date.parse('2026-12-24T10:00:00Z'))).toBe(0)
  })
})
