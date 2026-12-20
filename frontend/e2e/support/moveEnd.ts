import type { Page } from '@playwright/test'
import type {
  RetouchedRouteDto,
  RouteRetouchOfferDto,
  RouteRetouchRequest,
  RouteRetouchResponse,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline'
import { MOVE_END_OFFER } from './rideRouteMenu'
import { windingTrack } from './routes'

/**
 * « Recaler l'arrivée », answered by the page: the e2e stack's engine has no graph. Shared by the ride
 * sheet (ride-sheet-arrival.e2e.ts) and the trip sheet (trip-sheet-routes.e2e.ts).
 */

/** The winding track the e2e routes follow. */
const TRACK = windingTrack(120)

/** One proposal that ends on `[lon, lat]`: the winding track, then a straight run to the finish. */
function proposalTo(end: [number, number]): RetouchedRouteDto {
  const line = [...TRACK.map(([lat, lon]) => [lon, lat]), end]
  const lons = line.map((c) => c[0])
  const lats = line.map((c) => c[1])
  return {
    polyline: encode2(line),
    fingerprint: encode2(line).slice(0, 16),
    distanceM: 8_100,
    ascentM: 40,
    descentM: 40,
    kind: 'MOVE_END',
    variant: 'BEST',
    keptShare: 0.9,
    unmatchedM: 0,
    endSnapM: 20,
    changed: {
      fromM: 5_900,
      toM: 5_900,
      newM: 2_200,
      startIndex: 118,
      endIndex: 120,
      teamShare: 0,
      unpavedShare: 0,
      crossings: 0,
    },
    bounds: {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    },
  }
}

export interface MoveEndStub {
  /** The routes whose offer was read, in order. */
  gets: string[]
  /** The proposals asked: the route and the body. */
  posts: { slug: string; body: RouteRetouchRequest }[]
  /** The most requests ever in flight together. */
  maxInFlight: () => number
}

/**
 * The retouch of the routes of the team: `offers` per route slug (a finish-moving offer by default),
 * `refuse` the routes whose proposal is refused (status and code), `end` where the proposals finish.
 */
export async function stubMoveEnd(
  page: Page,
  options: {
    end: [number, number]
    offers?: Record<string, RouteRetouchOfferDto>
    refuse?: Record<string, { status: number; code: string }>
    delayMs?: number
  }
): Promise<MoveEndStub> {
  const gets: string[] = []
  const posts: MoveEndStub['posts'] = []
  let inFlight = 0
  let max = 0
  await page.route('**/api/teams/*/routes/*/retouch', async (route) => {
    const request = route.request()
    const slug = new URL(request.url()).pathname.split('/').at(-2) as string
    if (request.method() === 'GET') {
      gets.push(slug)
      await route.fulfill({ json: options.offers?.[slug] ?? MOVE_END_OFFER() })
      return
    }
    posts.push({ slug, body: request.postDataJSON() as RouteRetouchRequest })
    inFlight += 1
    max = Math.max(max, inFlight)
    try {
      await new Promise((resolve) => setTimeout(resolve, options.delayMs ?? 0))
      const refusal = options.refuse?.[slug]
      if (refusal) {
        await route.fulfill({
          status: refusal.status,
          json: { code: refusal.code, message: refusal.code },
        })
        return
      }
      const response: RouteRetouchResponse = {
        operation: 'MOVE_END',
        originalDistanceM: 5_900,
        originalAscentM: 60,
        originalDescentM: 60,
        candidates: [proposalTo(options.end)],
      }
      await route.fulfill({ json: response })
    } finally {
      inFlight -= 1
    }
  })
  return { gets, posts, maxInFlight: () => max }
}
