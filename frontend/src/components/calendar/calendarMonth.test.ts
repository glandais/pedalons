import { describe, expect, it } from 'vitest'
import type { CalendarEventDto } from '@/api/dto'
import {
  firstEventMonth,
  lookaheadEnd,
  monthBounds,
  overlaps,
  tripDays,
  tripsFirst,
} from './calendarMonth'

const ev = (start: string, end?: string) => ({ id: start, start, end }) as CalendarEventDto

describe('calendarMonth', () => {
  it('bounds the month from its first midnight in the zone', () => {
    const { start, end } = monthBounds('2026-11-12', 'Europe/Paris')
    expect(start.toISOString()).toBe('2026-10-31T23:00:00.000Z')
    expect(end.toISOString()).toBe('2026-11-30T23:00:00.000Z')
  })

  it('an event shows in the month it begins in, or the one it runs into', () => {
    const { start, end } = monthBounds('2026-11-12', 'UTC')
    expect(overlaps(ev('2026-11-30T20:00:00Z'), start, end)).toBe(true)
    expect(overlaps(ev('2026-10-31T20:00:00Z', '2026-11-02T10:00:00Z'), start, end)).toBe(true)
    expect(overlaps(ev('2026-12-01T08:00:00Z'), start, end)).toBe(false)
  })

  it('finds the first month after, within the look-ahead, as the calendar’s date', () => {
    const events = [
      ev('2027-02-03T08:00:00Z'),
      ev('2027-01-20T08:00:00Z'),
      ev('2026-10-01T08:00:00Z'),
    ]
    const after = new Date('2026-12-01T00:00:00Z')
    expect(firstEventMonth(events, after, new Date('2027-06-01T00:00:00Z'), 'UTC')).toBe(
      '2027-01-01'
    )
    expect(firstEventMonth(events, after, new Date('2027-01-01T00:00:00Z'), 'UTC')).toBeNull()
  })

  it('ends the look-ahead on a first midnight, even from December and across summer time', () => {
    // December 2026 in Paris: 31 December 23:00Z + 6 months in UTC used to give 1 July 23:00Z.
    const december = monthBounds('2026-12-01', 'Europe/Paris')
    expect(lookaheadEnd(december.start, 'Europe/Paris').toISOString()).toBe(
      '2027-06-30T22:00:00.000Z'
    )
    const august = monthBounds('2026-08-01', 'Europe/Paris')
    expect(lookaheadEnd(august.start, 'Europe/Paris').toISOString()).toBe(
      '2027-02-28T23:00:00.000Z'
    )
  })

  // docs/LEDGER_*.md API-18
  it('gives a trip whole days in the reader’s zone, its last one included', () => {
    const trip = ev('2026-11-10T07:00:00Z', '2026-11-12T16:00:00Z')
    const days = { start: '2026-11-10 00:00:00', end: '2026-11-13 00:00:00' }
    expect(tripDays(trip, 'Europe/Paris')).toEqual(days)
    // Over at midnight in Paris: the 12th is the last day, not the 13th.
    expect(tripDays(ev('2026-11-10T07:00:00Z', '2026-11-12T23:00:00Z'), 'Europe/Paris')).toEqual(
      days
    )
    // Without stages it lasts three hours: one whole day.
    expect(tripDays(ev('2026-11-10T07:00:00Z', '2026-11-10T10:00:00Z'), 'Europe/Paris')).toEqual({
      start: '2026-11-10 00:00:00',
      end: '2026-11-11 00:00:00',
    })
  })

  it('cuts a trip to the day view’s day, only when it runs on it', () => {
    const trip = ev('2026-11-10T07:00:00Z', '2026-11-12T16:00:00Z')
    expect(tripDays(trip, 'Europe/Paris', '2026-11-11')).toEqual({
      start: '2026-11-11 00:00:00',
      end: '2026-11-12 00:00:00',
    })
    expect(tripDays(trip, 'Europe/Paris', '2026-11-20').start).toBe('2026-11-10 00:00:00')
  })

  it('puts the trips ahead, the rest in its order', () => {
    const typed = (id: string, type: CalendarEventDto['type']) => ({ id, type }) as CalendarEventDto
    const events = [typed('r', 'RIDE'), typed('s', 'TRIP_STAGE'), typed('t', 'TRIP')]
    expect(tripsFirst(events).map((e) => e.id)).toEqual(['t', 'r', 's'])
    const trip = (start: string, end: string) => ({
      ...ev(start, end),
      id: end,
      type: 'TRIP' as const,
    })
    const short = trip('2026-11-10T07:00:00Z', '2026-11-10T10:00:00Z')
    const long = trip('2026-11-10T07:00:00Z', '2026-11-12T16:00:00Z')
    expect(tripsFirst([short, long]).map((e) => e.id)).toEqual([long.id, short.id])
  })
})
