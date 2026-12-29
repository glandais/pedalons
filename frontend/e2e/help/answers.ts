import { readFileSync } from 'node:fs'
import type {
  CalendarEventsResponse,
  CalendarTokenDto,
  CentralSignInRequestDto,
  ConfigDto,
  GeneratedRouteDto,
  GpsServiceConnectionDto,
  GpsServiceType,
  JoinRequestListResponse,
  NotificationListResponse,
  NotificationPreferencesDto,
  OAuthAuthorizationRequestDto,
  PostDto,
  PushReachDto,
  RideDto,
  RideStoriesResponse,
  RollCallDto,
  RouteDetailDto,
  RouteGeneratorCatalogResponse,
  RouteGeneratorResponse,
  TeamDetailDto,
  TeamInviteLinkDto,
  TeamWebhookDto,
  TeamWebhookTestDto,
  TrackDto,
  UserDto,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline.ts'
import { retouchOffer, retouchProposals } from './retouch.ts'
import { demoTrack, lengthM, routeStats } from './tracks.ts'
import { rideWeather, withWeatherLine } from './weather.ts'

/**
 * What the e2e stack answers otherwise than production, put right for the captures: one list for
 * the site (capture.ts, in the browser) and for the app (scripts/help-captures.mjs, which stands
 * between it and the stack). Node reads this file as it is: type-only syntax, imports with their
 * extension.
 *
 * Keyed by help page, then by « METHOD path ». `change` gets the stack's answer; `replace` does not
 * ask the stack.
 */
type Change = { change: (real: never) => unknown } | { replace: () => unknown }
export type Answers = Record<string, Change>

const change = <T>(to: (real: T) => T): Change => ({ change: to })

const everywhere: Answers = {
  'GET /api/config': change<ConfigDto>((real) => ({
    ...real,
    appName: 'Pédalons',
    enableGpxPlanner: true,
    gpsAutoSyncEnabled: true,
    webPush: {
      apiKey: 'help',
      projectId: 'help',
      appId: 'help',
      messagingSenderId: 'help',
      vapidKey: 'help',
    },
  })),
}

/**
 * No GPS service can be connected on the stack, and what it offers depends on the credentials its
 * database holds for the domain — often none. Production offers all three.
 */
const available = change<GpsServiceType[]>(() => ['GARMIN', 'HAMMERHEAD', 'WAHOO'])

const connected: GpsServiceConnectionDto = {
  serviceType: 'GARMIN',
  displayName: 'Garmin Connect',
  connectedAt: '2026-06-01T08:00:00Z',
  autoSync: false,
  autoSyncState: 'OFF',
  autoSyncRouteCount: 0,
}

const byPage: Record<string, Answers> = {
  // Claude describes itself by a document the stack would fetch from claude.ai at each run.
  'ai-assistants': { 'GET /api/oauth/authorize': { replace: assistantRequest } },
  'device-apps': { 'GET /api/gps/available': available },
  'send-to-gps': {
    'GET /api/gps/available': available,
    'GET /api/users/me': change<UserDto>((user) => ({ ...user, connectedServices: [connected] })),
  },
  notifications: {
    // Each run of join-team leaves the invitation it cancels in this inbox.
    'GET /api/notifications': change<NotificationListResponse>((real) => {
      const items = real.items.filter(({ type }) => type !== 'TEAM_INVITATION')
      return { ...real, items, total: items.length }
    }),
    // Production offers push and no e-mail (docs/LEDGER_*.md NOTIF-2), the stack the opposite.
    'GET /api/notifications/preferences': change<NotificationPreferencesDto>((real) => ({
      ...real,
      channels: ['PUSH'],
      preferences: real.preferences.map((cell) => ({ ...cell, channel: 'PUSH' })),
    })),
  },
  // The app shows the address next to « Supprimer le compte ».
  'data-account': {
    'GET /api/users/me': change<UserDto>((user) => ({
      ...user,
      email: `${user.displayName.toLowerCase().replace(' ', '.')}@example.com`,
    })),
  },
  // The stack's own address, in the feed's link.
  calendar: {
    'GET /api/calendar/token': change<CalendarTokenDto>((real) => ({
      ...real,
      globalFeedUrl: production(real.globalFeedUrl),
      teamFeedUrlTemplate: production(real.teamFeedUrlTemplate),
    })),
  },
  // The link at production's address, its token made up, and an end date that no new run moves.
  'invite-members': Object.fromEntries(
    ['vc-du-lac-d-annecy', 'annecy-lakeside-cycling'].map((team) => [
      `GET /api/teams/${team}/invite-link`,
      change<TeamInviteLinkDto>((real) =>
        real.active
          ? {
              ...real,
              url: 'https://www.pedalons.fr/join?token=k3Vq8ZrT5nW1xYb7',
              expiresAt: '2027-07-07T10:00:00Z' as TeamInviteLinkDto['expiresAt'],
            }
          : real
      ),
    ])
  ),
  'find-route': surfaces(),
  'retouch-route': {
    'GET /api/teams/vc-du-lac-d-annecy/routes/tour-du-lac-d-annecy/retouch': {
      replace: retouchOffer,
    },
    'GET /api/teams/annecy-lakeside-cycling/routes/lake-annecy-loop/retouch': {
      replace: retouchOffer,
    },
    'POST /api/teams/vc-du-lac-d-annecy/routes/tour-du-lac-d-annecy/retouch': {
      replace: retouchProposals,
    },
    'POST /api/teams/annecy-lakeside-cycling/routes/lake-annecy-loop/retouch': {
      replace: retouchProposals,
    },
  },
  webhook: { ...hook('vc-du-lac-d-annecy', 'fr'), ...hook('annecy-lakeside-cycling', 'en') },
  'generate-route': generator(),
  // The app's planner is opened on a proposal, not drawn by hand: its map is out of Patrol's reach.
  'add-route': generator(),
}

/**
 * A team's chat webhook, answered here rather than saved on the stack, whose announcements would
 * then be posted to that address: a Slack channel, its last message delivered, and the test
 * message received.
 */
function hook(team: string, language: string): Answers {
  return {
    [`GET /api/teams/${team}/webhook`]: {
      replace: (): TeamWebhookDto => ({
        configured: true,
        maskedUrl: 'https://hooks.slack.com/…Xq7v',
        kind: 'SLACK',
        language,
        enabled: true,
        lastStatus: 'SENT',
        lastAttemptAt: '2026-06-01T07:12:00Z',
      }),
    },
    [`POST /api/teams/${team}/webhook/test`]: {
      replace: (): TeamWebhookTestDto => ({ success: true, statusCode: 200 }),
    },
    // The comments' own hook (NOTIF-23): another service, another channel.
    [`GET /api/teams/${team}/webhook/comments`]: {
      replace: (): TeamWebhookDto => ({
        configured: true,
        maskedUrl: 'https://mattermost.example.com/…k3fd',
        kind: 'MATTERMOST',
        language,
        enabled: true,
        lastStatus: 'SENT',
        lastAttemptAt: '2026-06-01T07:12:00Z',
      }),
    },
  }
}

/**
 * The stack computes no surface (no call to Stadia Maps, `.env.e2e`): without one, a route's page
 * offers no « Pente / Revêtement » switch. The lake's loop, as the worker would have stored it.
 */
function surfaces(): Answers {
  const surfaced = (spans: (at: (share: number) => number) => TrackDto['surfaces']) =>
    change<RouteDetailDto>((route) => ({
      ...route,
      tracks: route.tracks.map((track) => {
        const length = track.line.coordinates.at(-1)?.[3] ?? 0
        return {
          ...track,
          surfaceState: 'READY',
          surfaces: spans((share) => share * length),
        }
      }),
    }))
  const withSurfaces = surfaced((at) => [
    { from: 0, to: at(0.18), surface: 'PAVED' },
    { from: at(0.18), to: at(0.42), surface: 'PATH' },
    { from: at(0.42), to: at(0.47), surface: 'PAVED_ROUGH' },
    { from: at(0.47), to: at(1), surface: 'PAVED' },
  ])
  // The Forclaz, for its climb's detail: asphalt all the way up.
  const paved = surfaced((at) => [{ from: 0, to: at(1), surface: 'PAVED' }])
  return {
    'GET /api/teams/vc-du-lac-d-annecy/routes/tour-du-lac-d-annecy': withSurfaces,
    'GET /api/teams/annecy-lakeside-cycling/routes/lake-annecy-loop': withSurfaces,
    'GET /api/teams/vc-du-lac-d-annecy/routes/col-de-la-forclaz-par-talloires': paved,
    'GET /api/teams/annecy-lakeside-cycling/routes/col-de-la-forclaz-via-talloires': paved,
  }
}

/** The stack's engine has no graph: it hands out three of the demo club's own routes. */
function generator(): Answers {
  const replace = (): RouteGeneratorResponse => ({
    partialCoverage: false,
    candidates: [
      candidate('forclaz', 1070, 0.82),
      candidate('lac', 295, 0.64),
      candidate('semnoz', 1359, 0.47),
    ],
  })
  return {
    'POST /api/teams/vc-du-lac-d-annecy/route-generator': { replace },
    'POST /api/teams/annecy-lakeside-cycling/route-generator': { replace },
  }
}

/**
 * The night's loops (API-207), which the stack's engine never prepared: the same demo routes, one
 * per direction, from their own start. Asked for by the scenario that shows them, once the
 * pictures without them are taken.
 */
export function nightLoops(): RouteGeneratorCatalogResponse {
  const [lng, lat] = demoTrack('lac')[0]
  return {
    type: 'ROAD',
    distanceKm: 50,
    start: { lat, lng },
    preparedAt: '2027-06-07T02:10:00Z' as RouteGeneratorCatalogResponse['preparedAt'],
    routes: [
      { bearing: 'SE', route: candidate('forclaz', 1070, 0.82) },
      { bearing: 'S', route: candidate('lac', 295, 0.64) },
      { bearing: 'SW', route: candidate('semnoz', 1359, 0.47) },
    ],
  }
}

const production = (url: string) => url.replace(/^https?:\/\/[^/]+/, 'https://pedalons.fr')

export { demoTrack }

/** What the seed wrote: read when asked, so only once the clubs exist. */
const demoClubs = () =>
  (
    JSON.parse(readFileSync(new URL('../../../.e2e/demo.json', import.meta.url), 'utf8')) as {
      clubs: Record<
        string,
        { team: string; ride: string; groups: string[]; posts: string[]; openTeam: string }
      >
    }
  ).clubs

/** What Claude asks for when all three accesses are wanted, as production reads its document. */
export const ASSISTANT = {
  clientId: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
  redirectUri: 'https://claude.ai/api/mcp/auth_callback',
  scope: 'openid profile read participate content',
}

function assistantRequest(): OAuthAuthorizationRequestDto {
  const scopes = ['OPENID', 'PROFILE', 'READ', 'PARTICIPATE', 'CONTENT'] as const
  return {
    clientId: ASSISTANT.clientId,
    applicationName: 'Claude',
    redirectUri: ASSISTANT.redirectUri,
    redirectKind: 'HTTPS',
    scopes: [...scopes],
    newScopes: [...scopes],
    denyRedirectUri: `${ASSISTANT.redirectUri}?error=access_denied`,
    decision: 'ASK',
    clientKind: 'METADATA_DOCUMENT',
    remembersConsent: false,
    clientHost: 'claude.ai',
    redirectHost: 'claude.ai',
  }
}

/** The answers of the help page `page`, captured in `language`. */
export const answersFor = (page: string, language: string): Answers => ({
  ...everywhere,
  ...(page === 'ride-weather'
    ? weather()
    : page === 'calendar'
      ? calendar(language)
      : page === 'sign-in'
        ? teamSite(language)
        : page === 'write-post'
          ? datedPosts()
          : page === 'edit-ride' || page === 'manage-roles'
            ? pushReach()
            : byPage[page]),
})

/**
 * The stack never runs the precise elevation (`.env.e2e`: put off by a day, so that no run depends on
 * the IGN): a route's page would say « Profil d'altitude provisoire » for ever, where production
 * says it for a few minutes only.
 */
const CARRIES_ELEVATION =
  /^GET \/api\/(gpx-previews\/[^/]+|teams\/[^/]+\/(routes|rides|trips)\/[^/]+)$/

const refined = (real: unknown): unknown =>
  JSON.parse(JSON.stringify(real), (key, value) =>
    key === 'elevationState' && value === 'PENDING' ? 'HD' : value
  )

/** What `answers` says of one « METHOD path », or undefined: the stack's own answer goes through. */
export function answerTo(answers: Answers, request: string): Change | undefined {
  const own = answers[request]
  if ((own && 'replace' in own) || !CARRIES_ELEVATION.test(request)) return own
  return change<unknown>((real) => refined(own ? own.change(real as never) : real))
}

/**
 * The team site a sign-in comes from: the stack's alias is « Épinglé E2E » on `pin-e2e.localhost`,
 * production's a club's own name on its own address — the demo club of `language`, on a reserved
 * domain like the members' addresses.
 */
function teamSite(language: string): Answers {
  const [siteName, siteHost] =
    language === 'fr'
      ? ["VC du Lac d'Annecy", 'vc-lac-annecy.example.com']
      : ['Annecy Lakeside Cycling', 'annecy-lakeside.example.com']
  return {
    'GET /api/auth/central/authorize': change<CentralSignInRequestDto>((real) => ({
      ...real,
      siteName,
      siteHost,
    })),
  }
}

/**
 * The calendar's: its feed at production's address, and the events of the club of `language`
 * alone — the administrator is in both clubs, and the scope « Toutes mes équipes » only shows to
 * someone in several teams.
 */
function calendar(language: string): Answers {
  const team = demoClubs()[language].team
  return {
    ...byPage.calendar,
    'GET /api/calendar/events': change<CalendarEventsResponse>((real) => ({
      ...real,
      events: real.events.filter(({ teamSlug }) => teamSlug === team),
    })),
  }
}

/**
 * The published posts carry the day the seed wrote them, which a picture of a post would show: the
 * month's programme is dated as the club's June is, the jerseys' notice just after.
 */
function datedPosts(): Answers {
  const answers: Answers = {}
  for (const { team, posts } of Object.values(demoClubs())) {
    posts.forEach((slug, i) => {
      answers[`GET /api/teams/${team}/posts/${slug}`] = change<PostDto>((post) => ({
        ...post,
        dateTime: ['2027-05-28T06:30:00Z', '2027-05-31T16:00:00Z'][i] ?? post.dateTime,
      }))
    })
  }
  return answers
}

/**
 * The stack sends no push, so it gives no number (NOTIF-34): a demo club of fourteen, ten of them
 * reached, for a cancellation and for the members page.
 */
function pushReach(): Answers {
  const replace = (): PushReachDto => ({ available: true, total: 14, reachable: 10 })
  const answers: Answers = {}
  for (const { team, ride } of Object.values(demoClubs())) {
    answers[`GET /api/teams/${team}/rides/${ride}/cancellation-reach`] = { replace }
    answers[`GET /api/teams/${team}/members/push-reach`] = { replace }
  }
  return answers
}

/**
 * What one picture of a page needs and its others must not see, in the app: a scenario asks for it
 * by name (`HelpCapture.scene`), `scripts/help-captures.mjs` adds it to the page's answers. On the
 * site, a scenario puts the same with `page.route`. Null: the page's answers alone.
 */
export function sceneAnswers(scene: string | null, language: string): Answers {
  if (scene === null) return {}
  const { team, ride, groups, openTeam } = demoClubs()[language]
  const ridePath = `/api/teams/${team}/rides/${ride}`
  const group = groups[0]
  const inFrench = language === 'fr'
  switch (scene) {
    // No visible team of the seed is closed to free joining: the open club is read as one.
    case 'closed-team':
      return {
        [`GET /api/teams/${openTeam}`]: change<TeamDetailDto>((real) => ({
          ...real,
          joinable: false,
        })),
      }
    // The demo club is private and takes no request.
    case 'join-request':
      return {
        [`GET /api/teams/${team}/join-requests`]: {
          replace: (): JoinRequestListResponse => ({
            requests: [
              {
                id: '0h4a8xzk8jv80',
                user: { id: '0h4a8xzk8jv81', displayName: 'Manon Leroy' },
                message: inFrench
                  ? 'Je viens d’arriver à Annecy et je cherche un groupe pour le samedi.'
                  : 'I have just moved to Annecy and I am looking for a Saturday group.',
                createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
              },
            ],
            total: 1,
            page: 0,
            size: 50,
          }),
        },
      }
    // The demo ride is a year ahead: its first group is read as gone, with no text yet.
    case 'ride-gone':
      return {
        [`GET ${ridePath}`]: change<RideDto>((real) => ({
          ...real,
          groups: real.groups.map((g) =>
            g.id === group
              ? { ...g, startAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString() }
              : g
          ),
        })),
        [`GET ${ridePath}/stories`]: {
          replace: (): RideStoriesResponse => ({ groups: [{ groupId: group, canEdit: true }] }),
        },
      }
    // The first group leaves in an hour, its list open.
    case 'roll-call': {
      const startAt = Date.now() + 3600 * 1000
      const closesAt = new Date(startAt + 30 * 24 * 3600 * 1000).toISOString()
      const people = (
        inFrench
          ? ['Camille Martin', 'Dominique Roux', 'Sacha Petit', 'Alix Morel', 'Charlie Fabre']
          : ['Alex Morgan', 'Jamie Reed', 'Sam Carter', 'Robin Hayes', 'Charlie Lane']
      ).map((displayName, i) => ({
        user: { id: `000000000000${i}`, displayName },
        present: i < 3,
      }))
      return {
        [`GET ${ridePath}`]: change<RideDto>((real) => ({
          ...real,
          groups: real.groups.map((g) =>
            g.id === group
              ? {
                  ...g,
                  startAt: new Date(startAt).toISOString(),
                  countParticipants: people.length,
                  leader: people[0].user,
                  rollCall: {
                    opensAt: new Date(startAt - 3 * 3600 * 1000).toISOString(),
                    closesAt,
                  },
                }
              : g
          ),
        })),
        [`GET ${ridePath}/groups/${group}/roll-call`]: {
          replace: (): RollCallDto => ({ people, presentCount: 3, closesAt }),
        },
      }
    }
    default:
      throw new Error(`no scene « ${scene} »`)
  }
}

/** The Saturday ride's forecast. */
function weather(): Answers {
  const answers: Answers = {}
  for (const { team, ride, groups } of Object.values(demoClubs())) {
    const path = `/api/teams/${team}/rides/${ride}`
    answers[`GET ${path}`] = change<RideDto>(withWeatherLine)
    answers[`GET ${path}/weather`] = { replace: () => rideWeather(groups) }
  }
  return answers
}

/**
 * A proposal that is the demo route `key` itself: its distance and climb as the stack stored them
 * (`routeStats`, left by a scenario that read the route), else its geometry's and `ascent`.
 */
function candidate(key: string, ascent: number, teamShare: number): GeneratedRouteDto {
  const line = demoTrack(key)
  const { distanceM, ascentM } = routeStats(key, {
    distanceM: Math.round(lengthM(line)),
    ascentM: ascent,
  })
  const lons = line.map(([lng]) => lng)
  const lats = line.map(([, lat]) => lat)
  return {
    polyline: encode2(line),
    fingerprint: encode2(line).slice(0, 16),
    distanceM,
    ascentM,
    descentM: ascentM,
    teamShare,
    unpavedShare: 0,
    sharedM: 0,
    crossings: 0,
    bounds: {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    },
  }
}
