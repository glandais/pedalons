import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

/**
 * The three lists whose error said « Erreur lors du chargement » or « Réessayez » with no button
 * (DL12) — the home feed, every route, the people taking part — now say « Chargement impossible »
 * with « Réessayer », and so do « Mes fichiers GPX » (WEB-391); the people's search that finds nobody names it and offers to clear it (DL20, RL10).
 */

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
    Translation: ({ children }: { children: (t: typeof frenchT) => ReactNode }) =>
      children(frenchT),
  }
})
vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/components/route/RouteFilterPanel', () => ({ RouteFilterPanel: () => null }))
vi.mock('@/components/route/RouteViewSwitch', () => ({ RouteViewSwitch: () => null }))
vi.mock('@/components/common/MembershipSelect', () => ({ MembershipSelect: () => null }))

const state = vi.hoisted(() => ({ list: {} as Record<string, unknown> }))

vi.mock('@/pages/route/allRouteListData', async () => {
  const { routeFiltersSchema } = await import('@/hooks/filters/routeFilters')
  return {
    useAllRouteListData: () => ({
      filters: { ...routeFiltersSchema.parse({}), membership: 'all' },
      setFilters: () => {},
      filtersOpen: false,
      setFiltersOpen: () => {},
      handleFiltersChange: () => {},
      handlePageChange: () => {},
      hasFiltersOrSearch: false,
      clearFilters: () => {},
      routes: state.list,
      density: 'card',
      totalPages: 1,
    }),
  }
})
vi.mock('@/pages/gpxtool/gpxPreviewListData', () => ({
  useGpxPreviewListData: () => ({
    filters: { page: 0 },
    setFilters: () => {},
    previews: state.list,
    totalPages: 0,
  }),
}))
vi.mock('@/api/endpoints/rides/rides', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/rides/rides')>()),
  useGetRideParticipants: () => state.list,
}))

import { MyGpxPreviewsPage } from '@/pages/gpxtool/MyGpxPreviewsPage'
import { AllRoutesPage } from '@/pages/route/AllRoutesPage'
import { HomeFeedSection } from './home/HomeFeedSection'
import { ParticipantList } from './ride/ParticipantList'

const query = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isLoading: false,
  isPending: false,
  isPaused: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...over,
})

function renderIt(element: ReactNode) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{element}</MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

beforeEach(() => {
  state.list = query({ isError: true, error: new Error('Network Error') })
})
afterEach(cleanup)

function expectRetry() {
  expect(screen.getByText('Chargement impossible')).toBeTruthy()
  expect(screen.queryByText('Erreur lors du chargement')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect((state.list as { refetch: () => void }).refetch).toHaveBeenCalled()
}

const participantProps = {
  source: { kind: 'ride' as const, teamSlug: 'vc', rideSlug: 'mardi' },
  count: 4,
  page: 0,
  onPageChange: () => {},
}

describe('an error a list can retry (DL12)', () => {
  it('every route', () => {
    renderIt(<AllRoutesPage />)
    expectRetry()
  })

  it('the home feed', () => {
    const feed = {
      membershipDefault: 'all',
      filters: { page: 0, filter: 'all', scope: 'all', membership: 'all' },
      setFilters: () => {},
      publications: state.list,
      totalPages: 0,
    } as never
    renderIt(<HomeFeedSection feed={feed} title="Fil" />)
    expectRetry()
  })

  it('my GPX files, never « aucun fichier » (WEB-391)', () => {
    renderIt(<MyGpxPreviewsPage />)
    expect(screen.queryByText(/^Vous n'avez aucun fichier/)).toBeNull()
    expectRetry()
  })

  it('the people taking part', () => {
    renderIt(
      <ParticipantList
        {...participantProps}
        search={undefined}
        searchInput=""
        onSearchInputChange={() => {}}
      />
    )
    expect(screen.queryByText(/n'a pas pu être chargée/)).toBeNull()
    expectRetry()
  })
})

describe('a read held back offline is not an empty list (WEB-395)', () => {
  beforeEach(() => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    state.list = query({ isPending: true, isPaused: true })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const feed = () =>
    ({
      membershipDefault: 'all',
      filters: { page: 0, filter: 'all', scope: 'all', membership: 'all' },
      setFilters: () => {},
      publications: state.list,
      totalPages: 0,
    }) as never

  it.each([
    ['every route', () => <AllRoutesPage />],
    ['the home feed', () => <HomeFeedSection feed={feed()} title="Fil" />],
    [
      'the people taking part',
      () => (
        <ParticipantList
          {...participantProps}
          search={undefined}
          searchInput=""
          onSearchInputChange={() => {}}
        />
      ),
    ],
  ])('%s', (_, element) => {
    renderIt(element())
    expect(screen.getByText('Pas de connexion')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect((state.list as { refetch: () => void }).refetch).toHaveBeenCalled()
  })
})

describe('a search of the people that finds nobody (DL20, RL10)', () => {
  it('names the search and offers « Effacer les filtres »', () => {
    state.list = query({ data: { participants: [], total: 0 } })
    const onSearchInputChange = vi.fn()
    renderIt(
      <ParticipantList
        {...participantProps}
        search="zoé"
        searchInput="zoé"
        onSearchInputChange={onSearchInputChange}
      />
    )
    expect(screen.getByRole('heading', { name: 'Aucune personne pour ces filtres' })).toBeTruthy()
    expect(screen.getByText('Rien ne correspond à : « zoé ».')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }))
    expect(onSearchInputChange).toHaveBeenCalledWith('')
  })
})

describe('the home feed reads in two sections when it holds rides or trips (RL15)', () => {
  const feedOf = (filter: string, data: Record<string, unknown>) =>
    ({
      membershipDefault: 'all',
      filters: { page: 0, size: 12, filter, scope: 'all', membership: 'all' },
      setFilters: () => {},
      publications: query({ data }),
      totalPages: 4,
    }) as never

  it('« Tout »: « À venir » counts rides and trips, « Plus tôt » publications; no list count', async () => {
    const { ride, post } = await import('@/dev/cardGallery/fixtures')
    renderIt(
      <HomeFeedSection
        feed={feedOf('all', {
          publications: [ride({}, { id: 'r' }), post({ id: 'p', name: 'Bilan' })],
          total: 47,
          upcomingTotal: 1,
          page: 0,
          size: 12,
        })}
        title="Fil"
      />
    )
    expect(screen.getByRole('region', { name: 'À venir' }).textContent).toContain(
      '1 sortie ou voyage'
    )
    const earlier = screen.getByRole('region', { name: 'Plus tôt' })
    expect(earlier.textContent).toContain('46 publications')
    expect(earlier.textContent).toContain('Bilan')
    expect(screen.queryByText('47 publications')).toBeNull()
  })

  it('« Publications » alone: no sections, the list count', async () => {
    const { post } = await import('@/dev/cardGallery/fixtures')
    renderIt(
      <HomeFeedSection
        feed={feedOf('post', { publications: [post({ id: 'p' })], total: 47, page: 0, size: 12 })}
        title="Fil"
      />
    )
    expect(screen.queryByRole('region', { name: 'À venir' })).toBeNull()
    expect(screen.getByText('47 publications')).toBeTruthy()
  })
})
