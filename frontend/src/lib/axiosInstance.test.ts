import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const show = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({ notifications: { show } }))
vi.mock('./feedback/clientLog', () => ({ logEntry: vi.fn(), pathOnly: (path: string) => path }))
const signingOut = vi.hoisted(() => ({ value: false }))
vi.mock('../store/authStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/authStore')>()),
  isSigningOut: () => signingOut.value,
}))

import { AXIOS_INSTANCE, axiosMutator, refreshAccessToken } from './axiosInstance'
import { ApiClientError } from './apiError'
import { useAuthStore } from '../store/authStore'
import i18n, { i18nReady } from '../i18n'
import type { UserDto } from '../api/dto'

/** An adapter answering every request with this refusal, as the backend would. */
function refusing(status: number, code: string): AxiosAdapter {
  return async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, {
      status,
      statusText: '',
      headers: {},
      config,
      data: { code, message: code },
    })
  }
}

/**
 * The global error toast, as the response path of every generated hook runs it: a refusal its
 * screen explains in a dialog of its own stays quiet (docs/LEDGER_*.md WEB-166).
 */
describe('axiosMutator error toast', () => {
  beforeEach(() => show.mockClear())

  it('stays quiet for INCOMPATIBLE_VISIBILITY, which its screen renders itself', async () => {
    await expect(
      axiosMutator({
        url: '/api/teams/np/rides',
        method: 'post',
        adapter: refusing(400, 'INCOMPATIBLE_VISIBILITY'),
      })
    ).rejects.toBeInstanceOf(ApiClientError)
    expect(show).not.toHaveBeenCalled()
  })

  it('still shows one for any other refusal', async () => {
    await expect(
      axiosMutator({
        url: '/api/teams/np/rides',
        method: 'post',
        adapter: refusing(400, 'INVALID_VISIBILITY'),
      })
    ).rejects.toBeInstanceOf(ApiClientError)
    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toMatchObject({ color: 'red' })
  })
})

/**
 * The twenty-first GPX file with a departure to come: the real catalogues say the maximum and what
 * to do, rather than « Requête invalide » (docs/LEDGER_*.md WEB-133).
 */
describe('the toast of PREVIEW_UPCOMING_DATED_LIMIT_REACHED', () => {
  let language: string

  beforeAll(async () => {
    await i18nReady
    language = i18n.language
  })
  beforeEach(() => show.mockClear())
  afterAll(async () => {
    await i18n.changeLanguage(language)
  })

  it.each([
    [
      'fr',
      "Vous avez déjà 20 fichiers GPX avec un départ à venir, le maximum. Retirez cette date de départ, ou celle d'un autre fichier, puis réessayez.",
    ],
    [
      'en',
      'You already have 20 GPX files with an upcoming departure, which is the maximum. Remove this departure date, or the one on another file, then try again.',
    ],
  ])('gives the limit and the way out (%s)', async (lng, message) => {
    await i18n.changeLanguage(lng)
    await expect(
      axiosMutator({
        url: '/api/gpx-previews',
        method: 'post',
        adapter: refusing(400, 'PREVIEW_UPCOMING_DATED_LIMIT_REACHED'),
      })
    ).rejects.toBeInstanceOf(ApiClientError)
    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toMatchObject({ color: 'red', message })
  })
})

/** The page the person is on when a request answers 401: a stub, so that a redirect can be read. */
function stubPage() {
  const location = {
    pathname: '/profil/compte',
    search: '',
    href: 'http://localhost/profil/compte',
  }
  vi.stubGlobal('location', location)
  return location
}

const USER = { id: 'me' } as unknown as UserDto

/** Someone signed in, whose access token has expired. */
function signInWithStaleToken() {
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'stale', user: USER })
}

/** The answer of the backend to a refresh it turns down, with its business code if it has one. */
const refusal = (status: number, code?: string) =>
  new Response(code ? JSON.stringify({ code, message: code }) : null, { status })

const unauthorized = () =>
  AXIOS_INSTANCE({ url: '/api/users/me', method: 'get', adapter: refusing(401, 'UNAUTHORIZED') })

/**
 * A session the server turns down: the interceptor sends the browser to the login page — unless
 * a sign-out (an account deletion, too) is already taking it elsewhere, the requests its page still
 * had in flight failing meanwhile (docs/LEDGER_*.md WEB-317).
 */
describe('a 401 whose refresh is refused', () => {
  let location: ReturnType<typeof stubPage>

  beforeEach(() => {
    location = stubPage()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => refusal(403))
    )
    signInWithStaleToken()
  })

  afterEach(() => {
    signingOut.value = false
    vi.unstubAllGlobals()
  })

  // The 400 is what the backend answers to a session past its thirty days, until its nightly purge.
  it.each([
    [401, undefined],
    [403, undefined],
    [400, 'SESSION_EXPIRED'],
  ])('signs out and goes to the login page, to come back here (%s %s)', async (status, code) => {
    vi.mocked(fetch).mockImplementation(async () => refusal(status, code))
    await expect(unauthorized()).rejects.toBeInstanceOf(AxiosError)
    expect(location.href).toBe('/login?next=%2Fprofil%2Fcompte')
    expect(useAuthStore.getState()).toMatchObject({
      isAuthenticated: false,
      accessToken: null,
      user: null,
    })
  })

  it('leaves the destination of a sign-out in progress alone', async () => {
    signingOut.value = true
    await expect(unauthorized()).rejects.toBeInstanceOf(AxiosError)
    expect(location.href).toBe('http://localhost/profil/compte')
  })
})

/**
 * A refresh that got no verdict on the session (docs/LEDGER_*.md WEB-383): the cookie is still
 * good, so the page, what is typed in it and the session all stay.
 */
describe('a 401 whose refresh fails', () => {
  let location: ReturnType<typeof stubPage>

  beforeEach(() => {
    location = stubPage()
    vi.stubGlobal('fetch', vi.fn())
    signInWithStaleToken()
  })

  afterEach(() => vi.unstubAllGlobals())

  function expectSessionKept() {
    expect(location.href).toBe('http://localhost/profil/compte')
    expect(useAuthStore.getState()).toMatchObject({
      isAuthenticated: true,
      accessToken: 'stale',
      user: USER,
    })
  }

  it.each<[string, () => Promise<Response>]>([
    ['503', async () => refusal(503)],
    ['429 of the rate limiter', async () => refusal(429)],
    ['404', async () => refusal(404, 'DOMAIN_NOT_FOUND')],
    ['400 that says nothing of the session', async () => refusal(400, 'INVALID_REQUEST')],
    ['400 without a readable body', async () => new Response('<html>', { status: 400 })],
    ['200 of a captive portal', async () => new Response('<html>', { status: 200 })],
    ['network down', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('rejects the request and leaves the session and the page alone (%s)', async (_, answer) => {
    vi.mocked(fetch).mockImplementation(answer)
    await expect(unauthorized()).rejects.toMatchObject({ response: { status: 401 } })
    expectSessionKept()
  })

  it('rejects the requests queued meanwhile too, on a single refresh', async () => {
    let answer!: (response: Response) => void
    vi.mocked(fetch).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const both = Promise.allSettled([unauthorized(), unauthorized()])
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    // Lets the second 401 reach the queue before the refresh is answered.
    await new Promise((resolve) => setTimeout(resolve, 0))
    answer(refusal(503))
    expect((await both).map(({ status }) => status)).toEqual(['rejected', 'rejected'])
    expect(fetch).toHaveBeenCalledTimes(1)
    expectSessionKept()
  })

  it('refreshes again on the next request, which goes through once the outage is over', async () => {
    vi.mocked(fetch)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'fresh', user: USER }), { status: 200 })
      )
    const adapter: AxiosAdapter = async (config) => {
      if (config.headers.Authorization !== 'Bearer fresh') {
        return refusing(401, 'UNAUTHORIZED')(config)
      }
      return { status: 200, statusText: '', headers: {}, config, data: 'done' }
    }
    const send = () => AXIOS_INSTANCE({ url: '/api/users/me', method: 'get', adapter })
    await expect(send()).rejects.toBeInstanceOf(AxiosError)
    await expect(send()).resolves.toMatchObject({ data: 'done' })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(useAuthStore.getState().accessToken).toBe('fresh')
  })

  it('tells the change stream it failed, so that it tries again, on a 429', async () => {
    vi.mocked(fetch).mockResolvedValue(refusal(429))
    await expect(refreshAccessToken()).resolves.toEqual({ status: 'failed' })
  })
})

/** A sign-in in another tab changes who the refresh answers (docs/LEDGER_*.md API-348). */
describe('a request made for one account (`asUser`)', () => {
  beforeEach(() => {
    stubPage()
    vi.stubGlobal('fetch', vi.fn())
    signInWithStaleToken()
  })

  afterEach(() => vi.unstubAllGlobals())

  const refreshedAs = (id: string) =>
    vi
      .mocked(fetch)
      .mockResolvedValue(
        new Response(JSON.stringify({ accessToken: 'fresh', user: { id } }), { status: 200 })
      )

  const sent: unknown[] = []
  const adapter: AxiosAdapter = async (config) => {
    sent.push(config.headers.Authorization)
    if (config.headers.Authorization !== 'Bearer fresh') {
      return refusing(401, 'UNAUTHORIZED')(config)
    }
    return { status: 200, statusText: '', headers: {}, config, data: 'done' }
  }
  const send = () =>
    AXIOS_INSTANCE({ url: '/api/teams/t/rides/r', method: 'patch', asUser: 'me', adapter })

  beforeEach(() => void (sent.length = 0))

  it('is replayed after a refresh of the same account', async () => {
    refreshedAs('me')
    await expect(send()).resolves.toMatchObject({ data: 'done' })
    expect(sent).toEqual(['Bearer stale', 'Bearer fresh'])
  })

  it('is not replayed once the refresh answers another account, queued ones neither', async () => {
    refreshedAs('someone-else')
    const both = await Promise.allSettled([send(), send()])
    expect(both.map(({ status }) => status)).toEqual(['rejected', 'rejected'])
    expect(sent).not.toContain('Bearer fresh')
  })
})
