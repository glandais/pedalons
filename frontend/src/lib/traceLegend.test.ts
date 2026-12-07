import { describe, expect, it } from 'vitest'
import { MAP_PALETTE } from './mapColors.generated'
import { slopeColor } from './mapPalette'
import { rampColors, scalePosition, slopeRampPosition, windRampPosition } from './traceLegend'

describe('the ramps of the trace legend (WEB-282)', () => {
  it.each(['light', 'dark'] as const)('draws the line’s own colours, %s', (tone) => {
    const palette = MAP_PALETTE[tone]
    const slope = rampColors('grade', palette)
    expect(slope).toEqual(rampColors('difficulty', palette))
    for (const grade of [-3, 0, 4, 8, 12, 18]) {
      const at = Math.round(slopeRampPosition(grade) * (slope.length - 1))
      expect(slope[at]).toBe(slopeColor(palette, grade))
    }
    const wind = rampColors('wind', palette)
    expect([wind[0], wind[10], wind[20]]).toEqual([
      palette.wind.TAIL,
      palette.wind.CROSS,
      palette.wind.HEAD,
    ])
  })

  it('keeps a value beyond the ends on the ramp', () => {
    expect(slopeRampPosition(-12)).toBe(0)
    expect(slopeRampPosition(25)).toBe(1)
    expect(windRampPosition(1)).toBe(0)
    expect(windRampPosition(0)).toBe(0.5)
    expect(windRampPosition(-1)).toBe(1)
  })

  it('places a point by what the mode reads, nowhere when it is not known', () => {
    const head = { alignment: -1, speed: 30 }
    expect(scalePosition('grade', 7.5, undefined)).toBe(0.5)
    expect(scalePosition('grade', undefined, head)).toBeUndefined()
    expect(scalePosition('wind', undefined, head)).toBe(1)
    expect(scalePosition('wind', 4, undefined)).toBeUndefined()
    expect(scalePosition('difficulty', 4, undefined)).toBeUndefined()
    // Into the wind, a climb rides like a steeper one
    expect(scalePosition('difficulty', 4, head)!).toBeGreaterThan(slopeRampPosition(4))
  })
})
