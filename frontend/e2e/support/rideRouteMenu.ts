import type { Page } from '@playwright/test'
import type {
  GeneratedRouteDto,
  PlaceDetailDto,
  PlaceRequest,
  PointWeatherDto,
  RideDto,
  RideRequest,
  WindDto,
  RouteDto,
  RouteGeneratorRequest,
  RouteGeneratorResponse,
  RouteRetouchOfferDto,
  RouteRetouchRequest,
  RouteRetouchResponse,
  RetouchedRouteDto,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline'
import { apiPost, type AuthResponse } from './api'
import { addMember, newTeam, newUser, roleSession } from './data'
import { unique } from './fixtures'
import { newRide } from './rides'
import { newRoute, windingTrack, type GpxPoint } from './routes'

/**
 * What the ride form's route menu needs (ledger WEB-232, plan docs/plans/archive/2026-11-29-sortie-choix-du-parcours.md
 * §4 and §10): a team with an organizer, a start place, routes whose starts are known, a ride with
 * two groups to edit, and the stubs of the three engines the menu reaches (the forecast, the route
 * generator, the retouch). The e2e stack's engine has no graph and no forecast: nothing here is
 * real but the backend's own lists.
 */

/** The winding track's start (windingTrack): lon, lat. */
export const START_LON = 1.4875
export const START_LAT = 48.4469

/** `track` moved by `dLat` degrees of latitude (about 111 m per 0.001). */
export function shifted(track: GpxPoint[], dLat: number): GpxPoint[] {
  return track.map(([lat, lon, ele]) => [Number((lat + dLat).toFixed(7)), lon, ele])
}

/** An organizer and a team they organise, owned by the platform admin (the only one who adds members). */
export async function menuTeam(label: string) {
  const admin = await roleSession('admin')
  const team = await newTeam(admin, unique(`Menu parcours ${label}`))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  return { admin, team, organizer }
}

/** A place a ride can start from, on the winding track's start. */
export const startPlaceOf = (admin: AuthResponse, teamSlug: string) =>
  apiPost<PlaceDetailDto>(admin, `/api/teams/${teamSlug}/places`, {
    name: unique('Parvis de départ'),
    address: '1 place des Halles, Chartres',
    startPlace: true,
    endPlace: false,
    geometry: { type: 'Point', coordinates: [START_LON, START_LAT] },
  } satisfies PlaceRequest)

/**
 * A ride with two groups, to edit. `first` and `second` complete the groups (practice, route);
 * `ride` the ride itself (start place, route).
 */
export async function menuRide(
  organizer: AuthResponse,
  teamSlug: string,
  options: {
    ride?: Partial<RideRequest>
    first?: Partial<NonNullable<RideRequest['groups']>[number]>
    second?: Partial<NonNullable<RideRequest['groups']>[number]>
  }
): Promise<{ ride: RideDto; first: string; second: string }> {
  const first = unique('Groupe un')
  const second = unique('Groupe deux')
  const ride = await newRide(organizer, teamSlug, unique('Sortie du menu'), {
    ...options.ride,
    groups: [
      { name: first, ...options.first },
      { name: second, ...options.second },
    ],
  })
  return { ride, first, second }
}

export const editRidePath = (teamSlug: string, rideSlug: string) =>
  `/equipes/${teamSlug}/sorties/${rideSlug}/modifier`

/** The team's routes the picker tests look for. All of them start on, or near, the start place. */
export async function pickerRoutes(organizer: AuthResponse, teamSlug: string) {
  const track = windingTrack(120)
  const make = (label: string, points: GpxPoint[], surfaceType: RouteDto['surfaceType']) =>
    newRoute(organizer, teamSlug, unique(label), points, { surfaceType })
  return {
    gravel: await make('Gravel du coin', track, 'GRAVEL'),
    mixed: await make('Mixte du coin', track, 'MIXED'),
    road: await make('Route du coin', track, 'ROAD'),
    // About 33 km north: out of the 15 km radius
    far: await make('Gravel lointain', shifted(track, 0.3), 'GRAVEL'),
    // About 1.1 km north: inside the radius, beyond the 500 m of the gap notice
    offset: await make('Gravel décalé', shifted(track, 0.01), 'GRAVEL'),
  }
}

/** The forecast answer of GET …/weather/departure, for the instant the form asked. */
export function pointWeather(
  status: PointWeatherDto['departure']['status'],
  at: string,
  wind: { direction: number; compass: WindDto['compass'] } = { direction: 270, compass: 'W' }
): PointWeatherDto {
  const attribution = { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' }
  if (status !== 'OK') return { departure: { status }, attribution }
  return {
    attribution,
    departure: {
      status,
      fetchedAt: new Date().toISOString(),
      conditions: {
        time: at,
        weatherCode: 2,
        condition: 'PARTLY_CLOUDY',
        daylight: true,
        temperature: 14,
        apparentTemperature: 12,
        precipitationProbability: 10,
        precipitation: 0,
        // A westerly wind: the picker presets « Retour vent de dos (vent d'ouest) »
        wind: { speed: 15, gusts: 28, direction: wind.direction, compass: wind.compass },
      },
    },
  }
}

/** One GET of the forecast at a point, as the form sent it. */
export interface WeatherAsk {
  lat: number
  lon: number
  at: string
}

/** Answers GET …/weather/departure with `status` and records each question. */
export async function stubDepartureWeather(
  page: Page,
  status: 'OK' | 'NOT_YET_AVAILABLE' = 'OK',
  wind?: { direction: number; compass: WindDto['compass'] }
) {
  const asks: WeatherAsk[] = []
  await page.route(
    (url) => url.pathname.endsWith('/weather/departure'),
    async (route) => {
      const params = new URL(route.request().url()).searchParams
      const at = params.get('at') ?? new Date().toISOString()
      asks.push({ lat: Number(params.get('lat')), lon: Number(params.get('lon')), at })
      await route.fulfill({ json: pointWeather(status, at, wind) })
    }
  )
  return asks
}

/** Three candidates shaped like the winding track, `shift` degrees of latitude apart. */
function candidates(): GeneratedRouteDto[] {
  return [0, 0.002, 0.004].map((shift, i) => {
    const line = windingTrack(120).map(([lat, lon]) => [lon, lat + shift])
    const lons = line.map((c) => c[0])
    const lats = line.map((c) => c[1])
    return {
      polyline: encode2(line),
      fingerprint: encode2(line).slice(0, 16),
      distanceM: 5950 + i * 400,
      ascentM: 40 + i * 10,
      descentM: 40 + i * 10,
      teamShare: [0.8, 1, 0.3][i],
      unpavedShare: 0.4,
      sharedM: 0,
      crossings: 0,
      bounds: {
        minLon: Math.min(...lons),
        maxLon: Math.max(...lons),
        minLat: Math.min(...lats),
        maxLat: Math.max(...lats),
      },
    }
  })
}

/** Answers the generator with three candidates and records each body (route-generator.e2e.ts's model). */
export async function stubGenerator(page: Page) {
  const bodies: RouteGeneratorRequest[] = []
  const response: RouteGeneratorResponse = { candidates: candidates(), partialCoverage: false }
  await page.route('**/api/teams/*/route-generator', async (route) => {
    bodies.push(route.request().postDataJSON() as RouteGeneratorRequest)
    await route.fulfill({ json: response })
  })
  return bodies
}

/** A retouch offer that allows moving the finish too (« Recaler l'arrivée », WEB-242). */
export const MOVE_END_OFFER = (): RouteRetouchOfferDto => ({
  ...RESIZE_OFFER,
  operations: ['RESIZE', 'MOVE_END'],
})

/** A retouch offer that allows resizing. */
export const RESIZE_OFFER: RouteRetouchOfferDto = {
  available: true,
  operations: ['RESIZE'],
  originalDistanceM: 5_900,
  minDistanceKm: 4.2,
  maxDistanceKm: 7.6,
  minChangeKm: 0.5,
  maxChangeShare: 0.3,
  endSnapM: 500,
  proposalsMax: 3,
  rideType: 'ROAD',
}

function proposals(): RetouchedRouteDto[] {
  return [0, 0.002, 0.004].map((shift, i) => {
    const line = windingTrack(120).map(([lat, lon]) => [lon, lat + shift])
    const lons = line.map((c) => c[0])
    const lats = line.map((c) => c[1])
    return {
      polyline: encode2(line),
      fingerprint: encode2(line).slice(0, 16),
      distanceM: 5_000 + i * 300,
      ascentM: 40 + i * 10,
      descentM: 40 + i * 10,
      kind: 'SHORTEN',
      keptShare: 0.8,
      unmatchedM: 0,
      changed: {
        fromM: 2_000,
        toM: 3_000,
        newM: 900,
        startIndex: 30,
        endIndex: 60,
        teamShare: 0.5,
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
  })
}

/**
 * Answers GET (the offer) and POST (the proposals) of …/routes/{slug}/retouch as route-retouch.e2e.ts
 * does. `gets` lists every offer asked, in order; `posts` every proposal's body.
 */
export async function stubRetouch(page: Page, offer: RouteRetouchOfferDto = RESIZE_OFFER) {
  const gets: string[] = []
  const posts: RouteRetouchRequest[] = []
  await page.route('**/api/teams/*/routes/*/retouch', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      gets.push(new URL(request.url()).pathname)
      await route.fulfill({ json: offer })
      return
    }
    posts.push(request.postDataJSON() as RouteRetouchRequest)
    const response: RouteRetouchResponse = {
      operation: 'RESIZE',
      originalDistanceM: offer.originalDistanceM ?? 5_900,
      originalAscentM: 60,
      originalDescentM: 60,
      targetDistanceM: 5_000,
      candidates: proposals(),
    }
    await route.fulfill({ json: response })
  })
  return { gets, posts }
}
