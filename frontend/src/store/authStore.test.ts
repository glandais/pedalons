import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDto } from '@/api/dto'
import { useAuthStore } from './authStore'

const USER = { id: 'me' } as unknown as UserDto

const refusal = (status: number, code?: string) =>
  new Response(code ? JSON.stringify({ code, message: code }) : null, { status })
const renewed = () =>
  new Response(JSON.stringify({ accessToken: 'fresh', user: USER, hasPasskeys: true }))

const SIGNED_IN = { isAuthenticated: true, accessToken: 'fresh', user: USER, hasPasskeys: true }
const SIGNED_OUT = { isAuthenticated: false, accessToken: null, user: null }
const KNOWN = { isInitialized: true, isSessionUnreachable: false, isLoading: false }
const UNKNOWN = { isInitialized: false, isSessionUnreachable: true, isLoading: true }

/** The session asked for when the page loads without one from the server (docs/LEDGER_*.md WEB-392). */
describe('authStore.initialize', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn())
    useAuthStore.setState({
      ...SIGNED_OUT,
      hasPasskeys: false,
      isInitialized: false,
      isInitializing: false,
      isSessionUnreachable: false,
      isLoading: true,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('takes the session the server gives back', async () => {
    vi.mocked(fetch).mockResolvedValue(renewed())
    await useAuthStore.getState().initialize()
    expect(useAuthStore.getState()).toMatchObject({ ...SIGNED_IN, ...KNOWN })
  })

  it.each([
    [401, undefined],
    [403, undefined],
    [400, 'SESSION_EXPIRED'],
  ])('settles on no session when the server refuses it (%s %s)', async (status, code) => {
    vi.mocked(fetch).mockResolvedValue(refusal(status, code))
    await useAuthStore.getState().initialize()
    expect(useAuthStore.getState()).toMatchObject({ ...SIGNED_OUT, ...KNOWN })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each<[string, () => Promise<Response>]>([
    ['429', async () => refusal(429)],
    ['503', async () => refusal(503)],
    ['network down', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('leaves the session unknown, then takes it once the outage is over (%s)', async (_, down) => {
    vi.mocked(fetch).mockImplementation(down)
    const done = useAuthStore.getState().initialize()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(useAuthStore.getState()).toMatchObject(UNKNOWN)
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(1)

    vi.mocked(fetch).mockImplementation(async () => renewed())
    await vi.advanceTimersByTimeAsync(30_000)
    await done
    expect(useAuthStore.getState()).toMatchObject({ ...SIGNED_IN, ...KNOWN })
  })

  it('stops asking once someone signs in meanwhile', async () => {
    vi.mocked(fetch).mockResolvedValue(refusal(503))
    const done = useAuthStore.getState().initialize()
    await vi.advanceTimersByTimeAsync(0)
    useAuthStore.getState().setAccessToken('typed')
    useAuthStore.getState().setUser(USER)
    await vi.advanceTimersByTimeAsync(60_000)
    await done
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState()).toMatchObject({
      ...KNOWN,
      isAuthenticated: true,
      accessToken: 'typed',
    })
  })

  it('ignores a refusal that lands after a sign-in', async () => {
    let answer!: (response: Response) => void
    vi.mocked(fetch).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const done = useAuthStore.getState().initialize()
    useAuthStore.getState().setAccessToken('typed')
    useAuthStore.getState().setUser(USER)
    answer(refusal(403))
    await done
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, accessToken: 'typed' })
  })
})
