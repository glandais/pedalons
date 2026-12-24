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
    groupSummaries: [{ countParticipants: 2 }, { countParticipants: 1 }],
    ...over,
  }) as unknown as RideDto

describe('peopleToWarn (NOTIF-32)', () => {
  it('sums the groups of a list row or of a detail', () => {
    expect(peopleToWarn(ride({}), NOW)).toBe(3)
    expect(
      peopleToWarn(ride({ groups: [{ countParticipants: 4 }], groupSummaries: [] }), NOW)
    ).toBe(4)
  })

  it.each([
    { status: 'DRAFT' },
    { status: 'CANCELLED' },
    { deleted: true },
    { dateTime: '2026-12-24T08:00:00Z' },
  ])('is zero for %j', (over) => {
    expect(peopleToWarn(ride(over), NOW)).toBe(0)
  })

  it("reads the ride's own start, as the backend that sends the notification", () => {
    const at = (startAt: string) => [{ countParticipants: 2, startAt }]
    expect(peopleToWarn(ride({ groupSummaries: at('2026-12-24T08:00:00Z') }), NOW)).toBe(2)
    expect(
      peopleToWarn(
        ride({ dateTime: '2026-12-24T08:00:00Z', groupSummaries: at('2026-12-24T10:00:00Z') }),
        NOW
      )
    ).toBe(0)
  })
})
