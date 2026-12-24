import { afterEach, describe, expect, it, vi } from 'vitest'

const pinned = vi.hoisted(() => ({ slug: null as string | null }))
vi.mock('@/config/appConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/appConfig')>()),
  getPinnedTeamSlug: () => pinned.slug,
}))

import {
  aliasAuthRedirect,
  aliasHandoffUrl,
  aliasNextPath,
  aliasRouteId,
  centralQuery,
  centralReturnOf,
  centralStartUrl,
  readCentralContext,
  readSiteHint,
  withoutMode,
} from './centralSignIn'

const MAIN = { name: 'Pédalons', url: 'https://www.pedalons.fr' }
const S = 'A'.repeat(43)
const C = 'b'.repeat(43)

afterEach(() => {
  pinned.slug = null
})

describe('centralStartUrl', () => {
  it('encodes the path, and the register mode', () => {
    expect(centralStartUrl('/sorties/x?a=1')).toBe(
      '/api/auth/central/start?next=%2Fsorties%2Fx%3Fa%3D1'
    )
    expect(centralStartUrl('/', 'register')).toBe('/api/auth/central/start?next=%2F&mode=register')
  })
})

describe('aliasRouteId', () => {
  it.each([
    ['/connexion', 'login'],
    ['/login', 'login'],
    ['/inscription', 'register'],
    ['/register', 'register'],
    ['/verifier-email', 'verifyEmail'],
    ['/mot-de-passe-oublie', 'forgotPassword'],
    ['/reset-password', 'resetPassword'],
    ['/oauth/authorize', 'oauthAuthorize'],
    ['/connexion/site', 'centralLogin'],
    ['/garmin', 'deviceVerifyGarmin'],
    ['/karoo', 'deviceVerifyKaroo'],
    ['/karoo/hammerhead', 'deviceHammerhead'],
    ['/plateforme', 'admin'],
    ['/platform/users', 'admin'],
    ['/plateforme/equipes/', 'admin'],
    ['/sorties/x', null],
    ['/', null],
    ['/plateformes', null],
  ])('%s is %s', (pathname, id) => {
    expect(aliasRouteId(pathname)).toBe(id)
  })
})

describe('aliasAuthRedirect', () => {
  const redirect = (pathname: string, search = '', signedIn = false, mainSite = MAIN) =>
    aliasAuthRedirect({ pathname, search, mainSite, signedIn })

  it('never redirects on the main site', () => {
    expect(
      aliasAuthRedirect({ pathname: '/connexion', search: '', mainSite: null, signedIn: false })
    ).toBeNull()
    expect(
      aliasAuthRedirect({
        pathname: '/karoo',
        search: '?code=X',
        mainSite: undefined,
        signedIn: false,
      })
    ).toBeNull()
  })

  it('sends a login without session to the central start, keeping next and mode', () => {
    expect(redirect('/connexion')).toBe('/api/auth/central/start?next=%2F')
    expect(redirect('/connexion', '?next=%2Fsorties%2Fx')).toBe(
      '/api/auth/central/start?next=%2Fsorties%2Fx'
    )
    expect(redirect('/connexion', '?mode=register')).toBe(
      '/api/auth/central/start?next=%2F&mode=register'
    )
  })

  it('refuses an unsafe next', () => {
    expect(redirect('/connexion', '?next=%2F%2Fevil.example')).toBe(
      '/api/auth/central/start?next=%2F'
    )
  })

  it('sends a login with a session to its next', () => {
    expect(redirect('/connexion', '?next=%2Fprofil', true)).toBe('/profil')
    expect(redirect('/connexion', '', true)).toBe('/')
  })

  it('lets the error card render', () => {
    expect(redirect('/connexion', '?signin_error=expired&next=%2F')).toBeNull()
  })

  it('sends the app-only register route to the central start in register mode', () => {
    expect(redirect('/inscription')).toBe('/api/auth/central/start?next=%2F&mode=register')
    expect(redirect('/inscription', '', true)).toBe('/')
  })

  it('hands the pages only the main site serves over to it, same path and query', () => {
    expect(redirect('/karoo', '?code=X')).toBe('https://www.pedalons.fr/karoo?code=X')
    expect(redirect('/plateforme/domaines')).toBe('https://www.pedalons.fr/plateforme/domaines')
    expect(redirect('/reset-password', '?token=T', true)).toBe(
      'https://www.pedalons.fr/reset-password?token=T'
    )
  })

  it('renders anything else', () => {
    expect(redirect('/sorties/x')).toBeNull()
  })
})

describe('aliasHandoffUrl', () => {
  it('leaves the login and register to the page itself', () => {
    expect(aliasHandoffUrl({ pathname: '/connexion', search: '', mainSite: MAIN })).toBeNull()
    expect(aliasHandoffUrl({ pathname: '/inscription', search: '', mainSite: MAIN })).toBeNull()
  })
})

describe('the central context', () => {
  const search = `?client_id=alias%3A0kx2a3b4c5d6e&state=${S}&code_challenge=${C}&code_challenge_method=S256&next=%2Fsorties%2Fx`

  it('reads what start put on the URL', () => {
    expect(readCentralContext(search)).toEqual({
      clientId: 'alias:0kx2a3b4c5d6e',
      state: S,
      codeChallenge: C,
      next: '/sorties/x',
    })
  })

  it('reads the register mode, and falls back to / on an unsafe next', () => {
    expect(readCentralContext(search + '&mode=register')?.mode).toBe('register')
    expect(readCentralContext(search.replace('%2Fsorties%2Fx', '%2F%2Fevil'))?.next).toBe('/')
  })

  it.each([
    [''],
    ['?client_id=pdl_x&state=' + S + '&code_challenge=' + C + '&code_challenge_method=S256'],
    [`?client_id=alias%3A0kx2a3b4c5d6e&state=short&code_challenge=${C}&code_challenge_method=S256`],
    [`?client_id=alias%3A0kx2a3b4c5d6e&state=${S}&code_challenge=${C}`],
  ])('refuses %j', (value) => {
    expect(readCentralContext(value)).toBeNull()
  })

  it('round-trips through centralQuery, and names the team site to return to', () => {
    const ctx = readCentralContext(search + '&mode=register')!
    expect(readCentralContext('?' + centralQuery(ctx))).toEqual(ctx)
    expect(centralReturnOf(ctx)).toEqual({ clientId: 'alias:0kx2a3b4c5d6e', next: '/sorties/x' })
  })
})

describe('the forgot mode and the site hint (docs/LEDGER_*.md API-291)', () => {
  const search = `?client_id=alias%3A0kx2a3b4c5d6e&state=${S}&code_challenge=${C}&code_challenge_method=S256&next=%2F`

  it('reads the forgot mode, round-trips it, and drops it with withoutMode', () => {
    const ctx = readCentralContext(search + '&mode=forgot')!
    expect(ctx.mode).toBe('forgot')
    expect(readCentralContext('?' + centralQuery(ctx))).toEqual(ctx)
    const bare = withoutMode(ctx)
    expect(bare.mode).toBeUndefined()
    expect(centralQuery(bare)).not.toContain('mode=')
    expect(ctx.mode).toBe('forgot')
  })

  it('ignores any other mode', () => {
    expect(readCentralContext(search + '&mode=admin')?.mode).toBeUndefined()
  })

  it('reads a well-formed site hint only', () => {
    expect(readSiteHint('?token=T&site=alias%3A0kx2a3b4c5d6e')).toBe('alias:0kx2a3b4c5d6e')
    expect(readSiteHint('?token=T')).toBeNull()
    expect(readSiteHint('?site=https%3A%2F%2Fevil.example')).toBeNull()
    expect(readSiteHint('?site=alias%3A0kx2')).toBeNull()
    expect(readSiteHint('?site=pdl_0123')).toBeNull()
  })
})

describe('aliasNextPath', () => {
  it('prefers ?next=', () => {
    expect(aliasNextPath({ search: '?next=%2Fa', state: { from: { pathname: '/b' } } })).toBe('/a')
  })

  it('falls back to where the router came from, in browser space on a pinned host', () => {
    expect(
      aliasNextPath({ search: '', state: { from: { pathname: '/sorties/x', search: '?p=2' } } })
    ).toBe('/sorties/x?p=2')
    pinned.slug = 'club'
    expect(
      aliasNextPath({ search: '', state: { from: { pathname: '/equipes/club/sorties/x' } } })
    ).toBe('/sorties/x')
  })

  it('carries a team invitation link, token included (API-340)', () => {
    expect(
      aliasNextPath({
        search: '',
        state: { from: { pathname: '/rejoindre', search: `?token=${S}` } },
      })
    ).toBe(`/rejoindre?token=${S}`)
  })

  it('is / when nothing says', () => {
    expect(aliasNextPath({ search: '', state: null })).toBe('/')
    expect(aliasNextPath({ search: '?next=%2F%2Fevil', state: null })).toBe('/')
  })
})
