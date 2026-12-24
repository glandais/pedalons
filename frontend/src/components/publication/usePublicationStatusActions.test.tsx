import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { RideDto, TripDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const m = vi.hoisted(() => ({
  purgeRide: vi.fn(),
  purgeTrip: vi.fn(),
  updateRide: vi.fn(),
  updateTrip: vi.fn(),
  deleteRide: vi.fn(),
  deleteTrip: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => m.navigate,
}))
vi.mock('@/api/endpoints/rides/rides', () => ({
  getGetRideQueryKey: (t: string, s: string) => ['ride', t, s],
  useUpdateRide: () => ({ mutate: m.updateRide, isPending: false }),
  useDeleteRide: () => ({ mutate: m.deleteRide, isPending: false }),
  useUndeleteRide: () => ({ mutate: vi.fn(), isPending: false }),
  usePurgeRide: () => ({ mutate: m.purgeRide, isPending: false }),
}))
vi.mock('@/api/endpoints/trips/trips', () => ({
  getGetTripQueryKey: (t: string, s: string) => ['trip', t, s],
  useUpdateTrip: () => ({ mutate: m.updateTrip, isPending: false }),
  useDeleteTrip: () => ({ mutate: m.deleteTrip, isPending: false }),
  useUndeleteTrip: () => ({ mutate: vi.fn(), isPending: false }),
  usePurgeTrip: () => ({ mutate: m.purgeTrip, isPending: false }),
}))
vi.mock('@/pages/ride/rideDetailData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/ride/rideDetailData')>()),
  invalidateRideWeather: vi.fn(),
}))
vi.mock('@/pages/trip/tripDetailData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/trip/tripDetailData')>()),
  invalidateTripWeather: vi.fn(),
}))

import {
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import { usePublicationStatusActions, type ManagedPublication } from './usePublicationStatusActions'

const client = new QueryClient()
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <MantineProvider>
      <MemoryRouter>{children}</MemoryRouter>
    </MantineProvider>
  </QueryClientProvider>
)

const ride = (permissions: { canDelete: boolean }, deleted = true) =>
  ({
    kind: 'ride',
    dto: { slug: 'sortie', deleted, status: 'PUBLISHED', permissions } as RideDto,
  }) as const
const trip = () =>
  ({
    kind: 'trip',
    dto: {
      slug: 'voyage',
      deleted: true,
      status: 'PUBLISHED',
      permissions: { canDelete: true },
    } as TripDto,
  }) as const

describe('usePublicationStatusActions permanent deletion', () => {
  beforeEach(() => {
    m.purgeRide.mockReset()
    m.purgeTrip.mockReset()
    m.navigate.mockReset()
  })
  afterEach(cleanup)

  it('reports whether the caller may delete, and the trash state', () => {
    const { result } = renderHook(
      () => usePublicationStatusActions('copains', 'ride', ride({ canDelete: false })),
      { wrapper }
    )
    expect(result.current.deleted).toBe(true)
    expect(result.current.canDelete).toBe(false)
  })

  it.each([
    ['ride', ride({ canDelete: true })],
    ['trip', trip()],
  ] as const)(
    'never reads the purged %s again while the page lingers (WEB-394)',
    async (...args) => {
      const [kind, publication] = args
      const queryKey = [kind, 'copains', publication.dto.slug]
      const read = vi.fn().mockResolvedValue({})
      const cache = new QueryClient()
      // The page: it reads its detail, and stays mounted as under a slow navigation
      const { result, rerender, unmount } = renderHook(
        () => {
          useQuery({ queryKey, queryFn: read, staleTime: Infinity })
          return usePublicationStatusActions('copains', kind, publication)
        },
        {
          wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={cache}>
              <MantineProvider>
                <MemoryRouter>{children}</MemoryRouter>
              </MantineProvider>
            </QueryClientProvider>
          ),
        }
      )
      await waitFor(() => expect(cache.getQueryData(queryKey)).toBeDefined())
      act(() => result.current.confirm('purge'))
      render(<>{result.current.dialogs}</>, { wrapper })
      const dialog = await screen.findByRole('dialog')
      act(() => within(dialog).getByRole('button', { name: 'Supprimer définitivement' }).click())
      const purge = kind === 'ride' ? m.purgeRide : m.purgeTrip
      act(() => (purge.mock.calls[0][1] as { onSuccess: () => void }).onSuccess())
      rerender()
      expect(read).toHaveBeenCalledTimes(1)
      unmount()
      expect(cache.getQueryData(queryKey)).toBeUndefined()
    }
  )

  it('erases a ride after the confirmation, drops its cache and goes back to the agenda', async () => {
    const removeQueries = vi.spyOn(client, 'removeQueries')
    const { result, unmount } = renderHook(
      () => usePublicationStatusActions('copains', 'ride', ride({ canDelete: true })),
      { wrapper }
    )
    act(() => result.current.confirm('purge'))
    expect(m.purgeRide).not.toHaveBeenCalled()
    // The dialogs are rendered by the page: here, by the test
    render(<>{result.current.dialogs}</>, { wrapper })
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Cette action est irréversible')
    act(() => within(dialog).getByRole('button', { name: 'Supprimer définitivement' }).click())
    expect(m.purgeRide).toHaveBeenCalledTimes(1)
    expect(m.purgeRide.mock.calls[0][0]).toEqual({ teamSlug: 'copains', rideSlug: 'sortie' })
    const { onSuccess } = m.purgeRide.mock.calls[0][1] as { onSuccess: () => void }
    onSuccess()
    expect(m.navigate).toHaveBeenCalledWith('/teams/copains/agenda')
    unmount()
    expect(removeQueries).toHaveBeenCalledWith({ queryKey: ['ride', 'copains', 'sortie'] })
  })

  it('erases a trip through its own endpoint', async () => {
    const { result } = renderHook(() => usePublicationStatusActions('copains', 'trip', trip()), {
      wrapper,
    })
    act(() => result.current.confirm('purge'))
    render(<>{result.current.dialogs}</>, { wrapper })
    const dialog = await screen.findByRole('dialog')
    act(() => within(dialog).getByRole('button', { name: 'Supprimer définitivement' }).click())
    expect(m.purgeTrip.mock.calls[0][0]).toEqual({ teamSlug: 'copains', tripSlug: 'voyage' })
    expect(m.purgeRide).not.toHaveBeenCalled()
  })
})

describe('usePublicationStatusActions cancel dialog (MOB-206)', () => {
  afterEach(cleanup)

  it.each([
    ['ride', ride({ canDelete: true }, false), 'Annuler la sortie', 'Garder la sortie'],
    [
      'trip',
      { ...trip(), dto: { ...trip().dto, deleted: false } },
      'Annuler le voyage',
      'Garder le voyage',
    ],
  ] as const)(
    'closes the %s cancellation with a button that says what it keeps',
    async (kind, publication, action, keep) => {
      const { result } = renderHook(
        () => usePublicationStatusActions('copains', kind, publication),
        { wrapper }
      )
      act(() => result.current.confirm('cancel'))
      render(<>{result.current.dialogs}</>, { wrapper })
      const dialog = await screen.findByRole('dialog')
      expect(within(dialog).getByRole('button', { name: action })).toBeTruthy()
      expect(within(dialog).getByRole('button', { name: keep })).toBeTruthy()
      expect(within(dialog).queryByRole('button', { name: 'Annuler' })).toBeNull()
    }
  )
})

describe('usePublicationStatusActions refreshes what shows the publication elsewhere (WEB-388)', () => {
  const elsewhere = [
    getListAllPublicationsQueryKey({ page: 0 }),
    getGetTeamDashboardQueryKey('copains'),
    getListPublicationsQueryKey('copains', { page: 0 }),
  ]
  const accept = (_variables: unknown, options: { onSuccess: () => void }) => options.onSuccess()
  const invalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
  /** A publication complete enough for the full update a change of status sends. */
  const draft = (kind: 'ride' | 'trip') =>
    ({
      kind,
      dto: {
        slug: 'brouillon',
        name: 'Brouillon',
        status: 'DRAFT',
        deleted: false,
        dateTime: '2027-01-10T08:00:00Z',
        timezone: 'Europe/Paris',
        permissions: { canDelete: true },
        media: { assets: {}, attachments: [], gallery: [] },
        tags: [],
        groups: [],
        stages: [],
      },
    }) as unknown as ManagedPublication

  beforeEach(() => {
    client.clear()
    for (const key of [
      ...elsewhere,
      ['ride', 'copains', 'brouillon'],
      ['trip', 'copains', 'brouillon'],
    ])
      client.setQueryData(key, {})
    for (const mutate of [m.updateRide, m.updateTrip, m.deleteRide, m.deleteTrip])
      mutate.mockReset().mockImplementation(accept)
  })
  afterEach(cleanup)

  it.each(['ride', 'trip'] as const)('after publishing a %s', (kind) => {
    const { result } = renderHook(() => usePublicationStatusActions('copains', kind, draft(kind)), {
      wrapper,
    })
    act(() => result.current.publish())
    expect(elsewhere.map(invalidated)).toEqual([true, true, true])
    expect(invalidated([kind, 'copains', 'brouillon'])).toBe(true)
  })

  it.each(['ride', 'trip'] as const)(
    'after deleting a %s, without reading it again',
    async (kind) => {
      const { result } = renderHook(
        () => usePublicationStatusActions('copains', kind, draft(kind)),
        { wrapper }
      )
      act(() => result.current.confirm('delete'))
      render(<>{result.current.dialogs}</>, { wrapper })
      const dialog = await screen.findByRole('dialog')
      act(() => within(dialog).getByRole('button', { name: 'Supprimer' }).click())
      expect(elsewhere.map(invalidated)).toEqual([true, true, true])
      expect(invalidated([kind, 'copains', 'brouillon'])).toBe(false)
    }
  )
})

describe('usePublicationStatusActions with people registered (NOTIF-32)', () => {
  const upcoming = (count: number) =>
    ({
      kind: 'ride',
      dto: {
        slug: 'sortie',
        name: 'Sortie',
        status: 'PUBLISHED',
        deleted: false,
        dateTime: new Date(Date.now() + 86_400_000).toISOString(),
        timezone: 'Europe/Paris',
        permissions: { canDelete: true, canEdit: true },
        media: { assets: {}, attachments: [], gallery: [] },
        tags: [],
        groups: [],
        groupSummaries: [{ countParticipants: count, startAt: '2099-01-01T09:00:00Z' }],
      },
    }) as unknown as ManagedPublication

  const open = async (what: 'delete' | 'unpublish', count: number) => {
    const { result } = renderHook(
      () => usePublicationStatusActions('copains', 'ride', upcoming(count)),
      { wrapper }
    )
    act(() => result.current.confirm(what))
    render(<>{result.current.dialogs}</>, { wrapper })
    return screen.findByRole('dialog')
  }

  beforeEach(() => {
    m.updateRide.mockReset()
    m.deleteRide.mockReset()
  })
  afterEach(cleanup)

  it.each(['delete', 'unpublish'] as const)(
    'counts them and offers to cancel instead, on %s',
    async (what) => {
      const dialog = await open(what, 3)
      expect(dialog).toHaveTextContent('3 personnes inscrites seront prévenues')
      expect(within(dialog).getByRole('button', { name: 'Garder la sortie' })).toBeTruthy()
      act(() => within(dialog).getByRole('button', { name: 'Annuler la sortie' }).click())
      expect(m.deleteRide).not.toHaveBeenCalled()
      expect(m.updateRide).toHaveBeenCalledTimes(1)
      expect(m.updateRide.mock.calls[0][0]).toMatchObject({ data: { status: 'CANCELLED' } })
    }
  )

  it('stays the plain confirmation with nobody registered', async () => {
    const dialog = await open('delete', 0)
    expect(dialog).not.toHaveTextContent('inscrite')
    expect(within(dialog).queryByRole('button', { name: 'Annuler la sortie' })).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeTruthy()
  })
})
