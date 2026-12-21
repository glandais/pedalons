import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('./useAuth', () => ({
  useAuth: () => ({ user: undefined, refetchUser: vi.fn(), isAuthenticated: false }),
}))
const uploadRoute = vi.fn()
vi.mock('@/api/endpoints/gps-services/gps-services', async (importActual) => ({
  ...(await importActual<typeof import('@/api/endpoints/gps-services/gps-services')>()),
  uploadRoute: (...args: unknown[]) => uploadRoute(...args),
}))

import { getGetRideQueryKey } from '@/api/endpoints/rides/rides'
import { getGetRouteQueryKey } from '@/api/endpoints/routes/routes'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import { getGetTripQueryKey } from '@/api/endpoints/trips/trips'
import { getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { useGpsConnections } from './useGpsConnections'

/** Where a device menu reads « Déjà envoyé »: the route, a ride's group, a stage, the home cards. */
const carriers: Record<string, QueryKey> = {
  route: getGetRouteQueryKey('velo', 'lac'),
  ride: getGetRideQueryKey('velo', 'dimanche'),
  trip: getGetTripQueryKey('velo', 'vosges'),
  'next ride': getListMyParticipationsQueryKey({ size: 1 }),
  'team dashboard': getGetTeamDashboardQueryKey('velo'),
}
const otherTeam = getGetRideQueryKey('velo-club', 'dimanche')

function setup() {
  const queryClient = new QueryClient()
  for (const key of [...Object.values(carriers), otherTeam]) queryClient.setQueryData(key, {})
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => useGpsConnections(), { wrapper })
  const send = () =>
    act(async () => {
      result.current.uploadRoute({ serviceType: 'GARMIN', teamSlug: 'velo', routeSlug: 'lac' })
      await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0))
    })
  const isStale = (key: QueryKey) => queryClient.getQueryState(key)?.isInvalidated
  return { send, isStale }
}

describe('useGpsConnections: a route sent by hand (WEB-372)', () => {
  beforeEach(() => {
    uploadRoute.mockReset()
  })

  it.each(Object.entries(carriers))('re-reads the state shown by the %s', async (_, key) => {
    uploadRoute.mockResolvedValue({ success: true })
    const { send, isStale } = setup()
    await send()
    expect(isStale(key)).toBe(true)
  })

  it('leaves another team alone, even one whose slug starts the same', async () => {
    uploadRoute.mockResolvedValue({ success: true })
    const { send, isStale } = setup()
    await send()
    expect(isStale(otherTeam)).toBe(false)
  })

  it('re-reads nothing when the upload failed', async () => {
    uploadRoute.mockRejectedValue(new Error('down'))
    const { send, isStale } = setup()
    await send()
    expect(isStale(carriers.ride)).toBe(false)
  })
})
