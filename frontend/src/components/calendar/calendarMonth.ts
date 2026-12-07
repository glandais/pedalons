import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import type { CalendarEventDto } from '@/api/dto'

dayjs.extend(utc)
dayjs.extend(timezone)

/**
 * How many months ahead « Aller au prochain mois avec une sortie » looks — six, as the app
 * (`kCalendarLookaheadMonths`): past that, the answer no longer interests anyone.
 */
export const LOOKAHEAD_MONTHS = 6

/** The month `date` (a calendar date, `YYYY-MM-DD`) falls in, from its first midnight in `tz`. */
export function monthBounds(date: string, tz: string): { start: Date; end: Date } {
  const first = dayjs.utc(date).startOf('month').format('YYYY-MM-DD')
  const start = dayjs.tz(first, tz)
  return { start: start.toDate(), end: start.add(1, 'month').toDate() }
}

/**
 * The end of the look-ahead after the month that begins at `monthStart` (its first midnight in
 * `tz`): the first midnight, in `tz`, of the month `LOOKAHEAD_MONTHS` after the next one.
 */
export function lookaheadEnd(monthStart: Date, tz: string): Date {
  // Through the calendar date: `add` on a zoned dayjs keeps the start's offset across a DST change.
  const first = dayjs(monthStart)
    .tz(tz)
    .add(LOOKAHEAD_MONTHS + 1, 'month')
    .format('YYYY-MM-01')
  return dayjs.tz(first, tz).toDate()
}

/** Whether `event` shows in `[start, end)`: it begins before the end and is not over before the start. */
export function overlaps(event: CalendarEventDto, start: Date, end: Date): boolean {
  const from = new Date(event.start).getTime()
  const to = new Date(event.end ?? event.start).getTime()
  return from < end.getTime() && to >= start.getTime()
}

/**
 * The first month, after `after`, holding an event that starts before `until` — its first day,
 * `YYYY-MM-DD`, in `tz`, the shape the calendar's `date` takes. Null when there is none.
 */
export function firstEventMonth(
  events: CalendarEventDto[],
  after: Date,
  until: Date,
  tz: string
): string | null {
  let first: CalendarEventDto | null = null
  for (const event of events) {
    const at = new Date(event.start).getTime()
    if (at < after.getTime() || at >= until.getTime()) continue
    if (!first || at < new Date(first.start).getTime()) first = event
  }
  return first ? dayjs(first.start).tz(tz).format('YYYY-MM-01') : null
}

/**
 * The events with the trips ahead of the rest, by start then the longest first: the month grid gives its rows in the order it is
 * handed the events, and a trip's bar reads as one line only on the same row all along.
 */
export function tripsFirst(events: CalendarEventDto[]): CalendarEventDto[] {
  return [
    ...events
      .filter((event) => event.type === 'TRIP')
      .sort(
        (a, b) =>
          +new Date(a.start) - +new Date(b.start) ||
          +new Date(b.end ?? b.start) - +new Date(a.end ?? a.start)
      ),
    ...events.filter((event) => event.type !== 'TRIP'),
  ]
}

/**
 * The whole days a trip takes in the grid, in the reader's zone `tz`: from the midnight of its first
 * day to the one after its last (docs/LEDGER_*.md API-18) — the bounds `@mantine/schedule` reads as
 * « all day », one day or several.
 *
 * `onlyDay` is the day view's date: that view lists an event on the day it starts and no other, so
 * the trip is cut to the day shown when it runs on it.
 */
export function tripDays(
  event: Pick<CalendarEventDto, 'start' | 'end'>,
  tz: string,
  onlyDay?: string
): { start: string; end: string } {
  const first = dayjs(event.start).tz(tz).format('YYYY-MM-DD')
  // An end on the stroke of midnight is the day before's: the last millisecond the trip runs.
  const lastInstant = Math.max(+new Date(event.end ?? event.start) - 1, +new Date(event.start))
  const last = dayjs(lastInstant).tz(tz).format('YYYY-MM-DD')
  const cut = onlyDay ? dayjs.utc(onlyDay).format('YYYY-MM-DD') : undefined
  const inside = cut !== undefined && cut >= first && cut <= last
  const from = inside ? cut : first
  const to = inside ? cut : last
  return {
    start: `${from} 00:00:00`,
    end: `${dayjs.utc(to).add(1, 'day').format('YYYY-MM-DD')} 00:00:00`,
  }
}
