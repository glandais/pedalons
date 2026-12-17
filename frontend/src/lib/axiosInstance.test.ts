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

import { AXIOS_INSTANCE, axiosMutator } from './axiosInstance'
import { ApiClientError } from './apiError'
import { useAuthStore } from '../store/authStore'
import i18n, { i18nReady } from '../i18n'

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

/**
 * A session that cannot be refreshed: the interceptor sends the browser to the login page — unless
 * a sign-out (an account deletion, too) is already taking it elsewhere, the requests its page still
 * had in flight failing meanwhile (docs/LEDGER_*.md WEB-317).
 */
describe('a 401 whose refresh is refused', () => {
  let location: { pathname: string; search: string; href: string }

  beforeEach(() => {
    location = { pathname: '/profil/compte', search: '', href: 'http://localhost/profil/compte' }
    vi.stubGlobal('location', location)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 403 }))
    )
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'stale' })
  })

  afterEach(() => {
    signingOut.value = false
    vi.unstubAllGlobals()
  })

  const unauthorized = () =>
    AXIOS_INSTANCE({ url: '/api/users/me', method: 'get', adapter: refusing(401, 'UNAUTHORIZED') })

  it('goes to the login page, to come back here', async () => {
    await expect(unauthorized()).rejects.toBeInstanceOf(AxiosError)
    expect(location.href).toBe('/login?next=%2Fprofil%2Fcompte')
  })

  it('leaves the destination of a sign-out in progress alone', async () => {
    signingOut.value = true
    await expect(unauthorized()).rejects.toBeInstanceOf(AxiosError)
    expect(location.href).toBe('http://localhost/profil/compte')
  })
})
