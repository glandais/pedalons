import { describe, expect, it } from 'vitest'
import { stageClimbProfile, tripClimbSummary, type StageProfileInput } from './stageClimbProfile'

/** A track of `n + 1` points every 1 000 m, its 4th coordinate starting at `first`. */
const track = (n: number, climbs: object[] = [], first = 0) => ({
  line: {
    type: 'LineString' as const,
    coordinates: Array.from({ length: n + 1 }, (_, i) => [5, 45, 100 + i, first + i * 1000]),
  },
  climbs,
})
const climb = (startDistance: number, endDistance: number, extra: object = {}) => ({
  startDistance,
  endDistance,
  elevationGain: 100,
  ...extra,
})
const stage = (id: string, ...tracks: ReturnType<typeof track>[]): StageProfileInput => ({
  id,
  slug: `etape-${id}`,
  route: { tracks } as unknown as StageProfileInput['route'],
})

describe('stageClimbProfile (WEB-340)', () => {
  it('chains the stages end to end', () => {
    const p = stageClimbProfile([stage('1', track(10)), stage('2', track(5))])
    expect(p.stages.map((s) => [s.from, s.to])).toEqual([
      [0, 10_000],
      [10_000, 15_000],
    ])
    expect(p.length).toBe(15_000)
    expect(p.points.at(-1)).toMatchObject({ d: 15_000, stage: 1 })
  })

  it('places a climb of the second track at its stage’s offset plus the track’s own', () => {
    // Track 1: 10 km, track 2 restarts its measure at 0 and has a climb from 2 000 to 3 000
    const p = stageClimbProfile([
      stage('1', track(4)),
      stage('2', track(10), track(5, [climb(2000, 3000)])),
    ])
    const c = p.climbs[0]
    // Stage 2 starts at 4 000; its second track starts at 10 000 in the API's chain
    expect(c.from).toBe(4000 + 10_000 + 2000)
    expect(c.to).toBe(4000 + 10_000 + 3000)
    expect(c.stageSlug).toBe('etape-2')
    expect(c.ref.number).toBe(1)
  })

  it('draws only the stages loaded with an altitude, and counts those in the summary', () => {
    const noRoute: StageProfileInput = { id: '1', slug: 'etape-1' }
    const flat = stage('3', {
      line: {
        type: 'LineString',
        coordinates: [
          [5, 45],
          [5, 46],
        ],
      },
      climbs: [climb(0, 500)],
    } as unknown as ReturnType<typeof track>)
    const p = stageClimbProfile([noRoute, stage('2', track(3)), flat])
    expect(p.stages.map((s) => s.id)).toEqual(['2'])
    expect(tripClimbSummary([noRoute, flat]).climbs).toBe(1)
  })

  it('keeps the limits of the stages when thinning a long profile', () => {
    const p = stageClimbProfile([stage('1', track(5000)), stage('2', track(5000))])
    expect(p.points.length).toBeLessThan(10_002)
    const lastOfFirst = p.points.filter((x) => x.stage === 0).at(-1)
    const firstOfSecond = p.points.find((x) => x.stage === 1)
    expect(lastOfFirst?.d).toBe(5_000_000)
    expect(firstOfSecond?.d).toBe(5_000_000)
  })
})

describe('tripClimbSummary (WEB-340)', () => {
  it('sums the climbs’ own gain, counts the named ones, and counts a shared route twice', () => {
    const a = stage('1', track(10, [climb(0, 1000, { name: 'Col A' }), climb(2000, 3000)]))
    const b = stage('2', track(10, [climb(0, 1000, { name: 'Col A', elevationGain: 50 })]))
    expect(tripClimbSummary([a, b])).toEqual({ climbs: 3, named: 2, gain: 250 })
  })

  it('is empty without a route', () => {
    expect(tripClimbSummary([{ id: '1', slug: 'e' }])).toEqual({ climbs: 0, named: 0, gain: 0 })
  })
})
