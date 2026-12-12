import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { GetRoutesBulkParams } from '@/api/dto'
import {
  ROUTES_BULK_MAX_GEOMETRIES,
  ROUTES_BULK_MAX_SLUGS,
  routesBulkChunkSize,
  useRoutesBulk,
} from './useRoutesBulk'
import { prefetchRoutesBulkChunked } from '@/config/prefetchHelpers'

const prefetched: GetRoutesBulkParams[] = []

vi.mock('@/api/endpoints/routes/routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/routes/routes')>()),
  prefetchGetRoutesBulkQuery: async (
    _client: QueryClient,
    _teamSlug: string,
    params: GetRoutesBulkParams
  ) => {
    prefetched.push(params)
  },
}))

const slugs = (n: number) =>
  Array.from({ length: n }, (_, i) => `route-${String(i).padStart(2, '0')}`)

/** The `slug` params of every bulk query the hook registers, without fetching anything. */
function hookChunks(slug: string[], geometry?: boolean): string[][] {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  renderHook(
    () =>
      useRoutesBulk('team', geometry === undefined ? { slug } : { slug, geometry }, {
        enabled: false,
      }),
    { wrapper }
  )
  return client
    .getQueryCache()
    .getAll()
    .map((q) => (q.queryKey[1] as GetRoutesBulkParams).slug ?? [])
}

describe('routesBulkChunkSize (docs/LEDGER_*.md API-27)', () => {
  it('chunks at the geometry cap unless the call asks for no geometry', () => {
    expect(routesBulkChunkSize()).toBe(ROUTES_BULK_MAX_GEOMETRIES)
    expect(routesBulkChunkSize(true)).toBe(ROUTES_BULK_MAX_GEOMETRIES)
    expect(routesBulkChunkSize(false)).toBe(ROUTES_BULK_MAX_SLUGS)
  })

  it('mirrors both caps the contract announces', () => {
    const contract = JSON.parse(
      readFileSync(resolve(__dirname, '../../../contracts/openapi.json'), 'utf8')
    )
    const bulk = contract.paths['/api/teams/{teamSlug}/routes/bulk'].get
    const slugParam = bulk.parameters.find((p: { name: string }) => p.name === 'slug')
    expect(slugParam.description).toContain(`Capped at ${ROUTES_BULK_MAX_SLUGS},`)
    expect(slugParam.description).toContain(`at ${ROUTES_BULK_MAX_GEOMETRIES} when 'geometry'`)
  })
})

describe('useRoutesBulk chunking', () => {
  it('splits 31 slugs with geometry into 15, 15 and 1', () => {
    expect(hookChunks(slugs(31)).map((c) => c.length)).toEqual([15, 15, 1])
    expect(hookChunks(slugs(31), true).map((c) => c.length)).toEqual([15, 15, 1])
  })

  it('keeps 31 slugs without geometry in one call', () => {
    expect(hookChunks(slugs(31), false).map((c) => c.length)).toEqual([31])
  })

  it('keeps every slug, in order', () => {
    expect(hookChunks(slugs(31)).flat()).toEqual(slugs(31))
  })
})

describe('prefetchRoutesBulkChunked', () => {
  it.each([undefined, true, false])(
    'prefetches the same chunks the hook queries (geometry %s)',
    async (geometry) => {
      prefetched.length = 0
      const params = geometry === undefined ? undefined : { geometry }
      await prefetchRoutesBulkChunked(new QueryClient(), 'team', slugs(31), params)
      expect(prefetched.map((p) => p.slug)).toEqual(hookChunks(slugs(31), geometry))
    }
  )
})
