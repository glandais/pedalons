import { describe, expect, it } from 'vitest'
import { hasAgenda, hasRides, hasTrips } from './teamModules'

describe('teamModules (WEB-332)', () => {
  it.each([
    // rides, trips, routes → hasRides, hasTrips, hasAgenda
    [true, true, true, true, true, true],
    [true, false, true, true, false, true],
    [false, true, true, false, true, true],
    [false, false, true, false, false, false],
    [true, true, false, false, false, false],
    [true, false, false, false, false, false],
    [false, true, false, false, false, false],
  ])(
    'rides %s, trips %s, routes %s',
    (enableRides, enableTrips, enableRoutes, rides, trips, agenda) => {
      const team = { enableRides, enableTrips, enableRoutes }
      expect(hasRides(team)).toBe(rides)
      expect(hasTrips(team)).toBe(trips)
      expect(hasAgenda(team)).toBe(agenda)
    }
  )
})
