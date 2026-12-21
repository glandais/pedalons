import { describe, expect, it } from 'vitest'
import { RelativeWind, WeatherStatus, type TrackDto } from '@/api/dto'
import { routeLeg, weatherLeg, windCheckpoints } from '@/test/weatherFixtures'
import {
  attributionHtml,
  chainedCoordinates,
  chainedDistances,
  checkpointPoint,
  hasWindForecast,
  mapCheckpoints,
  checkpointRanks,
  layoutBadges,
  spreadBadges,
  mapWindRotation,
  pointRelativeWinds,
  windIntensity,
  type PointWind,
  windSectorOf,
  windShares,
} from './weatherOnRoute'

/** A northbound track of `km` km, a point every `step` metres, its own distance from `startDist`. */
function track(km: number, step: number, fromLat: number, startDist = 0): TrackDto {
  const n = Math.round((km * 1000) / step)
  return {
    line: {
      type: 'LineString',
      coordinates: Array.from({ length: n + 1 }, (_, i) => [
        5,
        fromLat + (i * step) / 111_195,
        300,
        startDist + i * step,
      ]),
    },
    climbs: [],
  } as unknown as TrackDto
}

describe('chainedDistances', () => {
  it('chains two tracks whose own distance restarts at 0, without the gap between them', () => {
    // RouteSampleLookupTest's case: two 20 km tracks, the second starting 50 km further north.
    const distances = chainedDistances([track(20, 5_000, 45), track(20, 5_000, 45.5)])
    expect(distances).toEqual([
      [0, 5_000, 10_000, 15_000, 20_000],
      [20_000, 25_000, 30_000, 35_000, 40_000],
    ])
  })

  it('starts a track at its first point, whatever its own distance starts from', () => {
    expect(chainedDistances([track(1, 500, 45, 300)])).toEqual([[0, 500, 1_000]])
  })

  it('never goes backwards, and leaves an empty track empty', () => {
    const backwards = track(1, 500, 45)
    backwards.line.coordinates[1][3] = -100
    const empty = { line: { type: 'LineString', coordinates: [] } } as unknown as TrackDto
    expect(chainedDistances([backwards, empty, track(1, 1_000, 46)])).toEqual([
      [0, 0, 1_000],
      [],
      [1_000, 2_000],
    ])
  })
})

const forecastAt = (distance: number, direction: number, speed = 15) =>
  windCheckpoints([[distance, direction]], speed)[0]

const alignmentsOf = (winds: (PointWind | undefined)[]) => winds.map((w) => w?.alignment)

describe('pointRelativeWinds', () => {
  it('is 1 with the wind behind, -1 in the face, 0 across', () => {
    const northbound = [track(2, 500, 45)]
    expect(pointRelativeWinds(northbound, [forecastAt(0, 180)])[0][0]?.alignment).toBeCloseTo(1)
    expect(pointRelativeWinds(northbound, [forecastAt(0, 0)])[0][0]?.alignment).toBeCloseTo(-1)
    expect(pointRelativeWinds(northbound, [forecastAt(0, 90)])[0][0]?.alignment).toBeCloseTo(0)
  })

  it('interpolates the direction as a vector, the speed on its own, between two forecast points', () => {
    // From the south (behind) at 0 km, from the west (across) at 20 km
    const alignments = alignmentsOf(
      pointRelativeWinds([track(20, 5_000, 45)], [forecastAt(0, 180), forecastAt(20_000, 270)])[0]
    )
    // Turning from behind to across: each segment less pushed than the one before
    expect(alignments[0]).toBeGreaterThan(alignments[1]!)
    expect(alignments[1]).toBeGreaterThan(alignments[2]!)
    expect(alignments[2]).toBeGreaterThan(alignments[3]!)
    expect(alignments[4]).toBeCloseTo(alignments[3]!)
    const [atFive] = pointRelativeWinds(
      [track(20, 10_000, 45)],
      [forecastAt(0, 180, 10), forecastAt(20_000, 270, 30)]
    )[0]
    // Midpoint of the first segment at 5 km: the vector 3/4 · (0, 10) + 1/4 · (30, 0), normalised
    expect(atFive?.alignment).toBeCloseTo(7.5 / Math.hypot(7.5, 7.5))
    // and the speed 3/4 · 10 + 1/4 · 30, not the vector's length
    expect(atFive?.speed).toBeCloseTo(15)
  })

  it('keeps the speed of a wind turning round, never a calm halfway', () => {
    const [middle] = pointRelativeWinds(
      [track(20, 20_000, 45)],
      [forecastAt(0, 90), forecastAt(20_000, 270)]
    )[0]
    // The vector vanishes at 10 km: no direction, so unknown — not a calm
    expect(middle).toBeUndefined()
    const [quarter] = pointRelativeWinds(
      [track(20, 10_000, 45)],
      [forecastAt(0, 0), forecastAt(20_000, 180)]
    )[0]
    expect(quarter?.alignment).toBeCloseTo(-1)
    expect(quarter?.speed).toBeCloseTo(15)
  })

  it('reads the second track on the chained measure, not on its own', () => {
    // Behind up to 20 km, in the face from 20 km: the second track, whose own distances restart
    // at 0, is all in the face
    const winds = pointRelativeWinds(
      [track(20, 5_000, 45), track(20, 5_000, 45.5)],
      [forecastAt(0, 180), forecastAt(19_999, 180), forecastAt(20_000, 0), forecastAt(40_000, 0)]
    )
    alignmentsOf(winds[0]).forEach((a) => expect(a).toBeCloseTo(1))
    alignmentsOf(winds[1]).forEach((a) => expect(a).toBeCloseTo(-1))
  })

  it('is undefined without a forecast, or in a calm', () => {
    expect(pointRelativeWinds([track(1, 500, 45)], [])).toEqual([[undefined, undefined, undefined]])
    expect(pointRelativeWinds([track(1, 500, 45)], [forecastAt(0, 0, 0)])).toEqual([
      [undefined, undefined, undefined],
    ])
  })
})

describe('windIntensity', () => {
  it('is the component along the route, nothing below 5 km/h, full from 30', () => {
    expect(windIntensity({ alignment: -1, speed: 4 })).toBe(0)
    expect(windIntensity({ alignment: 1, speed: 30 })).toBe(1)
    expect(windIntensity({ alignment: -1, speed: 60 })).toBe(-1)
    // 40 km/h at 60°: 20 km/h along the route, (15 / 25) ^ 0.7
    expect(windIntensity({ alignment: 0.5, speed: 40 })).toBeCloseTo(0.6 ** 0.7)
    expect(windIntensity({ alignment: 0, speed: 50 })).toBe(0)
  })
})

describe('windSectorOf', () => {
  const at = (degrees: number) => windSectorOf(Math.cos((degrees * Math.PI) / 180))

  it('cuts the half-turn in five sectors of 45°, each centred on its own angle', () => {
    expect(at(0)).toBe('TAIL')
    expect(at(22)).toBe('TAIL')
    expect(at(23)).toBe('QUARTER_TAIL')
    expect(at(45)).toBe('QUARTER_TAIL')
    expect(at(68)).toBe('CROSS')
    expect(at(90)).toBe('CROSS')
    expect(at(112)).toBe('CROSS')
    expect(at(113)).toBe('QUARTER_HEAD')
    expect(at(135)).toBe('QUARTER_HEAD')
    expect(at(158)).toBe('HEAD')
    expect(at(180)).toBe('HEAD')
  })
})

describe('windShares', () => {
  it('lists with, across and against the wind in that order, a kind never met left out', () => {
    expect(windShares({ windExposure: { head: 40_000, cross: 0, tail: 32_000 } })).toEqual([
      { relativeWind: RelativeWind.TAIL, length: 32_000 },
      { relativeWind: RelativeWind.HEAD, length: 40_000 },
    ])
  })
})

describe('hasWindForecast', () => {
  it('offers the wind for OK and STALE legs whose checkpoints carry weather', () => {
    expect(hasWindForecast(routeLeg())).toBe(true)
    expect(hasWindForecast(routeLeg({ status: WeatherStatus.STALE }))).toBe(true)
  })

  it('offers nothing without a forecast', () => {
    expect(hasWindForecast(undefined)).toBe(false)
    expect(hasWindForecast(weatherLeg('g1', { status: WeatherStatus.NOT_YET_AVAILABLE }))).toBe(
      false
    )
    expect(hasWindForecast(weatherLeg('g1', { status: WeatherStatus.NO_LOCATION }))).toBe(false)
    const bare = weatherLeg('g1')
    expect(
      hasWindForecast({
        ...bare,
        checkpoints: bare.checkpoints.map((c) => ({ ...c, weather: undefined })),
      })
    ).toBe(false)
  })
})

describe('attributionHtml', () => {
  it('links the credit, escaped', () => {
    expect(attributionHtml({ name: 'Open-Meteo.com', url: 'https://open-meteo.com/' })).toBe(
      '<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>'
    )
    expect(attributionHtml({ name: '<b>x</b>', url: 'javascript:alert(1)' })).toBe(
      '&lt;b&gt;x&lt;/b&gt;'
    )
  })
})

describe('checkpointPoint (WEB-116)', () => {
  // RouteSampleLookupTest's case: two 20 km tracks, the second 50 km further north, each one's own
  // distance restarting at 0.
  const tracks = [track(20, 5_000, 45), track(20, 5_000, 45.5)]
  const second = tracks[1].line.coordinates

  it('places a point of the second track by the chained distance, without the gap', () => {
    // 25 km along the route is the second point of the second track, not the first track's end
    expect(checkpointPoint(tracks, 25_000)).toEqual([second[1][0], second[1][1]])
    // The join: the first track's end (20 km) comes first
    const first = tracks[0].line.coordinates
    expect(checkpointPoint(tracks, 20_000)).toEqual([first[4][0], first[4][1]])
    expect(checkpointPoint(tracks, 0)).toEqual([first[0][0], first[0][1]])
  })

  it("takes the API's rounding within half a metre, and the last point past the end", () => {
    expect(checkpointPoint(tracks, 25_000.4)).toEqual([second[1][0], second[1][1]])
    expect(checkpointPoint(tracks, 99_000)).toEqual([second[4][0], second[4][1]])
  })

  it('places nothing without a point', () => {
    const empty = { line: { type: 'LineString', coordinates: [] } } as unknown as TrackDto
    expect(checkpointPoint([empty], 0)).toBeUndefined()
  })
})

describe('mapCheckpoints (WEB-116)', () => {
  it('keeps only the checkpoints with their weather, each at its place', () => {
    const tracks = [track(45, 15_000, 45), track(45, 15_000, 46)]
    const leg = routeLeg()
    leg.checkpoints[2] = { ...leg.checkpoints[2], weather: undefined }
    const placed = mapCheckpoints(tracks, leg.checkpoints)
    expect(placed.map((p) => p.checkpoint.index)).toEqual([0, 1, 3, 4, 5, 6])
    // km 60 is the second track's second point (km 45 + 15)
    const km60 = placed.find((p) => p.checkpoint.index === 4)!
    expect([km60.longitude, km60.latitude]).toEqual(tracks[1].line.coordinates[1].slice(0, 2))
  })
})

describe('mapWindRotation', () => {
  it('points where the wind blows to, north up', () => {
    expect(mapWindRotation(0)).toBe(180) // from the north: towards the south
    expect(mapWindRotation(225)).toBe(45) // from the south-west: towards the north-east
    expect(mapWindRotation(180)).toBe(0)
  })

  it('takes the bearing off on a rotated map, the marker staying upright', () => {
    expect(mapWindRotation(0, 90)).toBe(90) // towards the south, the map turned east-up
    expect(mapWindRotation(180, 90)).toBe(270)
    expect(mapWindRotation(225, 200)).toBe(205)
    expect(mapWindRotation(180, -30)).toBe(30)
  })
})

describe('spreadBadges', () => {
  it("parts a loop's start and finish, the start on the left", () => {
    const shifts = spreadBadges(
      [
        { x: 100, y: 100 },
        { x: 400, y: 300 },
        { x: 100, y: 100 },
      ],
      72,
      26
    )
    expect(shifts).toEqual([
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: 72, dy: 0 },
    ])
  })

  it('parts badges that close up on screen, on the side they stand, by the least', () => {
    // The finish 20 px left of the start and 10 px lower: it stays left, at its height
    const shifts = spreadBadges(
      [
        { x: 120, y: 100 },
        { x: 100, y: 110 },
      ],
      72,
      26
    )
    expect(shifts).toEqual([
      { dx: 0, dy: 0 },
      { dx: -52, dy: 0 },
    ])
  })

  it('spreads a long north-south chain on either side of the track, not off the map', () => {
    // Twelve badges, each touching the next: one row would be 864 px wide
    const points = Array.from({ length: 12 }, (_, i) => ({ x: 200, y: 100 + i * 20 }))
    const moved = spreadBadges(points, 72, 26).map(({ dx, dy }, i) => {
      expect(dy).toBe(0)
      expect(Math.abs(dx)).toBeLessThanOrEqual(72)
      return { x: points[i].x + dx, y: points[i].y }
    })
    moved.forEach((a, i) =>
      moved.slice(i + 1).forEach((b) => {
        expect(Math.abs(a.x - b.x) < 72 && Math.abs(a.y - b.y) < 26).toBe(false)
      })
    )
  })

  it('ends on fractional points, where a badge exactly a step away may round to touching', () => {
    const points = Array.from({ length: 40 }, (_, i) => ({
      x: 0.1 + i * 0.7000000000000001,
      y: 33.3 + i * 3.3,
    }))
    expect(spreadBadges(points, 71.3, 26)).toHaveLength(40)
  })

  it('lands nothing on a badge alone', () => {
    // The second, pushed right of the first, would land on the third: it goes left instead
    const shifts = spreadBadges(
      [
        { x: 100, y: 100 },
        { x: 100, y: 110 },
        { x: 172, y: 110 },
      ],
      72,
      26
    )
    expect(shifts).toEqual([
      { dx: 0, dy: 0 },
      { dx: -72, dy: 0 },
      { dx: 0, dy: 0 },
    ])
  })

  it('leaves alone badges that do not touch', () => {
    expect(
      spreadBadges(
        [
          { x: 0, y: 0 },
          { x: 80, y: 0 },
          { x: 0, y: 30 },
        ],
        72,
        26
      )
    ).toEqual([
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
    ])
  })
})

describe('checkpointRanks (WEB-142)', () => {
  const kinds = (...k: string[]) => k.map((kind) => ({ kind }))

  it('never lets the start and finish give way, and bisects the points en route', () => {
    expect(
      checkpointRanks(kinds('START', 'EN_ROUTE', 'EN_ROUTE', 'EN_ROUTE', 'EN_ROUTE', 'FINISH'))
    ).toEqual([null, 1, 0, 1, 2, null])
  })

  it('has nothing to rank on a leg with only its ends', () => {
    expect(checkpointRanks(kinds('START', 'FINISH'))).toEqual([null, null])
  })
})

describe('layoutBadges (WEB-142)', () => {
  /** A northbound leg of `count` points `gap` px apart, ranked as the map ranks them. */
  const leg = (count: number, gap: number) => {
    const ranks = checkpointRanks(
      Array.from({ length: count }, (_, i) => ({
        kind: i === 0 ? 'START' : i === count - 1 ? 'FINISH' : 'EN_ROUTE',
      }))
    )
    return ranks.map((rank, i) => ({ x: 100, y: i * gap, rank }))
  }
  const layout = (points: ReturnType<typeof leg>) => layoutBadges(points, 72, 26, 88, 42)
  const shownAt = (gap: number) =>
    layout(leg(17, gap)).flatMap((shift, i) => (shift === null ? [] : [i]))

  it('keeps the start and the finish however close they stand, moved apart', () => {
    expect(layout(leg(9, 0))).toEqual([
      { dx: 0, dy: 0 },
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      { dx: 72, dy: 0 },
    ])
  })

  it('shows more as the map zooms in, never swapping a point for another', () => {
    const counts = [5, 12, 30, 60].map(shownAt)
    expect(counts.map((c) => c.length)).toEqual([2, 5, 9, 17])
    counts.slice(1).forEach((shown, i) => expect(shown).toEqual(expect.arrayContaining(counts[i])))
  })

  it('never moves a point en route, and leaves room between those it keeps', () => {
    const points = leg(17, 30)
    const placed = layout(points)
    const kept = points.filter((_, i) => placed[i] !== null)
    placed.forEach((shift, i) => {
      if (shift && points[i].rank !== null) expect(shift).toEqual({ dx: 0, dy: 0 })
    })
    kept.forEach((a, i) =>
      kept.slice(i + 1).forEach((b) => expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(42))
    )
  })
})

describe('badges and the map controls (WEB-190)', () => {
  /** The camera column of a fine pointer, top-left: 10 px margin, 36 px wide. */
  const column = { left: 10, top: 10, right: 46, bottom: 160 }
  const room = { obstacles: [column], width: 646 }

  it('slides a start badge out from under the zoom column, into the map', () => {
    expect(spreadBadges([{ x: 30, y: 100 }], 72, 26, room)).toEqual([{ dx: 52, dy: 0 }])
  })

  it('stacks the starts of several stages beside the column, not under it', () => {
    const shifts = spreadBadges(
      [
        { x: 30, y: 100 },
        { x: 30, y: 100 },
      ],
      72,
      26,
      room
    )
    expect(shifts.map(({ dx }) => 30 + dx)).toEqual([82, 154])
  })

  it('leaves a badge clear of every control where it stands', () => {
    expect(spreadBadges([{ x: 300, y: 100 }], 72, 26, room)).toEqual([{ dx: 0, dy: 0 }])
  })

  it('raises a start badge above a credit that spans the map, never out of it (WEB-309)', () => {
    const phone = {
      obstacles: [{ left: 5, top: 250, right: 335, bottom: 310 }],
      width: 342,
    }
    const [first, second] = spreadBadges(
      [
        { x: 168, y: 265 },
        { x: 168, y: 265 },
      ],
      72,
      26,
      phone
    )
    expect(first).toEqual({ dx: 0, dy: -29 })
    expect(second).toEqual({ dx: 0, dy: -56 })
    // Nowhere above either: it slides aside, as before
    const full = { obstacles: [{ left: 5, top: 0, right: 335, bottom: 310 }], width: 342 }
    expect(spreadBadges([{ x: 168, y: 265 }], 72, 26, full)[0].dy).toBe(0)
  })

  it('drops a point en route that a control covers, keeps the start', () => {
    const placed = layoutBadges(
      [
        { x: 30, y: 100, rank: null },
        { x: 30, y: 140, rank: 0 },
        { x: 300, y: 140, rank: 1 },
      ],
      72,
      26,
      88,
      42,
      room
    )
    expect(placed).toEqual([{ dx: 52, dy: 0 }, null, { dx: 0, dy: 0 }])
  })
})

describe('chainedCoordinates (WEB-81)', () => {
  const line = (points: number[][]) => ({
    line: { type: 'LineString' as const, coordinates: points },
  })

  it('lays the tracks end to end on the 4th coordinate, the rest untouched', () => {
    const out = chainedCoordinates([
      line([
        [1, 2, 3, 0],
        [1, 2, 4, 100],
      ]),
      line([
        [5, 6, 7, 0],
        [5, 6, 8, 50],
      ]),
    ])
    expect(out[1].map((p) => p[3])).toEqual([100, 150])
    expect(out[1][1].slice(0, 3)).toEqual([5, 6, 8])
  })

  it('keeps the very same points for one track', () => {
    const track = line([
      [1, 2, 3, 0],
      [1, 2, 4, 100],
    ])
    expect(chainedCoordinates([track])[0]).toBe(track.line.coordinates)
  })
})
