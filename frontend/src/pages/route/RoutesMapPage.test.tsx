import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { RoutesTileMapProps } from '@/components/route/RoutesTileMap'

const seen = vi.hoisted(() => ({
  map: undefined as unknown,
  role: null as string | null,
  platformAdmin: false,
}))

vi.mock('@/api/endpoints/teams/teams', () => ({
  useGetTeam: () => ({
    data: { slug: 'les-vagabonds', role: seen.role, enableRoutes: true },
    isLoading: false,
  }),
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useGetRoutesBounds: () => ({ data: undefined, isLoading: false }),
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) => selector(undefined),
  selectIsPlatformAdmin: () => seen.platformAdmin,
}))
vi.mock('@/config/prefetchHelpers', () => ({ prefetchTeamTags: vi.fn() }))
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => undefined }))
vi.mock('@/components/team/TeamLayout', () => ({
  TeamLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/route/RouteFilterPanel', () => ({ RouteFilterPanel: () => null }))
vi.mock('@/components/route/RoutesListHeader', () => ({ RoutesListHeader: () => null }))
vi.mock('@/components/route/RouteViewSwitch', () => ({ RouteViewSwitch: () => null }))
vi.mock('@/components/tag', () => ({ TagFilter: () => null }))
vi.mock('@/components/route/RoutesTileMap', () => ({
  RoutesTileMap: (props: unknown) => {
    seen.map = props
    return null
  },
}))

import { RoutesMapPage } from './RoutesMapPage'

const map = () => seen.map as RoutesTileMapProps

const Search = () => <output>{useLocation().search}</output>

const open = (search = '') =>
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={[`/equipes/les-vagabonds/parcours/carte${search}`]}>
        <Search />
        <Routes>
          <Route path="/equipes/:teamSlug/parcours/carte" element={<RoutesMapPage />} />
        </Routes>
      </MemoryRouter>
    </MantineProvider>
  )

afterEach(() => {
  cleanup()
  seen.map = undefined
  seen.role = null
  seen.platformAdmin = false
})

describe('RoutesMapPage, heat map (API-216)', () => {
  it('offers a member the heat map, with the filters of the traces', () => {
    seen.role = 'MEMBER'
    open('?q=col')
    expect(map().heat).toMatchObject({ teamSlug: 'les-vagabonds', mode: 'traces' })
    expect(map().heat?.tilesUrl).toContain(
      '/api/teams/les-vagabonds/routes/tiles/heat/{z}/{x}/{y}.mvt?search=col'
    )
  })

  it('offers it to a platform admin who is no member, as the tile does', () => {
    seen.platformAdmin = true
    open()
    expect(map().heat).toBeDefined()
  })

  it('never offers it to anyone else, not even through a shared link', () => {
    open('?color=heat')
    expect(map().heat).toBeUndefined()
    expect(map().tilesUrl).not.toContain('heat')
  })

  it('opens in the mode of the URL, an unknown one being the traces', () => {
    seen.role = 'MEMBER'
    open('?color=heat')
    expect(map().heat?.mode).toBe('heat')
    cleanup()
    open('?color=wind')
    expect(map().heat?.mode).toBe('traces')
  })

  it('writes the mode in the URL beside the filters, and takes it off for the traces', () => {
    seen.role = 'MEMBER'
    open('?q=col')
    act(() => map().heat!.onModeChange('heat'))
    expect(screen.getByRole('status')).toHaveTextContent('?q=col&color=heat')
    act(() => map().heat!.onModeChange('traces'))
    expect(screen.getByRole('status').textContent).toBe('?q=col')
  })
})
