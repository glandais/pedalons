import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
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

vi.mock('@/pages/ride/rideFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/ride/rideFormData')>()),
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
vi.mock('../../components/ride/sheet/LazyRideSheet', () => ({
  LazyRideSheet: (props: RideFormProps) => {
    state.form = props
    return <div data-testid="sheet" />
  },
}))

import { EditRidePage } from './EditRidePage'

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

describe('EditRidePage', () => {
  it('opens the sheet on the ride as loaded, saved when asked since it is out (WEB-256)', () => {
    renderPage()
    expect(screen.getByTestId('sheet')).toBeTruthy()
    const { persistence, initialValues } = state.form as RideFormProps
    expect(persistence.mode).toBe('edit')
    expect(persistence.ride).toEqual({ id: 'r1', slug: 'sortie', version: 7, status: 'PUBLISHED' })
    expect(initialValues.name).toBe('Sortie')
  })
})
