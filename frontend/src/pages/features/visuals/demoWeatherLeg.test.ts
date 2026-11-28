import { describe, expect, it } from 'vitest'
import { windPhases } from '@/components/weather/windPhases'
import { mapCheckpoints, windShares } from '@/lib/weatherOnRoute'
import { DEMO_CHECKPOINTS } from './demoMapData'
import { DEMO_LEG, DEMO_WEATHER_TRACKS, compassOf } from './demoWeatherLeg'

describe('demo weather leg', () => {
  it('cuts the route in four wind phases, the last two tail stretches merged', () => {
    const phases = windPhases(DEMO_LEG.segments, DEMO_LEG.checkpoints)
    expect(phases.map((p) => p.relativeWind)).toEqual(['CROSS', 'HEAD', 'CROSS', 'TAIL'])
    expect(phases[3].fromDistance).toBe(45287)
    expect(phases[3].toDistance).toBe(69589)
  })

  it('sums the wind shares of the data', () => {
    const shares = Object.fromEntries(windShares(DEMO_LEG).map((s) => [s.relativeWind, s.length]))
    expect(shares).toEqual({ TAIL: 24302, CROSS: 30284, HEAD: 15003 })
  })

  it('places every checkpoint on its own vertex', () => {
    const markers = mapCheckpoints(DEMO_WEATHER_TRACKS, DEMO_LEG.checkpoints)
    expect(markers).toHaveLength(6)
    markers.forEach((marker, i) => {
      expect(marker.longitude).toBeCloseTo(DEMO_CHECKPOINTS[i].position[0], 6)
      expect(marker.latitude).toBeCloseTo(DEMO_CHECKPOINTS[i].position[1], 6)
    })
  })

  it('measures the track from 0 to the route length, never backwards', () => {
    const coordinates = DEMO_WEATHER_TRACKS[0].line.coordinates
    const distances = coordinates.map((c) => c[3] as number)
    expect(distances[0]).toBe(0)
    expect(distances[distances.length - 1]).toBe(69589)
    distances.slice(1).forEach((d, i) => expect(d).toBeGreaterThanOrEqual(distances[i]))
  })

  it('reads the compass', () => {
    expect(compassOf(248)).toBe('W')
    expect(compassOf(325)).toBe('NW')
  })
})
