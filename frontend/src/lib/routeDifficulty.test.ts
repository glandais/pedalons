import { describe, expect, it } from 'vitest'
import { MAP_PALETTE } from './mapColors.generated'
import { difficultyColor } from './mapPalette'
import {
  DIFFICULTY_EASY_AT,
  difficultyOf,
  equivalentGrade,
  pointDifficulties,
  smoothedGrades,
  speedAt,
} from './routeDifficulty'

const kmh = (v: number) => v * 3.6

describe('speedAt', () => {
  it('gives the orders of magnitude of a 200 W rider alone', () => {
    expect(kmh(speedAt(0))).toBeCloseTo(34.1, 0)
    expect(kmh(speedAt(0.05))).toBeCloseTo(14.6, 0)
    expect(kmh(speedAt(0.08))).toBeCloseTo(9.9, 0)
    expect(kmh(speedAt(-0.03))).toBeCloseTo(49.3, 0)
  })

  it('slows in a head wind, speeds up with a tail wind, slows a little across', () => {
    expect(kmh(speedAt(0, 5))).toBeCloseTo(23.9, 0)
    expect(kmh(speedAt(0, -5))).toBeCloseTo(46.3, 0)
    expect(kmh(speedAt(0, 0, 5))).toBeCloseTo(32.7, 0)
  })
})

describe('equivalentGrade', () => {
  it('inverts the calm speed', () => {
    for (const grade of [-0.03, 0, 0.03, 0.08]) {
      expect(equivalentGrade(speedAt(grade))).toBeCloseTo(grade * 100, 1)
    }
  })
})

describe('difficultyOf', () => {
  const wind = (alignment: number, speed: number) => ({ alignment, speed })

  it('makes a climb easier with the wind behind and a flat road a climb into it', () => {
    expect(difficultyOf(0.05, undefined)).toBeCloseTo(5, 1)
    expect(difficultyOf(0.05, wind(1, 24))).toBeLessThan(5)
    expect(difficultyOf(0, wind(-1, 24))).toBeGreaterThan(1.5)
    expect(difficultyOf(0, wind(1, 24))).toBeLessThan(-1.5)
  })

  it('weakens the forecast wind to the rider’s height', () => {
    // 24 km/h at 10 m is 5 m/s at the rider: the flat road into it rides like about 2 %
    expect(difficultyOf(0, wind(-1, 24))).toBeCloseTo(2.1, 0)
  })
})

describe('difficultyColor', () => {
  const light = MAP_PALETTE.light
  const color = (grade: number) => difficultyColor(light, grade, DIFFICULTY_EASY_AT)

  it('wears the grade palette’s own colour on its stops', () => {
    for (const stop of light.slope.stops) expect(color(stop.grade)).toBe(stop.color)
    expect(color(30)).toBe(light.slope.stops.at(-1)?.color)
  })

  it('mixes between two stops, by half percents', () => {
    expect(color(2)).not.toBe(color(0))
    expect(color(2)).not.toBe(color(4))
    expect(color(2.1)).toBe(color(2))
  })

  it('turns to the wind’s tail colour below zero, full at the easy bound', () => {
    expect(color(DIFFICULTY_EASY_AT)).toBe(light.wind.TAIL)
    expect(color(-10)).toBe(light.wind.TAIL)
    expect(color(-1.5)).not.toBe(color(0))
  })
})

describe('smoothedGrades', () => {
  it('reads the grade over the window, not between two noisy points', () => {
    // 1 km at 5 %, a point every 10 m, one altitude 3 m off in the middle
    const coordinates = Array.from({ length: 101 }, (_, i) => [
      0,
      i * 0.0001,
      i * 0.5 + (i === 50 ? 3 : 0),
      i * 10,
    ])
    const [grades] = smoothedGrades([{ line: { type: 'LineString', coordinates } }])
    expect(grades[49]).toBeCloseTo(0.05, 1)
    expect(grades[50]).toBeCloseTo(0.05, 1)
  })
})

describe('pointDifficulties', () => {
  // 1 km at 5 %, a point every 100 m
  const coordinates = Array.from({ length: 11 }, (_, i) => [0, i * 0.001, i * 5, i * 100])
  const tracks = [{ line: { type: 'LineString' as const, coordinates } }]

  it('reads the grade and the wind of each point together', () => {
    const wind = { alignment: -1, speed: 24 }
    const [values] = pointDifficulties(tracks, [coordinates.map(() => wind)])
    const [grades] = smoothedGrades(tracks)
    values.forEach((value, i) => expect(value).toBe(difficultyOf(grades[i]!, wind)))
  })

  it('knows nothing where the wind is unknown, rather than pass the grade for it', () => {
    const wind = { alignment: 1, speed: 24 }
    const [values] = pointDifficulties(tracks, [
      coordinates.map((_, i) => (i < 5 ? wind : undefined)),
    ])
    expect(values.map((value) => value !== undefined)).toEqual(coordinates.map((_, i) => i < 5))
  })
})
