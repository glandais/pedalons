import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { GpxPreviewDto, TeamDetailDto, UserDto } from '@/api/dto'
import { getGetPreviewQueryKey } from '@/api/endpoints/gpx-previews/gpx-previews'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { useAuthStore } from '@/store/authStore'
import { makeLoader } from './RouteGenerator'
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
}

/** Where the route's loader sends the visitor, with the status; undefined when the page renders. */
async function open(id: string, { team, preview }: Cache) {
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
  const config = routesConfig.find((route) => route.id === id)!
  const loader = makeLoader({ ...config, prefetch: undefined }, queryClient)
  const params = { teamSlug: 'np', adSlug: 'velo', previewId: 'p1' }
  try {
    // A query string, to see it dropped: a filter means nothing on the page of arrival.
    await loader({ request: new Request('https://pedalons.fr/page?q=a'), params })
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
