import { QueryClient, type QueryKey } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ConfigDto, GpxPreviewDto, TeamDetailDto, UserDto } from '@/api/dto'
import { getGetAdQueryKey } from '@/api/endpoints/ads/ads'
import { getGetPostQueryKey } from '@/api/endpoints/posts/posts'
import { getGetRideQueryKey } from '@/api/endpoints/rides/rides'
import { getGetRouteQueryKey } from '@/api/endpoints/routes/routes'
import { getGetPageQueryKey } from '@/api/endpoints/team-pages/team-pages'
import { getGetTripQueryKey } from '@/api/endpoints/trips/trips'
import { getGetPreviewQueryKey } from '@/api/endpoints/gpx-previews/gpx-previews'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { useAuthStore } from '@/store/authStore'
import { buildRoutes, makeLoader } from './RouteGenerator'
import { seedAppConfig } from './appConfig'
import { paths } from './paths'
import { routesConfig } from './routes.config'

/**
 * The pages their data sends elsewhere answer a real redirect (docs/LEDGER_*.md WEB-378): each
 * route's own `dataRedirect`, through the loader the server and the browser both run. Only the
 * `prefetch` is left out — the cache is filled by hand, as it would have.
 */

const ALL_ON = {
  enableRides: true,
  enableTrips: true,
  enableRoutes: true,
  enablePosts: true,
  enableAds: true,
}
type Team = Partial<typeof ALL_ON> & { role?: string | null; slug?: string }

const ME = { id: 'u1', platformRole: 'USER' } as unknown as UserDto

const session = {
  member: { user: ME, isAuthenticated: true, isInitialized: true },
  anonymous: { user: null, isAuthenticated: false, isInitialized: true },
  unknown: { user: null, isAuthenticated: false, isInitialized: false },
}

interface Cache {
  team?: Team
  preview?: Pick<GpxPreviewDto, 'owned'>
  /** The ride, trip, post, route, ad or team page of the address, as far as a guard reads it. */
  content?: Record<string, unknown>
}

const CONTENT_KEYS = [
  getGetRideQueryKey('np', 'sortie'),
  getGetTripQueryKey('np', 'voyage'),
  getGetPostQueryKey('np', 'article'),
  getGetRouteQueryKey('np', 'boucle'),
  getGetPageQueryKey('np', 'page'),
  getGetAdQueryKey('np', 'velo'),
]
const CONTENT_SLUGS = ['sortie', 'voyage', 'article', 'boucle', 'page', 'velo']

/** Where the route's loader sends the visitor, with the status; undefined when the page renders. */
async function open(id: string, { team, preview, content }: Cache, search = '?q=a') {
  const queryClient = new QueryClient()
  if (team) {
    queryClient.setQueryData(getGetTeamQueryKey('np'), {
      slug: 'np',
      role: 'MEMBER',
      ...ALL_ON,
      ...team,
    } as unknown as TeamDetailDto)
  }
  if (preview) {
    queryClient.setQueryData(getGetPreviewQueryKey('p1'), {
      id: 'p1',
      ...preview,
    } as GpxPreviewDto)
  }
  if (content) {
    CONTENT_KEYS.forEach((key, i) =>
      queryClient.setQueryData<unknown>(key as QueryKey, { slug: CONTENT_SLUGS[i], ...content })
    )
  }
  const config = routesConfig.find((route) => route.id === id)!
  const loader = makeLoader({ ...config, prefetch: undefined }, queryClient)
  const params = {
    teamSlug: 'np',
    adSlug: 'velo',
    previewId: 'p1',
    rideSlug: 'sortie',
    groupId: 'g1',
    tripSlug: 'voyage',
    stageSlug: 'etape',
    postSlug: 'article',
    routeSlug: 'boucle',
    pageSlug: 'page',
    templateSlug: 'modele',
  }
  try {
    // A query string, to see it dropped: a filter means nothing on the page of arrival.
    await loader({ request: new Request(`https://pedalons.fr/page${search}`), params })
    return undefined
  } catch (thrown) {
    if (!(thrown instanceof Response)) throw thrown
    return `${thrown.status} ${thrown.headers.get('Location')}`
  }
}

const NO_AGENDA = { enableRides: false, enableTrips: false }
const TO_TEAM = `302 ${paths.team('np')}`
const TO_AGENDA = `302 ${paths.teamAgenda('np')}`
const TO_ADS = `302 ${paths.ads('np')}`
const TO_PREVIEW = `302 ${paths.gpxToolsView('p1')}`

/** Every migrated guard: what is cached when it sends the visitor away, and where. */
const LEAVES: [id: string, why: string, cache: Cache, to: string][] = [
  ['team-agenda', 'neither rides nor trips', { team: NO_AGENDA }, TO_TEAM],
  [
    'team-agenda',
    'no routes, which rides and trips need',
    { team: { enableRoutes: false } },
    TO_TEAM,
  ],
  ['team-posts', 'posts off', { team: { enablePosts: false } }, TO_TEAM],
  ['routes', 'routes off', { team: { enableRoutes: false } }, TO_TEAM],
  ['routes-map', 'routes off', { team: { enableRoutes: false } }, TO_TEAM],
  ['team-calendar', 'neither rides nor trips', { team: NO_AGENDA }, TO_TEAM],
  ['team-calendar', 'an outsider', { team: { role: null } }, TO_AGENDA],
  // The module before the role: the agenda would only send them on.
  ['team-calendar', 'an outsider, no agenda', { team: { ...NO_AGENDA, role: null } }, TO_TEAM],
  ['ads', 'ads off', { team: { enableAds: false } }, TO_TEAM],
  ['ad-detail', 'ads off', { team: { enableAds: false } }, TO_TEAM],
  ['ad-detail', 'an outsider', { team: { role: null } }, TO_ADS],
  ['ad-detail', 'an outsider, ads off', { team: { enableAds: false, role: null } }, TO_TEAM],
  ['gpx-tools-edit', "someone else's preview", { preview: { owned: false } }, TO_PREVIEW],
]
const PUBLIC = ['team-agenda', 'team-posts', 'routes', 'routes-map']
const TEAM_ROUTES = [...PUBLIC, 'team-calendar', 'ads', 'ad-detail']

describe('the pages their data sends elsewhere (WEB-378)', () => {
  const initial = useAuthStore.getState()
  beforeEach(() => useAuthStore.setState(session.member))
  afterEach(() => useAuthStore.setState(initial, true))

  it.each(LEAVES)('%s leaves: %s', async (id, _why, cache, to) => {
    expect(await open(id, cache)).toBe(to)
  })

  it.each(LEAVES.filter(([id]) => PUBLIC.includes(id)))(
    '%s leaves for an anonymous visitor too: %s',
    async (id, _why, cache, to) => {
      useAuthStore.setState(session.anonymous)
      expect(await open(id, { team: { ...cache.team, role: null } })).toBe(to)
    }
  )

  it.each(LEAVES)('%s stays while the session is unknown: %s', async (id, _why, cache) => {
    useAuthStore.setState(session.unknown)
    expect(await open(id, cache)).toBeUndefined()
  })

  it.each(LEAVES.filter(([id]) => !PUBLIC.includes(id)))(
    '%s leaves an anonymous visitor to the login: %s',
    async (id, _why, cache) => {
      useAuthStore.setState(session.anonymous)
      expect(await open(id, cache)).toBeUndefined()
    }
  )

  it.each(TEAM_ROUTES)('%s stays for a member, everything on', async (id) => {
    expect(await open(id, { team: {} })).toBeUndefined()
  })

  it.each(PUBLIC)('%s stays for an anonymous visitor, everything on', async (id) => {
    useAuthStore.setState(session.anonymous)
    expect(await open(id, { team: { role: null } })).toBeUndefined()
  })

  it('the ad list stays for an outsider: the page says whom the ads are for', async () => {
    expect(await open('ads', { team: { role: null } })).toBeUndefined()
  })

  it.each(['team-calendar', 'ad-detail'])('%s stays for a platform admin', async (id) => {
    useAuthStore.setState({ user: { ...ME, platformRole: 'PLATFORM_ADMIN' } })
    expect(await open(id, { team: { role: null } })).toBeUndefined()
  })

  it('a preview stays for its owner', async () => {
    expect(await open('gpx-tools-edit', { preview: { owned: true } })).toBeUndefined()
  })

  it.each([...TEAM_ROUTES, 'gpx-tools-edit'])(
    '%s stays when nothing was read: a 404 stays a 404',
    async (id) => {
      expect(await open(id, {})).toBeUndefined()
    }
  )

  it.each(LEAVES.filter(([id]) => id !== 'gpx-tools-edit'))(
    '%s stays under a former slug, whose 301 comes first: %s',
    async (id, _why, cache) => {
      expect(await open(id, { team: { ...cache.team, slug: 'n-peloton' } })).toBeUndefined()
    }
  )
})

const READ_ONLY = { content: { permissions: { canEdit: false } } }
const EDITABLE = { content: { permissions: { canEdit: true } } }
const TO_ROUTES = `302 ${paths.routes('np')}`

/** The forms and the management pages: a plain member (the default role) unless said otherwise. */
const FORMS: [id: string, why: string, cache: Cache, to: string][] = [
  ['ride-new', 'rides off', { team: { role: 'ADMIN', enableRides: false } }, TO_TEAM],
  ['ride-new', 'routes off', { team: { role: 'ADMIN', enableRoutes: false } }, TO_TEAM],
  ['ride-new', 'a member', { team: {} }, TO_TEAM],
  ['ride-edit', 'rides off', { team: { enableRides: false }, ...EDITABLE }, TO_TEAM],
  ['ride-edit', 'routes off', { team: { enableRoutes: false }, ...EDITABLE }, TO_TEAM],
  ['ride-edit', 'read only', { team: {}, ...READ_ONLY }, `302 ${paths.ride('np', 'sortie')}`],
  ['trip-new', 'trips off', { team: { role: 'ADMIN', enableTrips: false } }, TO_TEAM],
  ['trip-new', 'routes off', { team: { role: 'ADMIN', enableRoutes: false } }, TO_TEAM],
  ['trip-new', 'a member', { team: {} }, TO_TEAM],
  ['trip-edit', 'trips off', { team: { enableTrips: false }, ...EDITABLE }, TO_TEAM],
  ['trip-edit', 'routes off', { team: { enableRoutes: false }, ...EDITABLE }, TO_TEAM],
  ['trip-edit', 'read only', { team: {}, ...READ_ONLY }, `302 ${paths.trip('np', 'voyage')}`],
  ['post-new', 'posts off', { team: { role: 'ADMIN', enablePosts: false } }, TO_TEAM],
  ['post-new', 'a member', { team: {} }, TO_TEAM],
  ['post-edit', 'posts off', { team: { enablePosts: false }, ...EDITABLE }, TO_TEAM],
  ['post-edit', 'read only', { team: {}, ...READ_ONLY }, `302 ${paths.post('np', 'article')}`],
  ['route-new', 'routes off', { team: { role: 'ADMIN', enableRoutes: false } }, TO_TEAM],
  ['route-new', 'a member', { team: {} }, TO_ROUTES],
  ['route-new', 'a member, routes off', { team: { enableRoutes: false } }, TO_TEAM],
  ['route-generate', 'routes off', { team: { role: 'ADMIN', enableRoutes: false } }, TO_TEAM],
  ['route-generate', 'a member', { team: {} }, TO_ROUTES],
  ['route-edit', 'routes off', { team: { enableRoutes: false }, ...EDITABLE }, TO_TEAM],
  ['route-edit', 'read only', { team: {}, ...READ_ONLY }, TO_ROUTES],
  ['ad-new', 'ads off', { team: { enableAds: false } }, TO_TEAM],
  ['ad-new', 'an outsider', { team: { role: null } }, TO_ADS],
  ['ad-edit', 'ads off', { team: { enableAds: false }, ...EDITABLE }, TO_TEAM],
  ['ad-edit', 'an outsider', { team: { role: null } }, TO_ADS],
  ['ad-edit', 'read only', { team: {}, ...READ_ONLY }, TO_ADS],
  ['ride-template-new', 'a member', { team: {} }, TO_TEAM],
  ['ride-template-edit', 'a member', { team: {} }, TO_TEAM],
  ['ride-templates', 'a member', { team: {} }, TO_TEAM],
  ['ride-program', 'a member', { team: {} }, TO_TEAM],
  ['team-admin-places', 'a member', { team: {} }, TO_TEAM],
  ['team-admin-reports', 'a member', { team: {} }, TO_TEAM],
  ['team-settings', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-identity', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-departures', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-visibility', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-features', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-plan', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-webhooks', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-settings-delete', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-members', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-admin-tags', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-admin-pages', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-admin-page-new', 'an organizer', { team: { role: 'ORGANIZER' } }, TO_TEAM],
  ['team-admin-page-edit', 'read only', { team: { role: 'ADMIN' }, ...READ_ONLY }, TO_TEAM],
]
const FORM_ROUTES = [...new Set(FORMS.map(([id]) => id))]
const EDIT_CONTENT = ['ride-edit', 'trip-edit', 'post-edit', 'route-edit', 'team-admin-page-edit']
const ORGANIZER_ROUTES = [
  'ride-new',
  'trip-new',
  'post-new',
  'route-new',
  'route-generate',
  'ride-template-new',
  'ride-template-edit',
  'ride-templates',
  'ride-program',
  'team-admin-places',
  'team-admin-reports',
]

describe('the forms and the management pages (WEB-378)', () => {
  const initial = useAuthStore.getState()
  beforeEach(() => useAuthStore.setState(session.member))
  afterEach(() => useAuthStore.setState(initial, true))

  it.each(FORMS)('%s leaves: %s', async (id, _why, cache, to) => {
    expect(await open(id, cache)).toBe(to)
  })

  it.each(FORMS)('%s stays while the session is unknown: %s', async (id, _why, cache) => {
    useAuthStore.setState(session.unknown)
    expect(await open(id, cache)).toBeUndefined()
  })

  it.each(FORMS)('%s leaves an anonymous visitor to the login: %s', async (id, _why, cache) => {
    useAuthStore.setState(session.anonymous)
    expect(await open(id, cache)).toBeUndefined()
  })

  it.each(FORMS)('%s stays under a former slug: %s', async (id, _why, cache) => {
    expect(await open(id, { ...cache, team: { ...cache.team, slug: 'n-peloton' } })).toBeUndefined()
  })

  it.each(FORM_ROUTES)('%s stays when no team was read', async (id) => {
    expect(await open(id, READ_ONLY)).toBeUndefined()
  })

  it.each(EDIT_CONTENT)('%s stays when its content was not read: a 404 stays a 404', async (id) => {
    const everythingOff = {
      enableRides: false,
      enableTrips: false,
      enablePosts: false,
      enableRoutes: false,
    }
    expect(await open(id, { team: everythingOff })).toBeUndefined()
  })

  it('ad-edit stays for a member when the ad was not read', async () => {
    expect(await open('ad-edit', { team: {} })).toBeUndefined()
  })

  it.each(FORM_ROUTES)('%s stays for an administrator', async (id) => {
    expect(await open(id, { team: { role: 'ADMIN' }, ...EDITABLE })).toBeUndefined()
  })

  it.each(FORM_ROUTES)('%s stays for a platform admin who is no member', async (id) => {
    useAuthStore.setState({ user: { ...ME, platformRole: 'PLATFORM_ADMIN' } })
    expect(await open(id, { team: { role: null }, ...EDITABLE })).toBeUndefined()
  })

  it.each(ORGANIZER_ROUTES)('%s stays for an organizer', async (id) => {
    expect(await open(id, { team: { role: 'ORGANIZER' } })).toBeUndefined()
  })

  it.each(['ad-new', 'ad-edit'])('%s stays for a member who may', async (id) => {
    expect(await open(id, { team: {}, ...EDITABLE })).toBeUndefined()
  })
})

describe("the administration's own address, which has no page (WEB-378)", () => {
  const initial = useAuthStore.getState()
  beforeEach(() => useAuthStore.setState(session.member))
  afterEach(() => useAuthStore.setState(initial, true))

  it.each([
    ['ADMIN', paths.teamSettings('np')],
    ['ORGANIZER', paths.rideTemplates('np')],
    ['MEMBER', paths.team('np')],
    [null, paths.team('np')],
  ])('%s', async (role, to) => {
    expect(await open('team-admin', { team: { role } })).toBe(`302 ${to}`)
  })

  it('stays when no team was read, and before the login', async () => {
    expect(await open('team-admin', {})).toBeUndefined()
    useAuthStore.setState(session.anonymous)
    expect(await open('team-admin', { team: {} })).toBeUndefined()
  })
})

describe("the platform's administration (WEB-378)", () => {
  const initial = useAuthStore.getState()
  afterEach(() => useAuthStore.setState(initial, true))
  const pages = routesConfig.filter(({ id }) => id === 'admin' || id.startsWith('admin-'))

  it('has all its pages here', () => expect(pages).toHaveLength(9))

  it.each(pages.map(({ id }) => id))('%s', async (id) => {
    useAuthStore.setState(session.member)
    expect(await open(id, {})).toBe(`302 ${paths.home()}`)
    useAuthStore.setState({ user: { ...ME, platformRole: 'PLATFORM_ADMIN' } })
    expect(await open(id, {})).toBeUndefined()
    // The login comes first, and an unknown session is the client's to settle.
    useAuthStore.setState(session.anonymous)
    expect(await open(id, {})).toBeUndefined()
    useAuthStore.setState(session.unknown)
    expect(await open(id, {})).toBeUndefined()
  })
})

describe('the fullscreen maps without a route (WEB-378)', () => {
  const initial = useAuthStore.getState()
  afterEach(() => useAuthStore.setState(initial, true))
  const TO_GROUP = `302 ${paths.rideGroup('np', 'sortie', 'g1')}`
  const TO_STAGE = `302 ${paths.stage('np', 'voyage', 'etape')}`
  const stage = (slug: string, route?: { slug: string }) => ({
    content: { stages: [{ slug, route }] },
  })

  it.each<[id: string, why: string, cache: Cache, to: string | undefined]>([
    [
      'ride-map',
      'no route',
      { content: { groups: [{ id: 'g1' }] } },
      `302 ${paths.ride('np', 'sortie')}`,
    ],
    // A route is named: it may have failed to load, which is no reason to leave
    ['ride-map', 'a route', { content: { groups: [{ id: 'g1', routeSlug: 'b' }] } }, undefined],
    [
      'ride-group-map',
      'no route',
      { content: { groups: [{ id: 'g1' }, { id: 'g2', routeSlug: 'b' }] } },
      TO_GROUP,
    ],
    [
      'ride-group-map',
      'unknown group',
      { content: { groups: [{ id: 'g2', routeSlug: 'b' }, { id: 'g3' }] } },
      TO_GROUP,
    ],
    [
      'ride-group-map',
      'a route',
      { content: { groups: [{ id: 'g1', routeSlug: 'b' }, { id: 'g2' }] } },
      undefined,
    ],
    ['stage-map', 'no route', stage('etape'), TO_STAGE],
    ['stage-map', 'unknown stage', stage('autre', { slug: 'b' }), TO_STAGE],
    ['stage-map', 'a route', stage('etape', { slug: 'b' }), undefined],
    ['ride-map', 'ride not read', {}, undefined],
    ['ride-group-map', 'ride not read', {}, undefined],
    ['stage-map', 'trip not read', {}, undefined],
  ])('%s, anonymous: %s', async (id, _why, cache, to) => {
    useAuthStore.setState(session.anonymous)
    expect(await open(id, cache)).toBe(to)
  })

  it.each<[id: string, content: Record<string, unknown>]>([
    ['ride-map', { groups: [{ id: 'g1' }] }],
    ['ride-group-map', { groups: [{ id: 'g1' }, { id: 'g2' }] }],
    ['stage-map', { stages: [{ slug: 'etape' }] }],
    ['trip-map', { stages: [{ slug: 'etape' }] }],
  ])('%s stays under a former slug, whose 301 comes first', async (id, content) => {
    expect(await open(id, { team: { slug: 'n-peloton' }, content })).toBeUndefined()
    expect(await open(id, { team: {}, content })).toMatch(/^302 /)
  })
})

describe('the GPX planner a domain closes (WEB-378)', () => {
  const initial = useAuthStore.getState()
  beforeEach(() => useAuthStore.setState(session.member))
  afterEach(() => {
    useAuthStore.setState(initial, true)
    seedAppConfig(null as unknown as ConfigDto)
  })
  const config = (enableGpxPlanner: boolean) => seedAppConfig({ enableGpxPlanner } as ConfigDto)

  it('leaves for the GPX tools', async () => {
    config(false)
    expect(await open('gpx-tools-new', {})).toBe(`302 ${paths.gpxTools()}`)
  })

  it('stays when it is open, and when the config could not be read', async () => {
    expect(await open('gpx-tools-new', {})).toBeUndefined()
    config(true)
    expect(await open('gpx-tools-new', {})).toBeUndefined()
  })

  it.each(['anonymous', 'unknown'] as const)('stays when the session is %s', async (who) => {
    config(false)
    useAuthStore.setState(session[who])
    expect(await open('gpx-tools-new', {})).toBeUndefined()
  })
})

describe('the central sign-in screen, mode=forgot (WEB-378, API-291)', () => {
  const initial = useAuthStore.getState()
  beforeEach(() => useAuthStore.setState(session.anonymous))
  afterEach(() => useAuthStore.setState(initial, true))
  const context = (extra: Record<string, string>) =>
    `?${new URLSearchParams({
      client_id: 'alias:0abcdefghjkmn',
      state: 's'.repeat(43),
      code_challenge: 'c'.repeat(43),
      code_challenge_method: 'S256',
      next: '/agenda',
      ...extra,
    })}`

  it('leaves for the forgotten-password form, the context without its mode', async () => {
    expect(await open('central-login', {}, context({ mode: 'forgot' }))).toBe(
      `302 ${paths.forgotPassword()}${context({})}`
    )
  })

  it('never carries a `next` that leaves the site', async () => {
    const search = context({ mode: 'forgot', next: '//evil.example' })
    expect(await open('central-login', {}, search)).toBe(
      `302 ${paths.forgotPassword()}${context({ next: '/' })}`
    )
  })

  it('stays without the mode, or with a malformed context', async () => {
    expect(await open('central-login', {}, context({}))).toBeUndefined()
    expect(await open('central-login', {}, context({ mode: 'register' }))).toBeUndefined()
    expect(
      await open('central-login', {}, context({ mode: 'forgot', client_id: 'x' }))
    ).toBeUndefined()
  })

  it.each(['member', 'unknown'] as const)('stays when the session is %s', async (who) => {
    useAuthStore.setState(session[who])
    expect(await open('central-login', {}, context({ mode: 'forgot' }))).toBeUndefined()
  })
})

describe('the pages a single-team site does not have (WEB-378)', () => {
  afterEach(() => seedAppConfig(null as unknown as ConfigDto))

  const loaderOf = (path: string) =>
    buildRoutes(new QueryClient())
      .flatMap((route) => [route, ...(route.children ?? [])])
      .find((route) => route.path === path)?.loader as
      ((args: { request: Request }) => unknown) | undefined

  it.each([paths.teams(), paths.teamsNew()])('%s leaves for the home page', (path) => {
    seedAppConfig({ singleTeam: true } as ConfigDto)
    let thrown: unknown
    try {
      loaderOf(path)!({ request: new Request(`https://pedalons.fr${path}`) })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(Response)
    expect((thrown as Response).status).toBe(302)
    expect((thrown as Response).headers.get('Location')).toBe(paths.home())
  })
})
