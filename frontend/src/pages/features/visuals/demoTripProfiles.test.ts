import { describe, expect, it } from 'vitest'
import { DEMO_TRIP_PROFILES, TRIP_STEP_M } from './demoTripProfiles'

// Length (km), ascent (m), start and end altitude (m), as the features.demo.trip.* texts say
const STAGES = [
  [78, 1350, 350, 375],
  [84, 1720, 375, 250],
  [66, 820, 250, 120],
  [58, 640, 120, 60],
]

describe('demo trip profiles', () => {
  it('match the texts and stay under 9 %', () => {
    expect(DEMO_TRIP_PROFILES).toHaveLength(STAGES.length)
    DEMO_TRIP_PROFILES.forEach((profile, stage) => {
      const [km, ascent, start, end] = STAGES[stage]
      const steps = profile.slice(1).map((e, i) => e - profile[i])
      const up = steps.filter((d) => d > 0).reduce((sum, d) => sum + d, 0)
      expect((steps.length * TRIP_STEP_M) / 1000).toBe(km)
      expect(Math.abs(up - ascent) / ascent).toBeLessThan(0.05)
      expect([profile[0], profile[profile.length - 1]]).toEqual([start, end])
      expect(Math.max(...steps.map(Math.abs)) / TRIP_STEP_M).toBeLessThan(0.09)
    })
  })

  it('starts each stage where the previous one ends', () => {
    DEMO_TRIP_PROFILES.slice(1).forEach((profile, i) => {
      const previous = DEMO_TRIP_PROFILES[i]
      expect(profile[0]).toBe(previous[previous.length - 1])
    })
  })
})
