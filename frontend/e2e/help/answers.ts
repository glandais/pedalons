import { readFileSync } from 'node:fs'
import type {
  ConfigDto,
  GeneratedRouteDto,
  GpsServiceConnectionDto,
  GpsServiceType,
  NotificationListResponse,
  NotificationPreferencesDto,
  RouteGeneratorResponse,
  UserDto,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline.ts'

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
  'generate-route': generator(),
  // The app's planner is opened on a proposal, not drawn by hand: its map is out of Patrol's reach.
  'add-route': generator(),
}

/** The stack's engine has no graph: it hands out three of the demo club's own routes. */
function generator(): Answers {
  const replace = (): RouteGeneratorResponse => ({
    partialCoverage: false,
    candidates: [
      candidate('forclaz', 55_400, 1070, 0.82),
      candidate('lac', 41_200, 295, 0.64),
      candidate('semnoz', 51_300, 1359, 0.47),
    ],
  })
  return {
    'POST /api/teams/vc-du-lac-d-annecy/route-generator': { replace },
    'POST /api/teams/annecy-lakeside-cycling/route-generator': { replace },
  }
}

export const answersFor = (page: string): Answers => ({ ...everywhere, ...byPage[page] })

/** The tracks of the demo routes, as routed for the seed: `[lng, lat]` points by route key. */
export function demoTrack(key: string): number[][] {
  const file = new URL('../../../.e2e/demo-tracks.json', import.meta.url)
  const tracks = JSON.parse(readFileSync(file, 'utf8')) as Record<
    string,
    { lng: number; lat: number }[]
  >
  return tracks[key].map(({ lng, lat }) => [lng, lat])
}

function candidate(
  key: string,
  distanceM: number,
  ascentM: number,
  teamShare: number
): GeneratedRouteDto {
  const line = demoTrack(key)
  const lons = line.map(([lng]) => lng)
  const lats = line.map(([, lat]) => lat)
  return {
    polyline: encode2(line),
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
