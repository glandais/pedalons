// The API behind the CSP check (docs/LEDGER_*.md SEC-40), run as it is by Node: `node fake-api.ts`.
// It answers what the checked pages read, from data.ts, and nothing else: an unknown call gets a 404
// and is kept for the test, which fails on it (GET /_fake/unknown) — a page degraded by a missing
// answer must not pass for a covered one. No dependency, nothing leaves the machine.

import { createServer, type ServerResponse } from 'node:http'
import type {
  CalendarEventsResponse,
  GpsServiceType,
  MyInvitationListResponse,
  PublicationListResponse,
  RoutesBulkResponse,
  TagWithUsageDto,
  TeamListResponse,
  UnreadCountDto,
  VersionDto,
} from '../../src/api/dto'
import {
  ACCESS_TOKEN,
  RASTER_TILES,
  RIDE,
  SESSION_COOKIE_VALUE,
  TEAM,
  config,
  rasterStyle,
  ride,
  route,
  session,
  team,
  user,
  weather,
} from './data.ts'
import { API_PORT, SITE } from './ports.ts'

let unknown: string[] = []

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

/** The body of a known GET, or undefined. `member`: the call carries the fake session's token. */
function read(path: string, member: boolean): unknown {
  const page = { page: 0, size: 20 }
  switch (path) {
    case '/api/config':
      return config(SITE)
    case '/api/version':
      return { apiVersion: '0.0.0' } satisfies VersionDto
    case '/api/teams':
      return { teams: [team(member)], total: 1, ...page } satisfies TeamListResponse
    case '/api/publications':
      return { publications: [ride], total: 1, ...page } satisfies PublicationListResponse
    case `/api/teams/${TEAM.slug}`:
      return team(member)
    case `/api/teams/${TEAM.slug}/rides/${RIDE.slug}`:
      return ride
    case `/api/teams/${TEAM.slug}/rides/${RIDE.slug}/weather`:
      return weather
    case `/api/teams/${TEAM.slug}/routes/bulk`:
      return { routes: [route] } satisfies RoutesBulkResponse
  }
  const style = /^\/api\/map\/styles\/([a-z-]+)\.json$/.exec(path)?.[1]
  if (style && style in RASTER_TILES) return rasterStyle(style)
  if (!member) return undefined
  switch (path) {
    case '/api/users/me':
      return user
    case '/api/users/me/invitations':
      return { invitations: [] } satisfies MyInvitationListResponse
    case '/api/users/me/participations':
      return { publications: [], total: 0, ...page } satisfies PublicationListResponse
    case '/api/calendar/events':
      return { events: [] } satisfies CalendarEventsResponse
    case '/api/notifications/unread-count':
      return { count: 0 } satisfies UnreadCountDto
    case '/api/gps/available':
      return [] satisfies GpsServiceType[]
    case `/api/teams/${TEAM.slug}/tags`:
      return [] satisfies TagWithUsageDto[]
  }
  return undefined
}

createServer((request, response) => {
  const path = new URL(request.url ?? '/', 'http://fake-api').pathname
  const call = `${request.method} ${path}`

  if (call === 'GET /_fake/health') return send(response, 200, { ok: true })
  if (call === 'GET /_fake/unknown') return send(response, 200, unknown)
  if (call === 'POST /_fake/reset') {
    unknown = []
    return send(response, 200, {})
  }

  if (call === 'POST /api/auth/refresh') {
    const signedIn = request.headers.cookie?.includes(`refresh_token=${SESSION_COOKIE_VALUE}`)
    return signedIn ? send(response, 200, session) : send(response, 401, { code: 'UNAUTHORIZED' })
  }
  // The change stream (docs/LEDGER_*.md WEB-248) never ends: « full, come back in an hour », as the
  // e2e suite answers it (support/fixtures.ts), so that a page can go idle.
  if (call === 'GET /api/me/changes') {
    response.writeHead(503, { 'Retry-After': '3600' })
    return response.end()
  }

  const member = request.headers.authorization === `Bearer ${ACCESS_TOKEN}`
  const body = request.method === 'GET' ? read(path, member) : undefined
  if (body !== undefined) return send(response, 200, body)

  unknown.push(call)
  send(response, 404, { code: 'NOT_FOUND', message: `fake API: ${call}` })
}).listen(API_PORT, '127.0.0.1')
