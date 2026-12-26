import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/components/visibility/useVisibilityAlignment', () => ({
  useRouteUsagesRefusal: () => ({ offer: () => false, dialog: null }),
}))
vi.mock('./RouteEditor', () => ({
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
vi.mock('@/pages/route/routeFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/route/routeFormData')>()),
  useEditRouteFormData: () => ({ route: state.route, plannerState: state.planner }),
}))

import { EditRouteModal } from './EditRouteModal'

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
const team = {
  slug: 'club',
  visibility: 'PUBLIC',
  role: 'ADMIN',
  allowedContentVisibilities: { route: ['PUBLIC'] },
} as unknown as TeamDetailDto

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
  const client = new QueryClient()
  const tree = () => (
    <QueryClientProvider client={client}>
      <MantineProvider>
        <EditRouteModal team={team} routeSlug="boucle" onClose={vi.fn()} />
      </MantineProvider>
    </QueryClientProvider>
  )
  const { rerender } = render(tree())
  return () => rerender(tree())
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

describe('EditRouteModal offline (WEB-397)', () => {
  it('does not say a route held back is not found', () => {
    state.route = held()
    state.planner = query({ isPending: true })
    open()
    expect(screen.getByText('Pas de connexion')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(state.route.refetch).toHaveBeenCalled()
  })

  it('does not open over a state held back', () => {
    state.planner = held()
    open()
    expect(screen.getByText('Pas de connexion')).toBeTruthy()
    expect(screen.queryByLabelText('Nom')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(state.planner.refetch).toHaveBeenCalled()
  })

  it('never takes an open editor away for a later read', () => {
    const rerender = open()
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Nouveau nom' } })
    state.planner = query({ isPending: true, isLoading: true })
    rerender()
    expect(screen.getByDisplayValue('Nouveau nom')).toBeTruthy()
    expect(screen.getByText('État gardé')).toBeTruthy()
  })

  it('keeps saying the state was not read, after a later read succeeds', () => {
    // A server failure, the network being there
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    state.planner = query({ isError: true, error: new Error('500') })
    const rerender = open()
    expect(screen.getByRole('alert')).toBeTruthy()
    state.planner = query({ data: { state: { v: 'gardé' } } })
    rerender()
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})
