import { describe, expect, it } from 'vitest'
import type { RelativeWind, TrackDto } from '@/api/dto'
import { weatherLeg, windCheckpoints } from '@/test/weatherFixtures'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import { difficultyColor } from '@/lib/mapPalette'
import { DIFFICULTY_EASY_AT, difficultyOf } from '@/lib/routeDifficulty'
import { windTraceLines } from './routesMapWind'

const COLORS: Record<RelativeWind, string> = { HEAD: '#ff0000', CROSS: '#808080', TAIL: '#00ff00' }
const NEUTRAL = '#0000ff'

/** A straight track of `n + 1` points, 1 km apart, its 4th coordinate from `from` metres. */
const track = (lon: number, n: number, from = 0): TrackDto =>
  ({
    line: {
      type: 'LineString',
      coordinates: Array.from({ length: n + 1 }, (_, i) => [
        lon,
        45 + i * 0.009,
        100,
        from + i * 1000,
      ]),
    },
    climbs: [],
  }) as unknown as TrackDto

const colorsOf = (lines: GeoJSON.FeatureCollection<GeoJSON.LineString>) =>
  lines.features.map((f) => [f.properties?.color, f.geometry.coordinates.length])

describe('windTraceLines: a trip stage by its own wind (WEB-118)', () => {
  // Two stages of 20 km each, both measured from their own start: each leg's distances restart at 0
  const first = [track(5, 20)]
  const second = [track(6, 20)]
  // Northbound tracks: a wind from the north in the face, from the south behind, from the east across
  const headAll = weatherLeg(undefined, {
    checkpoints: windCheckpoints([
      [0, 0],
      [20_000, 0],
    ]),
  })
  const tailThenCross = weatherLeg(undefined, {
    checkpoints: windCheckpoints([
      [0, 180],
      [9_999, 180],
      [10_000, 90],
      [20_000, 90],
    ]),
  })

  it("colours each stage by its own leg, the second from its own start, not the trip's", () => {
    expect(
      colorsOf(windTraceLines(first, { leg: headAll, timezone: 'UTC' }, COLORS, NEUTRAL))
    ).toEqual([[COLORS.HEAD, 21]])
    // Chained from the trip's start (20 km on), the second stage would read the cross wind only
    expect(
      colorsOf(windTraceLines(second, { leg: tailThenCross, timezone: 'UTC' }, COLORS, NEUTRAL))
    ).toEqual([
      [COLORS.TAIL, 11],
      [COLORS.CROSS, 11],
    ])
  })

  it("chains a stage's own tracks without the gap between them (plan §3)", () => {
    // The stage's second track restarts its 4th coordinate at 0: it carries on from 10 km
    const twoTracks = [track(6, 10), track(6.1, 10)]
    expect(
      colorsOf(windTraceLines(twoTracks, { leg: tailThenCross, timezone: 'UTC' }, COLORS, NEUTRAL))
    ).toEqual([
      [COLORS.TAIL, 11],
      [COLORS.CROSS, 11],
    ])
  })

  it("draws a stage without a forecast in the line's default colour, never grey", () => {
    expect(colorsOf(windTraceLines(first, undefined, COLORS, NEUTRAL))).toEqual([[NEUTRAL, 21]])
    expect(NEUTRAL).not.toBe(COLORS.CROSS)
  })

  describe('in the Difficulté mode (WEB-247)', () => {
    const { wind, slope } = MAP_PALETTE.light
    const colorOf = (alignment: number) =>
      difficultyColor(
        MAP_PALETTE.light,
        difficultyOf(0, { alignment, speed: 30 }),
        DIFFICULTY_EASY_AT
      )
    const lines = (leg: typeof headAll | undefined) =>
      colorsOf(
        windTraceLines(
          first,
          leg && { leg, timezone: 'UTC' },
          wind,
          slope.neutral,
          'difficulty',
          slope
        )
      )

    it('draws a flat stage as the climb the wind makes of it', () => {
      const tailAll = weatherLeg(undefined, {
        checkpoints: windCheckpoints([
          [0, 180],
          [20_000, 180],
        ]),
      })
      expect(lines(headAll)).toEqual([[colorOf(-1), 21]])
      expect(lines(tailAll)).toEqual([[colorOf(1), 21]])
      expect(colorOf(-1)).not.toBe(colorOf(1))
      expect(colorOf(-1)).not.toBe(wind.HEAD)
    })

    it('draws a stage without a forecast in the neutral colour, never its grade', () => {
      expect(lines(undefined)).toEqual([[slope.neutral, 21]])
    })
  })
})
