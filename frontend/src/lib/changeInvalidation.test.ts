import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import type { ChangeEventDto } from '@/api/dto'
import { invalidateComputedQueries, invalidateForChange } from './changeInvalidation'

/** A real client holding one query per key; `stale` lists those the change marked invalid. */
function setup(keys: string[]) {
  const client = new QueryClient()
  keys.forEach((k) => client.setQueryData([k], { k }))
  const stale = () => keys.filter((k) => client.getQueryState([k])?.isInvalidated)
  return { client, stale }
}

const T = '/api/teams/t'
const KEYS = [
  `${T}/rides/r`,
  `${T}/rides/r/weather`,
  `${T}/rides/r/groups`,
  `${T}/rides/other`,
  `${T}/rides`,
  `${T}/trips/tr`,
  `${T}/trips/tr/weather`,
  `${T}/routes/ro`,
  `${T}/routes`,
  `${T}/routes/bulk`,
  `${T}/publications`,
  `${T}/dashboard`,
  '/api/publications',
  '/api/gpx-previews/p1',
  '/api/gpx-previews/p1/weather',
  '/api/gpx-previews/p10',
  '/api/auth/refresh',
  '/api/notifications',
  '/api/users/me',
]

const change = (c: Partial<ChangeEventDto> & Pick<ChangeEventDto, 'type' | 'natures'>) =>
  ({ id: 'x', ...c }) as ChangeEventDto

describe('invalidateForChange', () => {
  it('WEATHER on a ride: only its weather', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(
      client,
      change({ type: 'RIDE', team: 't', slug: 'r', natures: ['WEATHER'] })
    )
    expect(stale()).toEqual([`${T}/rides/r/weather`])
  })

  it('WEATHER on a trip: only its weather', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(
      client,
      change({ type: 'TRIP', team: 't', slug: 'tr', natures: ['WEATHER'] })
    )
    expect(stale()).toEqual([`${T}/trips/tr/weather`])
  })

  it('THUMBNAIL on a ride: the ride and the lists of the team', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(
      client,
      change({ type: 'RIDE', team: 't', slug: 'r', natures: ['THUMBNAIL'] })
    )
    expect(stale()).toEqual([
      `${T}/rides/r`,
      `${T}/rides/r/weather`,
      `${T}/rides/r/groups`,
      `${T}/rides`,
      `${T}/publications`,
      `${T}/dashboard`,
      '/api/publications',
    ])
  })

  it('EDITED on a ride: the ride with its weather, the publications and the dashboard', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(client, change({ type: 'RIDE', team: 't', slug: 'r', natures: ['EDITED'] }))
    expect(stale()).toEqual(
      expect.arrayContaining([
        `${T}/rides/r`,
        `${T}/rides/r/weather`,
        `${T}/publications`,
        `${T}/dashboard`,
      ])
    )
    expect(stale()).not.toContain(`${T}/rides/other`)
    expect(stale()).not.toContain(`${T}/trips/tr`)
  })

  it('TRACK or ELEVATION_HD on a route: the route queries, bulk included, and the rides and trips', () => {
    for (const nature of ['TRACK', 'ELEVATION_HD']) {
      const { client, stale } = setup(KEYS)
      invalidateForChange(
        client,
        change({ type: 'ROUTE', team: 't', slug: 'ro', natures: [nature] })
      )
      expect(stale()).toEqual(
        expect.arrayContaining([
          `${T}/routes/ro`,
          `${T}/routes`,
          `${T}/routes/bulk`,
          `${T}/rides/r`,
          `${T}/rides/r/weather`,
          `${T}/trips/tr/weather`,
          `${T}/publications`,
        ])
      )
      expect(stale()).not.toContain('/api/auth/refresh')
      expect(stale()).not.toContain('/api/gpx-previews/p1')
    }
  })

  it('EDITED on a route: the route queries and what embeds it, not the publications', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(
      client,
      change({ type: 'ROUTE', team: 't', slug: 'ro', natures: ['EDITED'] })
    )
    expect(stale()).toEqual(expect.arrayContaining([`${T}/routes/ro`, `${T}/routes/bulk`]))
    expect(stale()).not.toContain(`${T}/publications`)
  })

  it('PREVIEW: everything under that preview, not another whose id starts alike', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(client, change({ type: 'PREVIEW', id: 'p1', natures: ['WEATHER'] }))
    expect(stale()).toEqual(['/api/gpx-previews/p1', '/api/gpx-previews/p1/weather'])
  })

  it('a team-less signal that is not a preview invalidates every computed query', () => {
    const { client, stale } = setup(KEYS)
    invalidateForChange(client, change({ type: 'RIDE', natures: ['EDITED'] }))
    expect(stale()).not.toContain('/api/auth/refresh')
    expect(stale()).toContain(`${T}/rides/r`)
  })
})

describe('invalidateForChange, ROUTE', () => {
  it.each(['EDITED', 'THUMBNAIL'])(
    '%s: the trips and rides embedding the route follow',
    (nature) => {
      const { client, stale } = setup(KEYS)
      invalidateForChange(
        client,
        change({ type: 'ROUTE', team: 't', slug: 'ro', natures: [nature] })
      )
      expect(stale()).toContain(`${T}/trips/tr`)
      expect(stale()).toContain(`${T}/rides/r`)
      expect(stale()).toContain(`${T}/routes/bulk`)
    }
  )
})

describe('invalidateComputedQueries', () => {
  it('marks the computed queries, not the session nor the notifications', () => {
    const { client, stale } = setup(KEYS)
    invalidateComputedQueries(client)
    expect(stale()).toEqual(
      KEYS.filter((k) => !['/api/auth/refresh', '/api/notifications', '/api/users/me'].includes(k))
    )
  })
})
