import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('../../hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('@/components/visibility/useVisibilityAlignment', () => ({
  useRouteUsagesRefusal: () => ({ offer: () => false, dialog: null }),
}))
vi.mock('@/components/route/RouteEditor', () => ({
  RouteEditor: ({ initialPlannerState }: { initialPlannerState?: { v: string } }) => (
    <>
      <input aria-label="Nom" />
      <p>État {initialPlannerState?.v ?? 'absent'}</p>
    </>
  ),
}))

const state = vi.hoisted(() => ({
  route: {} as Record<string, unknown>,
  planner: {} as Record<string, unknown>,
}))
vi.mock('./routeFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./routeFormData')>()),
  useEditRouteFormData: () => ({
    team: {
      data: {
        slug: 'club',
        enableRoutes: true,
        visibility: 'PUBLIC',
        role: 'ADMIN',
        allowedContentVisibilities: { route: ['PUBLIC'] },
      },
      isLoading: false,
    },
    route: state.route,
    plannerState: state.planner,
  }),
}))

import { EditRoutePage } from './EditRoutePage'

const ROUTE = {
  id: 'r1',
  slug: 'boucle',
  name: 'Boucle',
  visibility: 'PUBLIC',
  permissions: { canEdit: true },
  tags: [],
  tracks: [],
  waypoints: [],
}

const query = (over: Record<string, unknown> = {}) => ({
  data: undefined,
  isLoading: false,
  isPending: false,
  isPaused: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...over,
})
const held = () => query({ isPending: true, isPaused: true })

function open() {
  const router = createMemoryRouter(
    [
      { path: '/:teamSlug/:routeSlug', element: <EditRoutePage /> },
      { path: '*', element: <p>ailleurs</p> },
    ],
    { initialEntries: ['/club/boucle'] }
  )
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <RouterProvider router={router} />
      </MantineProvider>
    </QueryClientProvider>
  )
  // A new search renders the page again, as a read that moves does
  let renders = 0
  const rerender = () => act(() => router.navigate(`/club/boucle?r=${++renders}`))
  return { router, rerender }
}

beforeEach(() => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  state.route = query({ data: ROUTE })
  state.planner = query({ data: { state: { v: 'gardé' } } })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('EditRoutePage offline (WEB-397)', () => {
  it('does not send a route held back to the list of routes', () => {
    state.route = held()
    state.planner = query({ isPending: true })
    const { router } = open()
    expect(screen.getByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/club/boucle')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(state.route.refetch).toHaveBeenCalled()
  })

  it('does not open over a state held back', () => {
    state.planner = held()
    open()
    expect(screen.getByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
    expect(screen.queryByLabelText('Nom')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(state.planner.refetch).toHaveBeenCalled()
  })

  it('never takes an open editor away for a later read', async () => {
    const { rerender } = open()
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Nouveau nom' } })
    state.planner = held()
    await rerender()
    expect(screen.getByDisplayValue('Nouveau nom')).toBeTruthy()
    expect(screen.getByText('État gardé')).toBeTruthy()
  })

  it('keeps saying the state was not read, after a later read succeeds', async () => {
    // A server failure, the network being there
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    state.planner = query({ isError: true, error: new Error('500') })
    const { rerender } = open()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByText('État absent')).toBeTruthy()
    state.planner = query({ data: { state: { v: 'gardé' } } })
    await rerender()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText('Nom')).toBeTruthy()
  })
})
