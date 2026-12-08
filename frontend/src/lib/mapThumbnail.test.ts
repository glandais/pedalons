import { describe, expect, it } from 'vitest'
import { CARD_GRID_SIZES } from './imageSrcSet'
import { MAX_MAP_RATIO, mapFrame, mapSizes } from './mapThumbnail'

/** Evaluates the CSS of `mapFrame`, its lengths being given in px. */
const px = (css: string): number =>
  new Function('max', 'min', 'clamp', `return ${css.replaceAll('px', '')}`)(
    Math.max,
    Math.min,
    (lo: number, v: number, hi: number) => Math.max(lo, Math.min(v, hi))
  )

// What the server draws: the longer side of the extent is 512 of a square of
// max(2 × width, 3.5 × height).
const extentOf = (w: number, h: number) => {
  const side = Math.max(2 * w, MAX_MAP_RATIO * h)
  return { width: w / side, height: h / side }
}
const extents = {
  'north-south': extentOf(100, 512),
  round: extentOf(512, 480),
  'east-west': extentOf(512, 60),
}
// Every box of the site that shows a map, then the limit.
const boxes: [number, number][] = [
  [56, 56],
  [160, 160],
  [260, 220],
  [370, 160],
  [340, 128],
  [200, 80],
  [544, 160],
  [350, 100],
]

describe('mapFrame', () => {
  for (const [name, extent] of Object.entries(extents)) {
    it.each(boxes)(`${name}: whole, on map alone, in a box of %d × %d`, (w, h) => {
      const side = px(mapFrame(`${w}px`, `${h}px`, extent).side)
      expect(side).toBeGreaterThanOrEqual(Math.max(w, h) - 1e-6)
      expect(side * extent.width).toBeLessThanOrEqual(w + 1e-6)
      expect(side * extent.height).toBeLessThanOrEqual(h + 1e-6)
    })
  }

  // The feed's card on a phone, in two and three columns, then « Ma prochaine sortie ».
  for (const [name, extent] of Object.entries(extents)) {
    it.each([
      [328, 160],
      [370, 160],
      [544, 160],
      [735, 210],
      [260, 220],
      [328, 220],
      [600, 220],
    ])(`${name}: whole and clear of the day box in a banner of %d × %d`, (w, h) => {
      const frame = mapFrame(`${w}px`, `${h}px`, extent, true)
      const side = px(frame.side)
      const middle = h / 2 + px(frame.shift)
      expect(side).toBeGreaterThanOrEqual(w - 1e-6)
      expect(middle - side / 2).toBeLessThanOrEqual(1e-6)
      expect(middle + side / 2).toBeGreaterThanOrEqual(h - 1e-6)
      const left = (w - side * extent.width) / 2
      const top = middle - (side * extent.height) / 2
      expect(top + side * extent.height).toBeLessThanOrEqual(h + 1e-6)
      expect(top).toBeGreaterThanOrEqual(-1e-6)
      // The day box: 16 px in, 60 × 72.
      expect(left >= 76 || top >= 88).toBe(true)
    })
  }

  it('covers the box without an extent', () => {
    expect(px(mapFrame('370px', '160px').side)).toBe(370)
  })
})

describe('mapSizes', () => {
  it('keeps the conditions and turns each width into the picture’s', () => {
    const sizes = mapSizes(CARD_GRID_SIZES, 160, { width: 0.25, height: 0.2 }).split(
      /, (?=\(min-width)/
    )
    expect(sizes[0]).toBe(
      '(min-width: 75em) max(370px, max(160px, 370px / 3.5), min(370px / 0.25, max(160px, 370px / 3.5) / 0.2))'
    )
    expect(sizes[1]).toContain('(min-width: 48em) max(50vw')
  })

  it('is square without a height', () => {
    expect(mapSizes('56px', undefined, { width: 0.5, height: 0.25 })).toBe(
      'max(56px, 56px, min(56px / 0.5, 56px / 0.25))'
    )
  })
})
