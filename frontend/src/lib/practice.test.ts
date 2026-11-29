import { describe, expect, it } from 'vitest'
import { CompassPoint, Practice, RouterProfile, SurfaceType } from '@/api/dto'
import {
  practiceGeneratorType,
  practiceRouterProfile,
  practiceSurfaceType,
  practiceSurfaces,
} from './practice'
import { compassToWindDirection } from './routePickerContext'

describe('practice', () => {
  it('presets the surfaces, gravel taking mixed too', () => {
    expect(practiceSurfaces(Practice.ROAD)).toEqual([SurfaceType.ROAD])
    expect(practiceSurfaces(Practice.GRAVEL)).toEqual([SurfaceType.GRAVEL, SurfaceType.MIXED])
    expect(practiceSurfaces(Practice.MTB)).toEqual([SurfaceType.MTB])
  })

  it('maps the practice to the same-named surface and generator type', () => {
    for (const p of Object.values(Practice)) {
      expect(practiceSurfaceType(p)).toBe(p)
      expect(practiceGeneratorType(p)).toBe(p)
    }
  })

  it('maps road to the fast-bike profile', () => {
    expect(practiceRouterProfile(Practice.ROAD)).toBe(RouterProfile.FASTBIKE)
    expect(practiceRouterProfile(Practice.GRAVEL)).toBe(RouterProfile.GRAVEL)
    expect(practiceRouterProfile(Practice.MTB)).toBe(RouterProfile.MTB)
  })
})

describe('compassToWindDirection', () => {
  it('spells out the eight sectors', () => {
    const expected = {
      N: 'NORTH',
      NE: 'NORTH_EAST',
      E: 'EAST',
      SE: 'SOUTH_EAST',
      S: 'SOUTH',
      SW: 'SOUTH_WEST',
      W: 'WEST',
      NW: 'NORTH_WEST',
    }
    for (const c of Object.values(CompassPoint)) {
      expect(compassToWindDirection(c)).toBe(expected[c])
    }
  })
})
