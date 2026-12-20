import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  GeneratedRouteDto,
  GeoPoint,
  RouteGeneratorCatalogResponse,
  TeamDetailDto,
} from '@/api/dto'

const catalogMock = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/route-generator/route-generator', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/route-generator/route-generator')>()),
  getRouteGeneratorCatalog: catalogMock,
}))

import { useRouteGeneratorCatalog } from './useRouteGeneratorCatalog'

const TEAM = { slug: 'velo-club' } as TeamDetailDto
const USUAL: GeoPoint = { lat: 45, lng: 5 }

const route: GeneratedRouteDto = {
  polyline: '_p~iF~ps|U',
  fingerprint: '0123456789abcdef',
  distanceM: 81000,
  ascentM: 600,
  descentM: 600,
  teamShare: 0.4,
  unpavedShare: 0,
  sharedM: 0,
  crossings: 0,
  bounds: { minLat: 45, minLon: 5, maxLat: 45.1, maxLon: 5.1 },
}

const response = (
  over: Partial<RouteGeneratorCatalogResponse> = {}
): RouteGeneratorCatalogResponse => ({
  type: 'ROAD',
  distanceKm: 80,
  start: USUAL,
  preparedAt: '2026-12-14T03:10:00Z',
  routes: [{ bearing: 'N', route }],
  ...over,
})

function renderCatalog(start: GeoPoint | undefined) {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  return renderHook(
    () => useRouteGeneratorCatalog(TEAM, { type: 'ROAD', distanceKm: 75, start, enabled: true }),
    { wrapper }
  )
}

// The usual start stands for the night's loops within 200 m (the backend's START_MOVED_M): a
// start clearly on either side of that edge, not at it, so the test holds the rule, not a formula.
describe('useRouteGeneratorCatalog (WEB-312)', () => {
  beforeEach(() => {
    catalogMock.mockReset().mockResolvedValue(response())
  })

  it('shows the loops from a start about 145 m off the usual one', async () => {
    const { result } = renderCatalog({ lat: 45.0013, lng: 5 })
    await waitFor(() => expect(result.current).not.toBeNull())
    // The band served, not the distance asked
    expect(result.current).toEqual({
      routes: [{ bearing: 'N', route }],
      band: 80,
      preparedAt: '2026-12-14T03:10:00Z',
    })
  })

  it('shows nothing from a start about 255 m off the usual one', async () => {
    const { result } = renderCatalog({ lat: 45.0023, lng: 5 })
    await waitFor(() => expect(catalogMock).toHaveBeenCalled())
    // Let the answer land before judging the result
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(result.current).toBeNull()
  })

  it('shows nothing when the answer names no usual start', async () => {
    catalogMock.mockResolvedValue(response({ start: undefined }))
    const { result } = renderCatalog(USUAL)
    await waitFor(() => expect(catalogMock).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(result.current).toBeNull()
  })
})
