import { describe, expect, it } from 'vitest'
import { geoPointOf, metersBetween, routeGap } from './rideRouteGap'

const origin = { lat: 45, lng: 5 }
// ~111.19 m per 0.001 degree of latitude
const northOf = (meters: number) => ({ lat: 45 + meters / 111194.9, lng: 5 })

describe('routeGap', () => {
  it('checks nothing without a ride start', () => {
    expect(routeGap({}, { start: northOf(5000), end: northOf(9000) })).toBeUndefined()
  })

  it('reports from 501 m only', () => {
    expect(metersBetween(origin, northOf(499))).toBeCloseTo(499, 0)
    expect(routeGap({ start: origin, end: origin }, { start: northOf(499) })).toBeUndefined()
    const exactly = northOf(500)
    expect(
      routeGap({ start: origin, end: origin }, { start: exactly }, metersBetween(origin, exactly))
    ).toBeUndefined()
    const gap = routeGap({ start: origin, end: origin }, { start: northOf(501) })
    expect(gap?.start).toBeCloseTo(501, 0)
    expect(gap?.end).toBeUndefined()
  })

  it('compares the end to the start when the ride has no finish (loop)', () => {
    const gap = routeGap({ start: origin }, { start: origin, end: northOf(800) })
    expect(gap?.endIsLoop).toBe(true)
    expect(gap?.end).toBeCloseTo(800, 0)
  })

  it('compares the end to the finish place when there is one', () => {
    const finish = northOf(3000)
    expect(routeGap({ start: origin, end: finish }, { end: finish })).toBeUndefined()
    const gap = routeGap({ start: origin, end: finish }, { end: origin })
    expect(gap?.endIsLoop).toBe(false)
    expect(gap?.end).toBeCloseTo(3000, 0)
  })

  it('skips a missing route start or end', () => {
    expect(routeGap({ start: origin }, {})).toBeUndefined()
    const gap = routeGap({ start: origin }, { end: northOf(900) })
    expect(gap?.start).toBeUndefined()
    expect(gap?.end).toBeDefined()
  })
})

describe('geoPointOf', () => {
  it('reads GeoJSON [lon, lat]', () => {
    expect(geoPointOf({ coordinates: [5, 45] })).toEqual({ lat: 45, lng: 5 })
  })
  it('rejects malformed points', () => {
    expect(geoPointOf({ coordinates: [] })).toBeUndefined()
    expect(geoPointOf({ coordinates: [Number.NaN, 1] })).toBeUndefined()
    expect(geoPointOf({})).toBeUndefined()
    expect(geoPointOf(null)).toBeUndefined()
    expect(geoPointOf(undefined)).toBeUndefined()
  })
})
