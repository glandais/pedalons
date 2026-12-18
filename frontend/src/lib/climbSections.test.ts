import { describe, expect, it } from 'vitest'
import type { ClimbDto, TrackDto } from '@/api/dto'
import {
  CLIMB_FOCUS_MIN_MARGIN,
  climbFocusRange,
  climbPoints,
  climbRefs,
  climbSections,
  type ClimbRef,
  elevationAt,
  pointAt,
  roundGrade,
  steepRamps,
} from './climbSections'

const part = (startDistance: number, endDistance: number, grade: number) => ({
  startDistance,
  endDistance,
  grade,
  elevationGain: 0,
})
const climb = (
  S: number,
  E: number,
  parts: ReturnType<typeof part>[],
  averageGradient = 5
): ClimbDto => ({
  startDistance: S,
  endDistance: E,
  elevationGain: 0,
  averageGradient,
  maxGradient: 0,
  parts,
})
const label = (grade: number) => roundGrade(grade)

describe('climbSections', () => {
  it('T1: merges the short parts then the orphans', () => {
    const sections = climbSections(
      climb(10000, 12000, [
        part(10000, 10120, 4),
        part(10120, 10200, 6),
        part(10200, 10350, 8),
        part(10350, 11000, 7),
        part(11000, 11100, 10),
        part(11100, 11900, 6.5),
        part(11900, 12000, 3),
      ])
    )
    expect(sections.map((s) => [s.from, s.to])).toEqual([
      [10000, 10200],
      [10200, 11100],
      [11100, 12000],
    ])
    expect(sections[0].grade).toBeCloseTo(4.8)
    expect(sections[1].grade).toBeCloseTo(7.5)
    expect(sections[2].grade).toBeCloseTo(6.1111, 3)
    expect(sections.map((s) => label(s.grade))).toEqual([5, 8, 6])
  })

  it('T2: a short first part joins the long one', () => {
    const sections = climbSections(climb(0, 1000, [part(0, 100, 5), part(100, 1000, 7)]))
    expect(sections).toHaveLength(1)
    expect(sections[0].grade).toBeCloseTo(6.8)
    expect(label(sections[0].grade)).toBe(7)
  })

  it('T3: a long climb gets longer sections', () => {
    const parts = Array.from({ length: 33 }, (_, i) => part(i * 300, (i + 1) * 300, 7))
    parts.push(part(9900, 10000, 7))
    const sections = climbSections(climb(0, 10000, parts))
    expect(sections).toHaveLength(16)
    expect(sections[0]).toMatchObject({ from: 0, to: 600 })
    expect(sections[14]).toMatchObject({ from: 8400, to: 9000 })
    expect(sections[15]).toMatchObject({ from: 9000, to: 10000 })
    expect(sections.every((s) => label(s.grade) === 7)).toBe(true)
  })

  it('T4: no parts is one section on the average', () => {
    const sections = climbSections(climb(2000, 2800, [], 5.4))
    expect(sections).toEqual([{ from: 2000, to: 2800, grade: 5.4 }])
    expect(label(sections[0].grade)).toBe(5)
  })

  it('T5: parts are clipped to the climb', () => {
    const sections = climbSections(
      climb(1000, 1600, [part(900, 1100, 4), part(1100, 1600, 6), part(1600, 1700, 9)])
    )
    expect(sections).toHaveLength(1)
    expect(sections[0]).toMatchObject({ from: 1000, to: 1600 })
    expect(sections[0].grade).toBeCloseTo(5.6667, 3)
    expect(label(sections[0].grade)).toBe(6)
  })

  it('T6: rounding', () => {
    expect([7.5, 6.4999, -0.4, -2.5, 0.5].map(roundGrade)).toEqual([8, 6, 0, -2, 1])
    expect(Object.is(roundGrade(-0.4), 0)).toBe(true)
  })
})

describe('steepRamps', () => {
  const t1 = [
    { from: 10000, to: 10200, grade: 4.8 },
    { from: 10200, to: 11100, grade: 7.5 },
    { from: 11100, to: 12000, grade: 6.1111 },
  ]
  /** Points every 50 m from `from` to `to`, g by the start of each segment. */
  const grid = (from: number, to: number, g: (m: number) => number | undefined) => {
    const d: number[] = []
    for (let m = from; m <= to; m += 50) d.push(m)
    return { d, g: d.map(g) }
  }
  const r1 = (m: number): number | undefined => {
    if (m === 9950) return 15
    if (m < 10200) return 5
    if (m < 10500) return 7
    if (m === 10500) return 11
    if (m === 10550) return 12
    if (m === 10600) return 10.6
    if (m < 11100) return 7
    if (m < 11200) return 6
    if (m === 11200) return 9.5
    if (m < 11600) return 6
    if (m === 11600) return 9.2
    if (m === 11650) return 9.4
    return 5
  }

  it('R1: two ramps, the short run dropped', () => {
    const { d, g } = grid(9950, 12000, r1)
    expect(steepRamps(d, g, t1, 10000, 12000)).toEqual([
      { start: 10500, end: 10650, maxGrade: 12, at: 10575 },
      { start: 11600, end: 11700, maxGrade: 9.4, at: 11675 },
    ])
  })

  it('R2: a flat section raises no ramp under the floor', () => {
    const { d, g } = grid(0, 1000, (m) => (m >= 200 && m < 400 ? 5.5 : 1.5))
    expect(steepRamps(d, g, [{ from: 0, to: 1000, grade: 1.5 }], 0, 1000)).toEqual([])
  })

  it('R3: an unknown grade cuts a run', () => {
    const { d, g } = grid(9950, 12000, (m) => (m === 11650 ? undefined : r1(m)))
    expect(steepRamps(d, g, t1, 10000, 12000)).toEqual([
      { start: 10500, end: 10650, maxGrade: 12, at: 10575 },
    ])
  })

  it('R4: keeps the three most marked', () => {
    const { d, g } = grid(0, 2000, (m) => {
      if (m >= 100 && m < 250) return 8
      if (m >= 500 && m < 650) return 9
      if (m >= 900 && m < 1050) return 10
      if (m >= 1300 && m < 1450) return 7.5
      return 4
    })
    const ramps = steepRamps(d, g, [{ from: 0, to: 2000, grade: 4 }], 0, 2000)
    expect(ramps.map((r) => [r.start, r.end])).toEqual([
      [100, 250],
      [500, 650],
      [900, 1050],
    ])
  })
})

const track = (coords: number[][], climbs: ClimbDto[] = []): TrackDto =>
  ({ line: { type: 'LineString', coordinates: coords }, climbs }) as unknown as TrackDto

describe('climb geometry', () => {
  const t = track([
    [5, 45, 100, 0],
    [5.01, 45, 200, 1000],
    [5.02, 45, 400, 2000],
    [5.03, 45, 300, 3000],
  ])

  it('interpolates the ends', () => {
    const pts = climbPoints(t, 500, 2500)
    expect(pts.map((p) => p.d)).toEqual([500, 1000, 2000, 2500])
    expect(pts[0].z).toBeCloseTo(150)
    expect(pts[3].z).toBeCloseTo(350)
    expect(elevationAt(pts, 500)).toBeCloseTo(150)
    expect(elevationAt(pts, 2500)).toBeCloseTo(350)
    expect(elevationAt(pts, 1500)).toBeCloseTo(300)
    expect(pointAt(pts, 2500)?.[0]).toBeCloseTo(5.025)
  })

  it('does not duplicate a point lying on a bound', () => {
    expect(climbPoints(t, 1000, 2000).map((p) => p.d)).toEqual([1000, 2000])
  })

  it('has no altitude where the points have none', () => {
    const flat = track([
      [5, 45, NaN, 0],
      [5.01, 45, NaN, 1000],
    ])
    expect(elevationAt(climbPoints(flat, 0, 1000), 500)).toBeUndefined()
  })

  it('numbers the climbs across tracks', () => {
    const a = climb(0, 1, [])
    const b = climb(0, 2, [])
    const c = climb(0, 3, [])
    const refs = climbRefs([track([], [a, b]), track([], []), track([], [c])])
    expect(refs.map((r) => [r.number, r.trackIndex, r.climb])).toEqual([
      [1, 0, a],
      [2, 0, b],
      [3, 2, c],
    ])
  })
})

describe('climbRefs offset (MOB-265)', () => {
  const c = climb(0, 100, [])

  it('lays a track at the end of the previous ones, an empty one and the gap counting for nothing', () => {
    const refs = climbRefs([
      track(
        [
          [5, 45, 100, 0],
          [5.1, 45, 100, 8000],
        ],
        [c]
      ),
      track([], []),
      // Tens of kilometres away
      track(
        [
          [6, 45, 100, 0],
          [6.1, 45, 100, 3000],
        ],
        [c]
      ),
      track(
        [
          [7, 45, 100, 0],
          [7.1, 45, 100, 3000],
        ],
        [c]
      ),
    ])
    expect(refs.map((r) => r.offset)).toEqual([0, 8000, 11_000])
  })

  it('counts from the first measure of the track, and is nothing on already chained tracks', () => {
    const refs = climbRefs([
      track(
        [
          [5, 45, 100, 0],
          [5.1, 45, 100, 8000],
        ],
        [c]
      ),
      track(
        [
          [6, 45, 100, 8000],
          [6.1, 45, 100, 9000],
        ],
        [c]
      ),
    ])
    expect(refs.map((r) => r.offset)).toEqual([0, 0])
  })
})

describe('climbFocusRange (WEB-340)', () => {
  const ref = (S: number, E: number, trackIndex = 0) =>
    ({ number: 1, trackIndex, offset: 0, climb: { startDistance: S, endDistance: E } }) as ClimbRef

  it('leaves at least the minimal margin around a short climb', () => {
    expect(climbFocusRange(ref(5000, 6000), 50_000)).toEqual({
      min: 5000 - CLIMB_FOCUS_MIN_MARGIN,
      max: 6000 + CLIMB_FOCUS_MIN_MARGIN,
      trackIndex: 0,
    })
  })

  it('leaves 5 % of a long climb on each side', () => {
    expect(climbFocusRange(ref(10_000, 30_000), 50_000)).toEqual({
      min: 9_000,
      max: 31_000,
      trackIndex: 0,
    })
  })

  it('stays inside the route, and keeps the track', () => {
    expect(climbFocusRange(ref(100, 49_900, 2), 50_000)).toEqual({
      min: 0,
      max: 50_000,
      trackIndex: 2,
    })
  })
})
