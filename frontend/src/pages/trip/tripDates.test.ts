import { describe, expect, it } from 'vitest'
import {
  dateOrder,
  daysBetweenWallTimes,
  departureDiffers,
  departureOfStages,
  moveDeparture,
  stageDateFindings,
  swapStages,
} from './tripDates'

const PARIS = 'Europe/Paris'
const TOKYO = 'Asia/Tokyo'

const stage = (dateTime: string, id = dateTime) => ({ id, dateTime })
const paris = (count: number) => Array.from({ length: count }, () => PARIS)
const dates = (stages: { dateTime: string }[]) => stages.map((s) => s.dateTime)

/** The thirteen cases of the plan (§5.4), in its order and numbers: the app takes them as they are. */
describe('the dates of a trip', () => {
  const three = [
    stage('2027-06-12T08:00:00', 'a'),
    stage('2027-06-13T09:30:00', 'b'),
    stage('2027-06-14T07:15:00', 'c'),
  ]

  it('1. a departure three days earlier: every stage three days earlier, at its own hour', () => {
    const moved = moveDeparture(three, paris(3), PARIS, '2027-06-09T08:00:00')
    expect(moved.days).toBe(-3)
    expect(dates(moved.stages)).toEqual([
      '2027-06-09T08:00:00',
      '2027-06-10T09:30:00',
      '2027-06-11T07:15:00',
    ])
  })

  it('2. a move over a clock change: the wall times do not move', () => {
    // France leaves summer time on 31 October 2027.
    const moved = moveDeparture(
      [stage('2027-10-30T08:00:00'), stage('2027-10-31T08:00:00')],
      paris(2),
      PARIS,
      '2027-11-06T08:00:00'
    )
    expect(moved.days).toBe(7)
    expect(dates(moved.stages)).toEqual(['2027-11-06T08:00:00', '2027-11-07T08:00:00'])
  })

  it('3. the hour of the departure alone: only the first stage changes', () => {
    const moved = moveDeparture(three, paris(3), PARIS, '2027-06-12T06:30:00')
    expect(moved.days).toBe(0)
    expect(dates(moved.stages)).toEqual([
      '2027-06-12T06:30:00',
      '2027-06-13T09:30:00',
      '2027-06-14T07:15:00',
    ])
  })

  it('4. a trip without stages: its date is its own', () => {
    expect(moveDeparture([], [], PARIS, '2027-06-20T08:00:00')).toEqual({ stages: [], days: 0 })
    expect(departureOfStages([], [], PARIS)).toBeUndefined()
    expect(departureDiffers('2027-06-20T08:00:00', [], [], PARIS)).toBe(false)
  })

  it('5. a move leaves the stages it was given untouched, for « Annuler »', () => {
    const before = structuredClone(three)
    moveDeparture(three, paris(3), PARIS, '2027-07-01T05:00:00')
    expect(three).toEqual(before)
  })

  it('6. stage 2 dated before stage 1: said on stage 2, not on stage 1', () => {
    expect(
      stageDateFindings([stage('2027-06-13T08:00:00'), stage('2027-06-12T08:00:00')], paris(2))
    ).toEqual([undefined, { kind: 'before-previous' }])
  })

  it('7. two stages the same day, in order: the same day, not the order', () => {
    expect(
      stageDateFindings([stage('2027-06-12T08:00:00'), stage('2027-06-12T18:00:00')], paris(2))
    ).toEqual([undefined, { kind: 'same-day' }])
  })

  it('8. a stage on Monday, the next one on Thursday: two days without a stage', () => {
    expect(
      stageDateFindings([stage('2027-06-14T18:00:00'), stage('2027-06-17T06:00:00')], paris(2))
    ).toEqual([undefined, { kind: 'gap', days: 2 }])
  })

  it('9. Tokyo at 08:00 then Paris at 07:00 the same day: in order, the same calendar day', () => {
    const stages = [stage('2027-06-12T08:00:00'), stage('2027-06-12T07:00:00')]
    expect(stageDateFindings(stages, [TOKYO, PARIS])).toEqual([undefined, { kind: 'same-day' }])
  })

  it('10. a trip recorded on Monday whose first stage is on Saturday: the departure differs', () => {
    const stages = [stage('2026-12-12T08:00:00'), stage('2026-12-13T08:00:00')]
    expect(departureDiffers('2026-12-14T08:00:00', stages, paris(2), PARIS)).toBe(true)
    expect(departureDiffers('2026-12-12T08:00:00', stages, paris(2), PARIS)).toBe(false)
  })

  it('11. sorted by date: positions of whole stages, two at the same minute keep their order', () => {
    const stages = [
      stage('2027-06-14T08:00:00', 'c'),
      stage('2027-06-12T08:00:00', 'a1'),
      stage('2027-06-13T08:00:00', 'b'),
      stage('2027-06-12T08:00:00', 'a2'),
    ]
    expect(dateOrder(stages, paris(4)).map((index) => stages[index]!.id)).toEqual([
      'a1',
      'a2',
      'b',
      'c',
    ])
  })

  it('12. the departure is the earliest stage’s, in the zone of the first of the list', () => {
    const stages = [
      stage('2027-06-13T08:00:00'),
      stage('2027-06-12T08:00:00'),
      stage('2027-06-14T08:00:00'),
    ]
    expect(departureOfStages(stages, [PARIS, TOKYO, PARIS], PARIS)).toBe('2027-06-12T01:00:00')
  })

  it('13. two stages in order trade places: each takes the other’s date, nothing to say', () => {
    const swapped = swapStages(three, 0, 1)
    expect(swapped).toEqual([
      stage('2027-06-12T08:00:00', 'b'),
      stage('2027-06-13T09:30:00', 'a'),
      three[2],
    ])
    expect(stageDateFindings(swapped, paris(3))).toEqual([undefined, undefined, undefined])
  })
})

describe('moveDeparture, beyond the numbered cases', () => {
  it('moves the day and the hour at once', () => {
    const stages = [stage('2027-06-12T08:00:00'), stage('2027-06-13T09:00:00')]
    expect(dates(moveDeparture(stages, paris(2), PARIS, '2027-06-19T10:00:00').stages)).toEqual([
      '2027-06-19T10:00:00',
      '2027-06-20T09:00:00',
    ])
  })

  it('writes the new hour in the earliest stage’s own zone', () => {
    const stages = [stage('2027-06-13T08:00:00'), stage('2027-06-12T08:00:00')]
    const moved = moveDeparture(stages, [PARIS, TOKYO], PARIS, '2027-06-12T02:00:00')
    expect(dates(moved.stages)).toEqual(['2027-06-13T08:00:00', '2027-06-12T09:00:00'])
  })
})

it('counts calendar days, hours aside', () => {
  expect(daysBetweenWallTimes('2027-06-14T23:00:00', '2027-06-15T01:00')).toBe(1)
  expect(daysBetweenWallTimes('2027-10-30T08:00:00', '2027-11-01T08:00:00')).toBe(2)
  expect(daysBetweenWallTimes('2027-01-01T08:00:00', '2026-12-31T08:00:00')).toBe(-1)
})
