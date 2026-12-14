import { describe, expect, it } from 'vitest'
import { contourBeforeId, contourLabelFont, demTilesFrom } from './contourLayer'

describe('demTilesFrom', () => {
  it('reads the template and encoding of a Mapterhorn-like TileJSON, capped at the served zoom', () => {
    const doc = { tiles: ['https://tiles.example/{z}/{x}/{y}.webp'], encoding: 'terrarium' }
    expect(demTilesFrom(doc, 16)).toEqual({
      url: 'https://tiles.example/{z}/{x}/{y}.webp',
      encoding: 'terrarium',
      maxzoom: 16,
    })
  })

  it('keeps the shallower of the declared and the served maximum zoom', () => {
    const doc = { tiles: ['https://t/{z}/{x}/{y}.png'], maxzoom: 14 }
    expect(demTilesFrom(doc, 16)).toMatchObject({ encoding: 'mapbox', maxzoom: 14 })
  })

  it('gives up on a document without tiles', () => {
    expect(demTilesFrom({ tiles: [] }, 16)).toBeNull()
    expect(demTilesFrom(null, 16)).toBeNull()
  })
})

describe('contourBeforeId', () => {
  it('goes under the first label of the basemap, never under its own', () => {
    const layers = [
      { id: 'bg', type: 'background' },
      { id: 'contours-line', type: 'line' },
      { id: 'contours-label', type: 'symbol' },
      { id: 'roads', type: 'line' },
      { id: 'place-names', type: 'symbol' },
    ]
    expect(contourBeforeId(layers)).toBe('place-names')
  })

  it('goes on top of a basemap without labels', () => {
    expect(contourBeforeId([{ id: 'scan', type: 'raster' }])).toBeUndefined()
  })
})

describe('contourLabelFont', () => {
  it('borrows the font stack of a basemap label', () => {
    const style = {
      glyphs: 'https://glyphs/{fontstack}/{range}.pbf',
      layers: [
        { id: 'icons', type: 'symbol', layout: { 'icon-image': 'x' } },
        { id: 'names', type: 'symbol', layout: { 'text-font': ['Noto Sans Regular'] } },
      ],
    }
    expect(contourLabelFont(style)).toEqual(['Noto Sans Regular'])
  })

  it('labels nothing on a raster basemap, which has no glyphs', () => {
    expect(contourLabelFont({ layers: [{ id: 'scan', type: 'raster' }] })).toBeNull()
  })

  it('labels nothing when the fonts are an expression it cannot borrow', () => {
    const style = {
      glyphs: 'g',
      layers: [{ id: 'n', type: 'symbol', layout: { 'text-font': ['step', ['zoom'], 'a'] } }],
    }
    // An expression is an array too: only a plain list of names is borrowed.
    expect(contourLabelFont(style)).toBeNull()
  })
})
