import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  route: undefined as unknown,
  isAuthenticated: true,
  held: false,
  purge: vi.fn(),
}))

vi.mock('./routeDetailData', () => ({
  useRouteDetailData: () => ({
    route: {
      data: state.route,
      isLoading: false,
      isPending: state.held,
      isPaused: state.held,
      error: null,
      refetch: () => {},
    },
    team: { data: undefined },
  }),
}))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useGetRouteUsages: () => ({ data: { usages: [], hiddenCount: 2 } }),
  useDeleteRoute: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUndeleteRoute: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePurgeRoute: () => ({ mutate: state.purge, isPending: false }),
  getGetRouteQueryKey: (teamSlug: string, slug: string) => ['route', teamSlug, slug],
  useDuplicateRoute: () => ({ mutate: vi.fn(), isPending: false }),
  useCreatePreviewFromRoute: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/api/endpoints/gpx-previews/gpx-previews', () => ({
  getListMyPreviewsQueryKey: () => ['/api/gpx-previews'],
}))
vi.mock('../../components/routeRetouch/useRouteRetouchOffer', () => ({
  useRouteRetouchOffer: () => ({ data: undefined }),
}))
vi.mock('../../components/routeRetouch/RouteRetouchButton', () => ({
  RouteRetouchButton: () => <button type="button">Retoucher</button>,
}))
vi.mock('../../components/routeRetouch/RouteRetouchModal', () => ({
  RouteRetouchModal: () => null,
}))
vi.mock('@/components/route/GpsMenuButton', () => ({
  GpsMenuButton: () => <button type="button">GPS</button>,
}))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: () => null,
}))
vi.mock('../../components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: () => null,
}))
vi.mock('../../components/route/RouteDetailView', () => ({ RouteDetailView: () => null }))
vi.mock('../../components/route/RouteUsages', () => ({ RouteUsages: () => null }))
vi.mock('../../components/comment', () => ({ CommentSection: () => null }))
vi.mock('../../components/team/TeamContextBanner', () => ({ TeamContextBanner: () => null }))
vi.mock('../../components/common/MediaDisplay', () => ({ MediaDisplay: () => null }))
vi.mock('../../components/common/EntityLogo', () => ({ EntityLogo: () => null }))

import { ApiClientError } from '@/lib/apiError'
import { RouteDetailPage } from './RouteDetailPage'

const makeRoute = (overrides: Record<string, unknown> = {}) => ({
  id: 'r1',
  slug: 'boucle',
  name: 'Boucle des étangs',
  deleted: false,
  team: { slug: 'copains', name: 'Les Copains', accessible: true },
  permissions: { canEdit: true, canDelete: true, canComment: false },
  media: { assets: { gpx: { url: '/x.gpx' } } },
  gpsSyncStatuses: [],
  tracks: [],
  ...overrides,
})

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <MemoryRouter initialEntries={['/teams/copains/routes/boucle']}>
          <Routes>
            <Route path="/teams/:teamSlug/routes/:routeSlug" element={<RouteDetailPage />} />
          </Routes>
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

describe('RouteDetailPage header (WEB-206)', () => {
  beforeEach(() => {
    state.isAuthenticated = true
    state.route = makeRoute()
  })
  afterEach(cleanup)

  it('gives an editor « Modifier » as a link and the other actions in the menu', async () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'Modifier' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Dupliquer' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    expect(await screen.findByRole('menuitem', { name: 'Dupliquer', hidden: true })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Supprimer', hidden: true })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Restaurer', hidden: true })).toBeNull()
  })

  it('says before deleting how many hidden rides or trips use the route (API-250)', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Supprimer', hidden: true }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('route-hidden-usages')).toHaveTextContent(
      '2 sorties ou voyages que vous ne voyez pas'
    )
    expect(within(dialog).getByRole('button', { name: 'Supprimer' })).toBeEnabled()
  })

  it('offers a deleted route only « Restaurer » and « Supprimer définitivement »', async () => {
    state.route = makeRoute({ deleted: true })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    expect(await screen.findByRole('menuitem', { name: 'Restaurer', hidden: true })).toBeTruthy()
    expect(
      screen.getByRole('menuitem', { name: 'Supprimer définitivement', hidden: true })
    ).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Dupliquer', hidden: true })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Supprimer', hidden: true })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Retoucher' })).toBeNull()
  })

  it('offers a signed-in reader who cannot edit a copy, not « Modifier »', () => {
    state.route = makeRoute({
      permissions: { canEdit: false, canDelete: false, canComment: false },
    })
    renderPage()
    expect(screen.getByRole('button', { name: 'Modifier une copie' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Modifier' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Options de gestion' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Retoucher' })).toBeTruthy()
  })
})

describe('RouteDetailPage offline (WEB-395)', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    state.held = false
  })

  it('says « Pas de connexion », not « introuvable », of a read held back', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    state.held = true
    state.route = undefined
    renderPage()
    expect(screen.getByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
  })
})

describe('RouteDetailPage permanent deletion', () => {
  beforeEach(() => {
    state.isAuthenticated = true
    state.route = makeRoute({ deleted: true })
    state.purge.mockReset()
  })
  afterEach(cleanup)

  async function askPurge() {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Supprimer définitivement', hidden: true })
    )
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer définitivement' }))
  }

  it('never offers it on a route that is not deleted', async () => {
    state.route = makeRoute()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    await screen.findByRole('menuitem', { name: 'Dupliquer', hidden: true })
    expect(
      screen.queryByRole('menuitem', { name: 'Supprimer définitivement', hidden: true })
    ).toBeNull()
  })

  it('does not offer it to someone who may not delete', async () => {
    state.route = makeRoute({
      deleted: true,
      permissions: { canEdit: true, canDelete: false, canComment: false },
    })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    expect(
      screen.queryByRole('menuitem', { name: 'Supprimer définitivement', hidden: true })
    ).toBeNull()
  })

  it('calls the API only after the confirmation', async () => {
    await askPurge()
    expect(state.purge).toHaveBeenCalledTimes(1)
    expect(state.purge.mock.calls[0][0]).toEqual({ teamSlug: 'copains', routeSlug: 'boucle' })
  })

  it('lists what still uses the route when the API refuses', async () => {
    await askPurge()
    const { onError } = state.purge.mock.calls[0][1] as { onError: (e: unknown) => void }
    onError(
      new ApiClientError(409, {
        code: 'ROUTE_IN_USE',
        errorDetails: {
          type: 'ROUTE_IN_USE',
          rides: 1,
          trips: 1,
          stages: 0,
          truncated: false,
          usages: [
            {
              type: 'RIDE',
              slug: 'sortie-1',
              name: 'Sortie du dimanche',
              deleted: true,
              dateTime: '2026-12-01T08:00:00Z',
            },
            {
              type: 'TRIP',
              slug: 'voyage-1',
              name: 'Tour du lac',
              deleted: false,
              dateTime: '2026-11-01T08:00:00Z',
            },
          ],
        },
      } as never)
    )
    const blocked = await waitFor(() => screen.getByTestId('route-purge-blocked'))
    expect(blocked).toHaveTextContent('1 sortie, 1 voyage')
    const link = within(blocked).getByRole('link', { name: /Sortie du dimanche/ })
    expect(link).toHaveAttribute('href', '/teams/copains/rides/sortie-1')
    expect(link).toHaveTextContent('supprimé')
    expect(within(blocked).getByRole('link', { name: 'Tour du lac' })).toHaveAttribute(
      'href',
      '/teams/copains/trips/voyage-1'
    )
  })
})
