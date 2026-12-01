import { describe, expect, it } from 'vitest'
import { MAP_PALETTE } from './mapColors.generated'
import { multiTrackStroke } from './mapPalette'
import { routeIndexById } from './routeColors'

describe('routeIndexById', () => {
  it('numbers only the items that have a route, as the map does', () => {
    const indexes = routeIndexById([
      { id: 'ride-main-route', routeSlug: 'main' },
      { id: 'a' },
      { id: 'b', routeSlug: 'b' },
    ])
    expect(indexes.get('ride-main-route')).toBe(0)
    expect(indexes.has('a')).toBe(false)
    expect(indexes.get('b')).toBe(1)
  })

  it('loops the palette dashed past the seventh trace, in the same colour (BRAND-12)', () => {
    const palette = MAP_PALETTE.light
    const n = palette.multiTrack.length
    const items = Array.from({ length: n + 1 }, (_, i) => ({ id: String(i), routeSlug: 'r' }))
    const eighth = multiTrackStroke(palette, routeIndexById(items).get(String(n))!)
    expect(eighth).toEqual({ color: palette.multiTrack[0], dashed: true })
    expect(multiTrackStroke(palette, 0).dashed).toBe(false)
  })
})
