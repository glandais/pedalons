import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { UserDto } from '@/api/dto'

const me = vi.hoisted(() => ({ data: undefined as unknown }))

vi.mock('../api/endpoints/users/users', () => {
  const mutation = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })
  return {
    useGetMe: () => ({ data: me.data, refetch: vi.fn() }),
    useUpdateMe: mutation,
    useDeleteCurrentUser: mutation,
    useUploadAvatar: mutation,
    useDeleteAvatar: mutation,
    getGetMeQueryKey: () => ['me'],
  }
})
vi.mock('@/i18n/languageChoice', () => ({ adoptPreferredLanguage: vi.fn() }))
vi.mock('../store/preferencesStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/preferencesStore')>()),
  hydrateAnonymousPreferences: vi.fn(),
}))

import { useAuthStore } from '../store/authStore'
import { useAuth } from './useAuth'

const wrapper = ({ children }: { children: ReactNode }) => (
  <MantineProvider>
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
  </MantineProvider>
)

const lea = {
  id: 'lea',
  displayName: 'Léa',
  theme: 'LIGHT',
  unitSystem: 'METRIC',
} as unknown as UserDto

describe('useAuth session after a sign-out (WEB-38, WEB-375)', () => {
  beforeEach(() => {
    me.data = undefined
    useAuthStore.setState({
      user: null,
      accessToken: 'token',
      isAuthenticated: true,
      isInitialized: true,
      initialize: vi.fn().mockResolvedValue(undefined),
    })
  })
  afterEach(() => {
    cleanup()
    useAuthStore.setState({ user: null, accessToken: null, isAuthenticated: false })
  })

  it('takes the answer of /me while the visitor is signed in', () => {
    const { rerender } = renderHook(() => useAuth(), { wrapper })
    me.data = lea
    rerender()
    expect(useAuthStore.getState().user?.id).toBe('lea')
  })

  it('never reopens the session with a /me that answers after the sign-out', () => {
    const { rerender } = renderHook(() => useAuth(), { wrapper })
    // The sign-out lands first…
    useAuthStore.setState({ user: null, accessToken: null, isAuthenticated: false })
    // …then the /me sent before it answers
    me.data = lea
    rerender()
    expect(useAuthStore.getState().user).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })
})
