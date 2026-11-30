import { describe, it, expect } from 'vitest'
import { effectiveHillshadeMode, hillshadeBeforeId, hillshadePaint } from './hillshadeLayer'

const l = (id: string, type: string) => ({ id, type })
const SELF = 'hs'

describe('hillshadeBeforeId (BRAND-12)', () => {
  it('the present anchor wins', () => {
    expect(
      hillshadeBeforeId(
        [l('bg', 'background'), l('slot', 'background'), l('road', 'line')],
        'slot',
        SELF
      )
    ).toBe('slot')
  })
  it('an anchor missing from the style falls back to the first non-flat layer', () => {
    expect(hillshadeBeforeId([l('bg', 'background'), l('road', 'line')], 'gone', SELF)).toBe('road')
  })
  it('a style without anchor: first non-flat layer', () => {
    expect(
      hillshadeBeforeId(
        [
          l('fond', 'background'),
          l('forêt', 'fill'),
          l('oro - courbe', 'line'),
          l('noms', 'symbol'),
        ],
        null,
        SELF
      )
    ).toBe('oro - courbe')
  })
  it('a lone raster: top of the stack', () => {
    expect(hillshadeBeforeId([l('raster', 'raster')], undefined, SELF)).toBeUndefined()
  })
  it('raster then an app layer: below it', () => {
    expect(hillshadeBeforeId([l('raster', 'raster'), l('track', 'line')], undefined, SELF)).toBe(
      'track'
    )
  })
  it('ignores itself and other hillshades', () => {
    expect(
      hillshadeBeforeId(
        [l('raster', 'raster'), l(SELF, 'hillshade'), l('other', 'hillshade')],
        undefined,
        SELF
      )
    ).toBeUndefined()
    expect(hillshadeBeforeId([l(SELF, 'hillshade'), l('x', 'line')], SELF, SELF)).toBe('x')
  })
})

describe('effectiveHillshadeMode', () => {
  it('uses the dark mode only when rendered dark and declared', () => {
    const s = { hillshade: 'FULL', darkHillshade: 'SHADOW' } as const
    expect(effectiveHillshadeMode(s, true)).toBe('SHADOW')
    expect(effectiveHillshadeMode(s, false)).toBe('FULL')
    expect(effectiveHillshadeMode({ hillshade: 'NONE' }, true)).toBe('NONE')
  })
  it('a missing mode reads FULL', () => {
    expect(effectiveHillshadeMode(undefined, false)).toBe('FULL')
    expect(effectiveHillshadeMode({} as never, true)).toBe('FULL')
  })
})

describe('hillshadePaint', () => {
  it('SHADOW makes the light transparent, FULL keeps it', () => {
    expect(hillshadePaint('SHADOW')['hillshade-highlight-color']).toBe('rgba(0,0,0,0)')
    expect(hillshadePaint('FULL')['hillshade-highlight-color']).toBe('rgb(255, 255, 228)')
    expect(hillshadePaint('SHADOW')['hillshade-exaggeration']).toBe(0.4)
  })
})
