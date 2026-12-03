import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideRequest } from '@/api/dto'
import type { SheetPersistence } from '@/components/ride/form/rideFormTypes'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('@/hooks/useLeaveGuard', () => ({
  useLeaveGuard: () => ({ dialog: null, release: state.release }),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))

const state = vi.hoisted(() => ({
  createRide: vi.fn(),
  updateRide: vi.fn(),
  release: vi.fn(),
  persistence: undefined as SheetPersistence | undefined,
  chooser: undefined as Record<string, unknown> | undefined,
  deleteRide: vi.fn(),
  onAddress: vi.fn(),
}))

vi.mock('@/pages/ride/rideFormData', () => ({
  RECENT_RIDES_PAGE_SIZE: 5,
  useRideBaseData: () => ({
    templates: { isLoading: false, data: undefined },
    recent: { isLoading: false, data: undefined },
  }),
  useRideCopyKeep: () => ({ keep: undefined, loading: false, losses: undefined }),
  useRideCopySource: () => ({
    ride: { data: undefined, isLoading: false },
    templates: { data: { templates: [] }, isLoading: false },
  }),
  useCreateRideFormData: () => ({
    team: {
      data: {
        slug: 'velo-club',
        name: 'Vélo Club',
        role: 'ORGANIZER',
        enableRides: true,
        enableRoutes: true,
        visibility: 'PUBLIC',
        timezone: 'Europe/Paris',
      },
      isLoading: false,
    },
  }),
}))
vi.mock('../../api/endpoints/rides/rides', () => ({
  useCreateRide: () => ({ mutate: vi.fn(), isPending: false }),
  useChangeRideSlug: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteRide: () => ({ mutateAsync: state.deleteRide, isPending: false }),
  useGetRide: () => ({ data: undefined, isLoading: false }),
  createRide: (...args: unknown[]) => state.createRide(...args),
  updateRide: (...args: unknown[]) => state.updateRide(...args),
  getGetRideQueryKey: (team: string, slug: string) => ['ride', team, slug],
}))
vi.mock('../../api/endpoints/ride-templates/ride-templates', () => ({
  getGetTemplateQueryKey: (team: string, slug: string) => ['template', team, slug],
  useGetTemplate: () => ({ data: undefined, isLoading: false }),
}))
// The sheet itself is tested on its own: this page only hands it what it saves with
vi.mock('../../components/ride/RideFormChooser', () => ({
  RideFormChooser: (props: { persistence?: SheetPersistence }) => {
    state.chooser = props as Record<string, unknown>
    state.persistence = props.persistence
    return <div data-testid="chooser" />
  },
}))

import { CreateRidePage } from './CreateRidePage'

const request = { name: 'Sortie', groups: [{ name: 'A' }] } as unknown as RideRequest
const created = {
  id: 'r1',
  slug: 'sortie',
  version: 1,
  groups: [{ id: 'g1' }],
} as unknown as RideDto

function Where() {
  const location = useLocation()
  return <div data-testid="where">{location.pathname}</div>
}

function renderPage(client = new QueryClient(), ownedSlug?: string, routerState?: unknown) {
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter
          initialEntries={[
            routerState
              ? { pathname: '/teams/velo-club/rides/new', state: routerState }
              : '/teams/velo-club/rides/new?blank=1',
          ]}
        >
          <Where />
          <Routes>
            <Route
              path="/teams/:teamSlug/rides/new"
              element={
                <CreateRidePage
                  ownedSlug={ownedSlug}
                  editorKey="k"
                  onAddress={(...args) => state.onAddress(...args)}
                />
              }
            />
            <Route path="*" element={<div data-testid="elsewhere" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  return client
}

beforeEach(() => {
  state.createRide.mockReset().mockResolvedValue(created)
  state.updateRide.mockReset().mockResolvedValue(created)
  state.release.mockReset()
  state.persistence = undefined
  state.onAddress.mockReset()
})
afterEach(cleanup)

describe('CreateRidePage, the sheet (WEB-253)', () => {
  it('creates the draft with one POST, then every later save is a PUT of the ride just made', async () => {
    renderPage()
    const p = state.persistence!
    expect(p.mode).toBe('draft')
    expect(p.ride).toBeUndefined()

    await p.save(request, { silent: true })
    expect(state.createRide).toHaveBeenCalledTimes(1)
    // A silent save shows no toast of its own: the foot says what went wrong
    expect(state.createRide.mock.calls[0][2]).toEqual({ skipErrorToast: true })

    await p.save(request, { slug: 'sortie', silent: true })
    expect(state.createRide).toHaveBeenCalledTimes(1)
    expect(state.updateRide).toHaveBeenCalledTimes(1)
    expect(state.updateRide.mock.calls[0][1]).toBe('sortie')
  })

  it("replaces the address by the draft's own once created, so a reload does not make a second ride", async () => {
    const client = renderPage()
    const seed = vi.spyOn(client, 'setQueryData')
    state.persistence!.onCreated!(created)
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/teams/velo-club/rides/sortie/edit')
    )
    // The edit page opens on the answer, not on a loading screen
    expect(seed).toHaveBeenCalledWith(['ride', 'velo-club', 'sortie'], created)
    expect(state.release).toHaveBeenCalled()
    expect(state.createRide).not.toHaveBeenCalled()
  })

  it('keeps holding the draft once created: its address, its version, its rename and its deletion (WEB-266)', async () => {
    renderPage()
    expect(state.persistence!.ride).toBeUndefined()
    expect(state.chooser!.currentSlug).toBeUndefined()
    act(() => state.persistence!.onCreated!(created))
    await waitFor(() =>
      expect(state.persistence!.ride).toMatchObject({ slug: 'sortie', version: 1 })
    )
    // The host is told, before the address changes, that the draft is this editor's
    expect(state.onAddress).toHaveBeenCalledWith('sortie', 'k')
    expect(state.chooser!.currentSlug).toBe('sortie')
    expect(state.chooser!.canEditSlug).toBe(true)
    await state.persistence!.onDeleteDraft()
    expect(state.deleteRide).toHaveBeenCalledWith({ teamSlug: 'velo-club', rideSlug: 'sortie' })
  })

  it('waits for the first save before leaving for the previous form, so it edits that draft (WEB-266)', async () => {
    let resolveCreate!: (ride: RideDto) => void
    state.createRide.mockReset().mockReturnValue(
      new Promise<RideDto>((resolve) => {
        resolveCreate = resolve
      })
    )
    renderPage()
    const saving = state.persistence!.save(request, { silent: true })
    const switching = (state.chooser!.onSwitch as (on: boolean) => void)(false)
    await act(async () => switching)
    // The POST is still in flight: the address has not moved, no second ride is offered yet
    expect(screen.getByTestId('where').textContent).toBe('/teams/velo-club/rides/new')
    expect(state.onAddress).not.toHaveBeenCalled()
    await act(async () => resolveCreate(created))
    await saving
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/teams/velo-club/rides/sortie/edit')
    )
    expect(state.onAddress).toHaveBeenCalledWith(undefined, 'k')
  })

  it('creates from a template as a DRAFT, never as the template’s own « published » (WEB-277)', () => {
    const template = {
      id: 't1',
      slug: 'sortie-du-samedi',
      name: 'Sortie du samedi',
      markdown: '',
      status: 'PUBLISHED',
      visibility: 'TEAM',
      tags: [],
      groups: [{ id: 'tg1', name: 'A' }],
    }
    vi.mocked(window.localStorage.getItem).mockReturnValue('1')
    try {
      renderPage(new QueryClient(), undefined, { template })
      expect((state.chooser!.initialValues as RideRequest).status).toBe('DRAFT')
    } finally {
      vi.mocked(window.localStorage.getItem).mockReturnValue(null)
    }
  })

  it("goes to the ride's page once published", async () => {
    renderPage()
    state.persistence!.onPublished(created)
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/teams/velo-club/rides/sortie')
    )
  })

  it('tells the guard what the sheet has not saved', () => {
    renderPage()
    fireEvent.click(screen.getByTestId('chooser'))
    expect(typeof state.persistence!.onDirtyChange).toBe('function')
  })
})
