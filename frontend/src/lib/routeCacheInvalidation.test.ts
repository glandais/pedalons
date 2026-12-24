import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import {
  getCountAllRoutesQueryKey,
  getCountRoutesQueryKey,
  getGetAllRoutesBoundsQueryKey,
  getGetRoutesBoundsQueryKey,
  getListAllRoutesQueryKey,
  getListRoutesQueryKey,
} from '@/api/endpoints/routes/routes'
import { getGetRouteRetouchOfferQueryKey } from '@/api/endpoints/route-generator/route-generator'
import { getGetTemplateQueryKey } from '@/api/endpoints/ride-templates/ride-templates'
import { invalidateRouteQueries } from './routeCacheInvalidation'

describe('invalidateRouteQueries', () => {
  it('reaches the cross-team route list, count and bounds, whatever their filters', () => {
    const queryClient = new QueryClient()
    const keys = [
      getListRoutesQueryKey('velo', { page: 0 }),
      getCountRoutesQueryKey('velo', {}),
      getGetRoutesBoundsQueryKey('velo', {}),
      getListAllRoutesQueryKey({ page: 1 }),
      getCountAllRoutesQueryKey({}),
      getGetAllRoutesBoundsQueryKey({}),
    ]
    for (const key of keys) queryClient.setQueryData(key, {})

    invalidateRouteQueries(queryClient, 'velo')

    for (const key of keys) {
      expect(queryClient.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true)
    }
  })

  it("reaches the route's retouch offer, which carries the old track's bounds (WEB-212)", () => {
    const queryClient = new QueryClient()
    const offer = getGetRouteRetouchOfferQueryKey('velo', 'col')
    const another = getGetRouteRetouchOfferQueryKey('velo', 'autre-col')
    queryClient.setQueryData(offer, { available: false, operations: [] })
    queryClient.setQueryData(another, { available: false, operations: [] })

    invalidateRouteQueries(queryClient, 'velo', 'col')

    expect(queryClient.getQueryState(offer)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(another)?.isInvalidated).toBe(false)
  })

  it('forgets the ride templates, which name the routes of their groups (API-339)', () => {
    const queryClient = new QueryClient()
    const template = getGetTemplateQueryKey('velo', 'dimanche')
    queryClient.setQueryData(template, { groups: [{ routeSlug: 'col' }] } as never)

    invalidateRouteQueries(queryClient, 'velo', 'col')

    expect(queryClient.getQueryState(template)).toBeUndefined()
  })

  it('leaves another team alone', () => {
    const queryClient = new QueryClient()
    const other = getListRoutesQueryKey('autre')
    queryClient.setQueryData(other, { routes: [], total: 0, page: 0, size: 20 })

    invalidateRouteQueries(queryClient, 'velo')

    expect(queryClient.getQueryState(other)?.isInvalidated).toBe(false)
  })
})
