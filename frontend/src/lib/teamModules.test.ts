import { describe, expect, it } from 'vitest'
import { hasAgenda, hasRides, hasTrips, homeTypeFilters } from './teamModules'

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

describe('homeTypeFilters (WEB-331)', () => {
  const team = (
    enableRides: boolean,
    enablePosts: boolean,
    enableTrips: boolean,
    enableRoutes = true
  ) => ({
    enableRides,
    enablePosts,
    enableTrips,
    enableRoutes,
  })

  it('offers every kind while no team is known', () => {
    expect(homeTypeFilters([])).toEqual(['all', 'ride', 'post', 'trip'])
  })

  it('drops the posts when no team has them', () => {
    expect(homeTypeFilters([team(true, false, true), team(true, false, false)])).toEqual([
      'all',
      'ride',
      'trip',
    ])
  })

  it('keeps a kind one team of several has', () => {
    expect(homeTypeFilters([team(false, false, false), team(true, true, false)])).toEqual([
      'all',
      'ride',
      'post',
    ])
  })

  it('needs the routes for rides and trips', () => {
    expect(homeTypeFilters([team(true, true, true, false)])).toEqual(['all', 'post'])
  })

  it('keeps the kind the URL chose', () => {
    expect(homeTypeFilters([team(true, false, true)], 'post')).toEqual([
      'all',
      'ride',
      'post',
      'trip',
    ])
  })
})
