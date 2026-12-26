import { describe, expect, it } from 'vitest'
import { getRouteById } from '@/config/routeUtils'
import { safeNextPath } from './safeNextPath'
import { ssrAuthRedirect } from './ssrAuthRedirect'

const redirect = (routeId: string, url: string, signedIn: boolean | undefined) => {
  const route = getRouteById(routeId)
  expect(route, routeId).toBeDefined()
  const at = url.indexOf('?')
  return ssrAuthRedirect({
    route,
    url,
    search: at === -1 ? '' : url.slice(at),
    signedIn,
    loginPath: '/connexion',
    homePath: '/',
  })
}

describe('ssrAuthRedirect (WEB-378)', () => {
  it('sends a members-only page without a session to the login, which comes back to it', () => {
    const url = '/profil?a=1&b=%C3%A9'
    const target = redirect('profile', url, false)
    expect(target).toBe('/connexion?next=%2Fprofil%3Fa%3D1%26b%3D%25C3%25A9')
    expect(safeNextPath(new URL(target!, 'http://x').searchParams.get('next'))).toBe(url)
  })

  it('renders it with a session, and when the session is not known', () => {
    expect(redirect('profile', '/profil', true)).toBeNull()
    expect(redirect('profile', '/profil', undefined)).toBeNull()
  })

  it('sends a signed-in visitor of the login home, whatever next says', () => {
    expect(redirect('login', '/connexion', true)).toBe('/')
    expect(redirect('login', '/connexion?next=%2Fprofil', true)).toBe('/')
    expect(redirect('forgot-password', '/mot-de-passe-oublie', true)).toBe('/')
    expect(redirect('login', '/connexion', false)).toBeNull()
    expect(redirect('login', '/connexion', undefined)).toBeNull()
  })

  it('leaves public pages and unknown addresses alone', () => {
    expect(redirect('home', '/', false)).toBeNull()
    expect(redirect('home', '/', true)).toBeNull()
    expect(
      ssrAuthRedirect({
        route: undefined,
        url: '/x',
        search: '',
        signedIn: false,
        loginPath: '/connexion',
        homePath: '/',
      })
    ).toBeNull()
  })

  it('asks a session of the OAuth consent, except for prompt=none (API-270)', () => {
    expect(redirect('oauth-authorize', '/oauth/authorize?client_id=a', false)).toBe(
      '/connexion?next=%2Foauth%2Fauthorize%3Fclient_id%3Da'
    )
    expect(redirect('oauth-authorize', '/oauth/authorize?prompt=none', false)).toBeNull()
    expect(redirect('oauth-authorize', '/oauth/authorize?client_id=a', true)).toBeNull()
  })

  it('leaves a request asking for a new sign-in to its own form (API-275)', () => {
    expect(redirect('oauth-authorize', '/oauth/authorize?prompt=login+consent', false)).toBeNull()
    expect(redirect('oauth-authorize', '/oauth/authorize?max_age=0', false)).toBeNull()
    expect(redirect('oauth-authorize', '/oauth/authorize?prompt=consent', false)).not.toBeNull()
  })
})
