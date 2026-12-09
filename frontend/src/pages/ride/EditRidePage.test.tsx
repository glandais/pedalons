import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorCode, type RideRequest } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import type { RideFormProps } from '@/components/ride/form/rideFormTypes'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/hooks/useLeaveGuard', () => ({
  useLeaveGuard: () => ({ dialog: null, release: vi.fn(), blocked: false }),
}))

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  offer: vi.fn(() => false),
  form: undefined as unknown,
}))

const ride = {
  id: 'r1',
  slug: 'sortie',
  version: 7,
  status: 'PUBLISHED',
  name: 'Sortie',
  timezone: 'Europe/Paris',
  dateTime: '2030-01-06T07:00:00Z',
  visibility: 'PUBLIC',
  media: {},
  tags: [],
  groups: [{ id: 'g1', name: 'A', countParticipants: 0 }],
  permissions: { canEdit: true, allowedVisibilities: ['PUBLIC'] },
}

vi.mock('@/pages/ride/rideFormData', () => ({
  useEditRideFormData: () => ({
    team: {
      data: { slug: 'velo-club', name: 'Vélo Club', enableRides: true, enableRoutes: true },
      isLoading: false,
    },
    ride: { data: ride, isLoading: false },
  }),
  rideToRequest: (r: { name: string }) => ({ name: r.name, groups: [{ name: 'A' }] }),
}))
vi.mock('@/pages/ride/rideDetailData', () => ({ invalidateRideWeather: vi.fn() }))
vi.mock('../../api/endpoints/rides/rides', () => ({
  useUpdateRide: () => ({ mutate: state.mutate, isPending: false }),
  useChangeRideSlug: () => ({ mutateAsync: vi.fn() }),
  useDeleteRide: () => ({ mutateAsync: vi.fn() }),
  getGetRideQueryKey: (team: string, slug: string) => ['ride', team, slug],
}))
vi.mock('../../api/endpoints/teams/teams', () => ({ getGetTeamDashboardQueryKey: () => ['dash'] }))
vi.mock('@/components/visibility/useVisibilityAlignment', () => ({
  useVisibilityAlignment: () => ({ offer: state.offer, dialog: null }),
}))
vi.mock('../../components/ride/RideFormChooser', () => ({
  RideFormChooser: (props: RideFormProps) => {
    state.form = props
    return <div data-testid="chooser" />
  },
}))

import { EditRidePage } from './EditRidePage'

const submit = (data: Partial<RideRequest> = {}) =>
  (state.form as RideFormProps).onSubmit({
    name: 'Sortie',
    groups: [{ name: 'A' }, { name: ' ' }],
    ...data,
  } as RideRequest)

function renderPage() {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/teams/velo-club/rides/sortie/edit']}>
          <Routes>
            <Route path="/teams/:teamSlug/rides/:rideSlug/edit" element={<EditRidePage />} />
            <Route path="*" element={<div data-testid="elsewhere" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

beforeEach(() => {
  state.mutate.mockReset()
  state.offer.mockReset().mockReturnValue(false)
})
afterEach(cleanup)

describe('EditRidePage, the previous form (WEB-262)', () => {
  it('sends the version it loaded, so a save made meanwhile is not overwritten', () => {
    renderPage()
    submit()
    const { data } = state.mutate.mock.calls[0][0]
    expect(data.expectedVersion).toBe(7)
    // The groups without a name still do not go
    expect(data.groups).toEqual([{ name: 'A' }])
  })

  it('tells the ride was changed in the meantime, and reloads on request, instead of the visibility question', async () => {
    renderPage()
    submit()
    const { onError } = state.mutate.mock.calls[0][1]
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    act(() => onError(new ApiClientError(409, { code: ErrorCode.RIDE_VERSION_CONFLICT } as never)))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Sortie modifiée entre-temps')).toBeTruthy()
    expect(state.offer).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Recharger' }))
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('starts from what the sheet saved when switching to it (WEB-295)', () => {
    renderPage()
    const chooser = () => state.form as RideFormProps & { onSwitch: (sheet: boolean) => void }
    act(() => {
      const saved = { ...ride, version: 9, name: 'Sortie renommée' } as never
      chooser().persistence!.onSaved!(saved, {} as never, undefined)
      chooser().onSwitch(false)
    })
    expect(chooser().initialValues.name).toBe('Sortie renommée')
    submit()
    expect(state.mutate.mock.calls[0][0].data.expectedVersion).toBe(9)
  })

  it('leaves any other refusal to the visibility question', () => {
    renderPage()
    submit()
    const { onError } = state.mutate.mock.calls[0][1]
    const other = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    act(() => onError(other))
    expect(state.offer).toHaveBeenCalledWith(other, expect.any(Function))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
