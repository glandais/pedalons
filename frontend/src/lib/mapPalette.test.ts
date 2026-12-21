import { describe, expect, it } from 'vitest'
import { MAP_PALETTE, MAP_STROKE, MAP_STROKE_MASS } from './mapColors.generated'
import {
  difficultyColor,
  multiTrackStroke,
  slopeColor,
  toneOf,
  windAlignmentColor,
} from './mapPalette'
import { DIFFICULTY_EASY_AT } from './routeDifficulty'

const light = MAP_PALETTE.light
const dark = MAP_PALETTE.dark

describe('toneOf', () => {
  it('reads the basemap, not the theme', () => {
    expect(toneOf(true)).toBe('dark')
    expect(toneOf(false)).toBe('light')
  })
})

describe('slopeColor', () => {
  const stops = light.slope.stops

  it('is the neutral colour for an unknown grade only, the flat wears the first stop', () => {
    expect(slopeColor(light, undefined)).toBe(light.slope.neutral)
    expect(slopeColor(dark, undefined)).toBe(dark.slope.neutral)
    expect(slopeColor(light, 0)).toBe(stops[0].color)
  })

  it('turns to the tail wind’s colour in a descent, full at −3 %', () => {
    expect(slopeColor(light, -3)).toBe(light.wind.TAIL)
    expect(slopeColor(light, -9)).toBe(light.wind.TAIL)
    expect(slopeColor(light, -1.5)).not.toBe(stops[0].color)
  })

  it('wears the stop’s own colour on a stop, and the last one above', () => {
    for (const stop of stops) expect(slopeColor(light, stop.grade)).toBe(stop.color)
    expect(slopeColor(light, 0.1)).toBe(stops[0].color)
    expect(slopeColor(light, 40)).toBe(stops[stops.length - 1].color)
  })

  it('wears the colour of the same equivalent grade in the difficulty mode', () => {
    for (const palette of [light, dark])
      for (const grade of [-6, -1.5, 0, 0.4, 2, 5.3, 7.9, 10, 15])
        expect(slopeColor(palette, grade)).toBe(difficultyColor(palette, grade, DIFFICULTY_EASY_AT))
    expect(slopeColor(light, 6)).not.toBe(stops[1].color)
    expect(slopeColor(light, 6)).not.toBe(stops[2].color)
  })

  it('follows the tone', () => {
    expect(slopeColor(dark, 8)).toBe(dark.slope.stops[2].color)
  })
})

describe('multiTrackStroke', () => {
  const n = light.multiTrack.length

  it('walks the palette in order, plain', () => {
    expect(multiTrackStroke(light, 0)).toEqual({ color: light.multiTrack[0], dashed: false })
    expect(multiTrackStroke(light, n - 1)).toEqual({
      color: light.multiTrack[n - 1],
      dashed: false,
    })
  })

  it('loops dashed after the last colour', () => {
    expect(multiTrackStroke(light, n)).toEqual({ color: light.multiTrack[0], dashed: true })
    expect(multiTrackStroke(light, n + 2)).toEqual({ color: light.multiTrack[2], dashed: true })
    expect(multiTrackStroke(dark, n + 1).dashed).toBe(true)
  })

  it('alternates plain and dashed loops', () => {
    expect(multiTrackStroke(light, 2 * n - 1).dashed).toBe(true)
    expect(multiTrackStroke(light, 2 * n)).toEqual({ color: light.multiTrack[0], dashed: false })
    expect(multiTrackStroke(light, 3 * n - 1).dashed).toBe(false)
    expect(multiTrackStroke(light, 3 * n)).toEqual({ color: light.multiTrack[0], dashed: true })
  })
})

describe('generated palette', () => {
  it('has the same number of colours per tone', () => {
    expect(dark.multiTrack).toHaveLength(light.multiTrack.length)
  })

  it('draws the chevrons the same in both tones (one image)', () => {
    expect(dark.arrow).toEqual(light.arrow)
  })

  it('covers every surface and wind in both tones', () => {
    for (const p of [light, dark]) {
      expect(Object.keys(p.surface)).toEqual(Object.keys(light.surface))
      expect(Object.keys(p.surface)).toContain('OFF_NETWORK')
      expect(Object.keys(p.wind)).toEqual(['HEAD', 'CROSS', 'TAIL'])
    }
  })

  it('keeps every colour an exact hex', () => {
    const all = [
      light.casing,
      ...Object.values(light.roles),
      ...light.multiTrack,
      ...Object.values(light.surface),
      ...dark.multiTrack,
    ]
    for (const c of all) expect(c).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/)
  })

  it('has the geometry of the contract', () => {
    expect(MAP_STROKE.track).toMatchObject({ width: 6, casing: 2, opacity: 1 })
    expect(MAP_STROKE.trackMini).toMatchObject({ width: 3, casing: 1 })
    expect(MAP_STROKE.trackMuted.dash).toEqual([2, 1.5])
    expect(MAP_STROKE_MASS.stops[0]).toEqual([6, 1])
  })
})

describe('windAlignmentColor', () => {
  const colors = { HEAD: '#ff0000', CROSS: '#808080', TAIL: '#00ff00' }

  it('reads the wind set as a ramp: in the face at -1, across at 0, behind at 1', () => {
    expect(windAlignmentColor(colors, -1)).toBe('#ff0000')
    expect(windAlignmentColor(colors, 0)).toBe('#808080')
    expect(windAlignmentColor(colors, 1)).toBe('#00ff00')
    expect(windAlignmentColor(colors, 3)).toBe('#00ff00')
  })

  it('mixes in OKLab, by tenths, so a stretch of one tenth stays one colour', () => {
    // Red and grey halfway in OKLab: not the dull sRGB mean #c04040
    const half = windAlignmentColor(colors, -0.5)
    expect(half).not.toBe('#c04040')
    expect(windAlignmentColor(colors, -0.52)).toBe(half)
    expect(windAlignmentColor(colors, -0.6)).not.toBe(half)
  })
})
