import type { BrowserContext, Page } from '@playwright/test'
import type {
  PlaceDetailDto,
  PlaceRequest,
  RideDto,
  RouteDto,
  RouteRetouchOfferDto,
  RouteRetouchRequest,
  RouteRetouchResponse,
  RetouchedRouteDto,
} from '../src/api/dto'
import { encode2 } from '../src/lib/polyline'
import { apiPost, type AuthResponse } from './support/api'
import { signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide } from './support/rides'
import {
  MOVE_END_OFFER,
  RESIZE_OFFER,
  editRidePath,
  menuTeam,
  pickerRoutes,
  startPlaceOf,
  stubDepartureWeather,
} from './support/rideRouteMenu'
import { getRoute, stubBasemap, windingTrack } from './support/routes'
import { hydrated } from './support/ui'

/**
 * The ride sheet's finish (ledger WEB-251, plan docs/plans/2026-12-01-feuille-de-sortie.md §4.5 and
 * §4.7): the finish place is a choice of the ride (shortcuts on the team's latest finishes, « Retour
 * au départ ») that touches no route; each route says where it ends against it; « Recaler
 * l'arrivée » is a proposal per route (before → after, accepted as a new route or kept as it is);
 * « Recaler les N parcours » asks them one by one. The e2e stack's engine has no graph: the retouch
 * (offers and proposals) is stubbed here, the lists, the creations and the saves are the backend's.
 */

test.setTimeout(120_000)

const FLAG = 'pedalons-ride-sheet'

type Auth = Parameters<typeof signIn>[1]

/** The winding track the e2e routes follow, and its last point: lon, lat. */
const TRACK = windingTrack(120)
const [END_LAT, END_LON] = TRACK[TRACK.length - 1]

/** A place a ride can finish at; `dLat` degrees north of the track's end (about 111 m per 0.001). */
const finishPlaceAt = (admin: AuthResponse, teamSlug: string, label: string, dLat = 0) =>
  apiPost<PlaceDetailDto>(admin, `/api/teams/${teamSlug}/places`, {
    name: unique(label),
    address: '2 rue du Café, Chartres',
    startPlace: false,
    endPlace: true,
    geometry: { type: 'Point', coordinates: [END_LON, END_LAT + dLat] },
  } satisfies PlaceRequest)

/**
 * A team with a start place, two places the team has finished at (« Café de la Gare » on the
 * routes' end, « Café du Port » 2.2 km north of it), a past ride at each, and the three routes.
 */
async function arrivalTeam(label: string) {
  const { admin, team, organizer } = await menuTeam(label)
  const start = await startPlaceOf(admin, team.slug)
  const near = await finishPlaceAt(admin, team.slug, 'Café de la Gare')
  const far = await finishPlaceAt(admin, team.slug, 'Café du Port', 0.02)
  const routes = await pickerRoutes(organizer, team.slug)
  const past = (place: PlaceDetailDto, days: number) =>
    newRide(organizer, team.slug, unique('Sortie passée'), {
      dateTime: wallTimeOf(Date.now() - days * 24 * 3600 * 1000),
      startPlaceId: start.id,
      endPlaceId: place.id,
    })
  await past(near, 20)
  await past(far, 10)
  return { admin, team, organizer, start, near, far, routes }
}

async function openSheet(
  page: Page,
  context: BrowserContext,
  organizer: Auth,
  teamSlug: string,
  ride: Pick<RideDto, 'slug'>
) {
  await context.addInitScript((key) => localStorage.setItem(key, '1'), FLAG)
  await signIn(context, organizer)
  await stubBasemap(page)
  await page.goto(editRidePath(teamSlug, ride.slug))
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
}

async function save(page: Page, teamSlug: string, rideSlug: string) {
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides/${rideSlug}`
  )
  // « Publier les modifications » on a published ride, « Publier » on a draft (WEB-253)
  await page.getByTestId('sheet-publish').click()
  expect((await saved).ok()).toBe(true)
}

/** « Finit à 2,2 km de l'arrivée, X » or, next to a known place, « Finit vers Y, à 2,2 km de l'arrivée ». */
const AWAY = (place: PlaceDetailDto) =>
  new RegExp(`^Finit (à .+ de l'arrivée, ${place.name}|vers .+, à .+ de l'arrivée)$`)

/** The same against a loop: « Revient à 5,9 km du départ, X » or « Finit vers Y, à 5,9 km du départ ». */
const LOOP_AWAY = (start: PlaceDetailDto) =>
  new RegExp(`^(Revient à .+ du départ, ${start.name}|Finit vers .+, à .+ du départ)$`)

/** A Mantine chip: its radio is hidden, the label beside it takes the click. */
const chip = (page: Page, testId: string) =>
  page.getByTestId(testId).locator('xpath=following-sibling::label')

const waitRouteCreated = (page: Page, teamSlug: string) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/routes`
  )

/** One proposal that ends on `[lon, lat]`: the winding track, then a straight run to the finish. */
function proposalTo(end: [number, number]): RetouchedRouteDto {
  const line = [...TRACK.map(([lat, lon]) => [lon, lat]), end]
  const lons = line.map((c) => c[0])
  const lats = line.map((c) => c[1])
  return {
    polyline: encode2(line),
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

interface MoveEndStub {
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
async function stubMoveEnd(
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

const FAR_END = (far: PlaceDetailDto): [number, number] => {
  const [lon, lat] = far.geometry?.coordinates ?? []
  return [lon!, lat!]
}

test.describe('the finish of the ride sheet', () => {
  test('the finish is a choice of the ride: shortcuts and « Retour au départ » change no route and send no retouch; each route says where it ends', async ({
    context,
    page,
  }) => {
    const { team, organizer, start, near, far, routes } = await arrivalTeam('choix')
    const [a, b] = [unique('Alpha'), unique('Bravo')]
    // No finish place: a loop, and the winding track ends ~5.9 km from where it starts
    const ride = await newRide(organizer, team.slug, unique('Sortie à finir'), {
      startPlaceId: start.id,
      groups: [
        { name: a, routeSlug: routes.gravel.slug },
        { name: b, routeSlug: routes.road.slug },
      ],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const retouch = await stubMoveEnd(page, { end: FAR_END(far) })
    const routeWrites: string[] = []
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname
      if (r.method() !== 'GET' && path.startsWith(`/api/teams/${team.slug}/routes`)) {
        routeWrites.push(`${r.method()} ${path}`)
      }
    })
    await openSheet(page, context, organizer, team.slug, ride)

    // The shortcuts: « Retour au départ » is the one chosen, then the team's latest finishes
    const shortcuts = page.getByTestId('sheet-finish-shortcuts')
    await expect(shortcuts).toContainText('Retour au départ')
    await expect(page.getByTestId('sheet-finish-back')).toBeChecked()
    await expect(chip(page, `sheet-finish-recent-${near.id}`)).toBeVisible()
    await expect(chip(page, `sheet-finish-recent-${far.id}`)).toBeVisible()
    // The start place is never offered as a finish
    await expect(page.getByTestId(`sheet-finish-recent-${start.id}`)).toHaveCount(0)

    // Loop: each route says it comes back away from the start
    for (const index of [0, 1]) {
      await expect(page.getByTestId(`sheet-route-${index}-finish`)).toContainText(LOOP_AWAY(start))
    }

    // The finish of the routes' end: both arrive there, no realignment on offer
    await hydrated(page.getByTestId(`sheet-finish-recent-${near.id}`))
    await chip(page, `sheet-finish-recent-${near.id}`).click()
    await expect(page.getByTestId(`sheet-finish-recent-${near.id}`)).toBeChecked()
    for (const index of [0, 1]) {
      await expect(page.getByTestId(`sheet-route-${index}-finish`)).toHaveText(
        `Finit à l'arrivée, ${near.name}`
      )
      await expect(page.getByTestId(`sheet-route-${index}-realign`)).toHaveCount(0)
    }

    // A finish 2.2 km further: the routes end away, nothing is blocked, the realignment is offered
    await chip(page, `sheet-finish-recent-${far.id}`).click()
    for (const index of [0, 1]) {
      await expect(page.getByTestId(`sheet-route-${index}-finish`)).toContainText(AWAY(far))
      await expect(page.getByTestId(`sheet-route-${index}-realign`)).toBeVisible()
    }

    // « Retour au départ » empties the finish again
    await chip(page, 'sheet-finish-back').click()
    await expect(page.getByTestId('sheet-finish-back')).toBeChecked()
    await expect(page.getByTestId('sheet-route-0-finish')).toContainText(LOOP_AWAY(start))

    // Nothing was asked of the engine and no route written, whatever the finish
    expect(retouch.posts).toHaveLength(0)
    expect(routeWrites).toHaveLength(0)

    // The ride saves the finish chosen and keeps its routes
    await chip(page, `sheet-finish-recent-${far.id}`).click()
    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.endPlace?.id).toBe(far.id)
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([routes.gravel.slug, routes.road.slug])
    expect(retouch.posts).toHaveLength(0)
  })

  test('« Recaler l’arrivée »: the cost first, one request, the proposal before → after, accepted as a new route given to the block; the original stays', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'the retouch map is a full-screen dialog over the sheet')
    const { team, organizer, start, far, routes } = await arrivalTeam('recaler')
    const [a, b] = [unique('Alpha'), unique('Bravo')]
    const ride = await newRide(organizer, team.slug, unique('Sortie recalée'), {
      startPlaceId: start.id,
      endPlaceId: far.id,
      groups: [
        { name: a, routeSlug: routes.gravel.slug },
        { name: b, routeSlug: routes.gravel.slug },
      ],
    })
    const before = await getRoute(organizer, team.slug, routes.gravel.slug)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const retouch = await stubMoveEnd(page, { end: FAR_END(far) })
    const routeUpdates: string[] = []
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname
      if (r.method() === 'PUT' && path.startsWith(`/api/teams/${team.slug}/routes/`)) {
        routeUpdates.push(path)
      }
    })
    await openSheet(page, context, organizer, team.slug, ride)

    // One block for the two groups: it ends away, the realignment is offered with its cost
    const block = page.getByTestId('sheet-block-0')
    await expect(block).toContainText(a)
    await expect(block).toContainText(b)
    await expect(page.getByTestId('sheet-route-0-finish')).toContainText(AWAY(far))
    const realign = page.getByTestId('sheet-route-0-realign')
    await expect(realign).toHaveText("Recaler l'arrivée")
    await expect(page.getByTestId('sheet-route-0-realign-cost')).toContainText(
      /Une demande au moteur, qui ne change rien\. .+ compte 1 des \d+ enregistrements du mois\. Il en reste \d+\./
    )
    // Reading the offer sent no proposal request
    expect(retouch.gets).toContain(routes.gravel.slug)
    expect(retouch.posts).toHaveLength(0)
    // One route on the ride: no « Recaler les N parcours »
    await expect(page.getByTestId('sheet-finish-all')).toHaveCount(0)

    await hydrated(realign)
    await realign.click()
    const proposal = page.getByTestId('sheet-route-0-finish-proposal')
    await expect(proposal).toBeVisible()
    await expect(proposal).toContainText(/Proposition : .+ → .+/)
    await expect(proposal).toContainText(/de dénivelé/)
    expect(retouch.posts).toHaveLength(1)
    expect(retouch.posts[0].slug).toBe(routes.gravel.slug)
    expect(retouch.posts[0].body.end).toEqual({ placeId: far.id })

    // « Voir et accepter » reads the answer again from the cache: still one request
    await page.getByTestId('sheet-route-0-finish-accept').click()
    const dialog = page.getByRole('dialog', { name: `Retoucher « ${routes.gravel.name} »` })
    await expect(dialog).toBeVisible()
    await expect(page.getByTestId('retouched-route-card')).toHaveCount(1)
    expect(retouch.posts).toHaveLength(1)
    // No « Remplacer le tracé »: the original never changes in the sheet
    await expect(dialog.getByRole('button', { name: 'Remplacer le tracé' })).toHaveCount(0)

    const created = waitRouteCreated(page, team.slug)
    await dialog.getByRole('button', { name: 'Utiliser cette proposition' }).click()
    const response = await created
    const route = (await response.json()) as RouteDto
    const body = response.request().postDataBuffer()?.toString('latin1') ?? ''
    expect(body).toContain('"points"')
    expect(body).not.toContain('name="gpxFile"')
    expect(route.slug).not.toBe(routes.gravel.slug)
    expect(route.name.startsWith(ride.name)).toBe(true)
    await expect(dialog).toBeHidden()

    // The block holds the new route, which now arrives; nothing more is asked
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)
    await expect(page.getByTestId('sheet-route-0-finish')).toHaveText(
      `Finit à l'arrivée, ${far.name}`
    )
    await expect(page.getByTestId('sheet-route-0-realign')).toHaveCount(0)
    expect(retouch.posts).toHaveLength(1)

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([route.slug, route.slug])
    // The original is intact
    const after = await getRoute(organizer, team.slug, routes.gravel.slug)
    expect(after.name).toBe(before.name)
    expect(after.distance).toBe(before.distance)
    expect(routeUpdates).toHaveLength(0)
  })

  test('a refusal says why and what follows; « Garder tel quel » leaves the verdict alone; a route with no realignment on offer shows no button', async ({
    context,
    page,
  }) => {
    const { team, organizer, start, far, routes } = await arrivalTeam('refus')
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const ride = await newRide(organizer, team.slug, unique('Sortie refusée'), {
      startPlaceId: start.id,
      endPlaceId: far.id,
      groups: [
        { name: a, routeSlug: routes.gravel.slug },
        { name: b, routeSlug: routes.mixed.slug },
        { name: c, routeSlug: routes.road.slug },
      ],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const retouch = await stubMoveEnd(page, {
      end: FAR_END(far),
      offers: {
        // Only a resize: moving the finish is not offered
        [routes.mixed.slug]: RESIZE_OFFER,
        // The engine cannot touch this route
        [routes.road.slug]: {
          available: false,
          operations: [],
          unavailableReason: 'UNSUPPORTED',
        },
      },
      refuse: { [routes.gravel.slug]: { status: 400, code: 'ROUTE_RETOUCH_END_UNREACHABLE' } },
    })
    await openSheet(page, context, organizer, team.slug, ride)

    // The three routes end away; only the first one can be realigned
    for (const index of [0, 1, 2]) {
      await expect(page.getByTestId(`sheet-route-${index}-finish`)).toContainText(AWAY(far))
    }
    await expect(page.getByTestId('sheet-route-0-realign')).toBeVisible()
    await expect(page.getByTestId('sheet-route-1-realign')).toHaveCount(0)
    await expect(page.getByTestId('sheet-route-2-realign')).toHaveCount(0)
    // A route that cannot be realigned is not a problem: the hint says nothing blocks
    await expect(page.getByTestId('sheet-block-1')).toContainText(
      "Le groupe fait le dernier bout par la route : rien n'empêche d'enregistrer ni de publier."
    )
    // Only one route on offer: no « Recaler les N parcours »
    await expect(page.getByTestId('sheet-finish-all')).toHaveCount(0)

    await hydrated(page.getByTestId('sheet-route-0-realign'))
    await page.getByTestId('sheet-route-0-realign').click()
    const refusal = page.getByTestId('sheet-route-0-finish-refusal')
    await expect(refusal).toBeVisible()
    await expect(refusal).toContainText('Le parcours ne rejoint pas cette arrivée sans demi-tour')
    // Its ways out: keep it, finish by hand, change the route
    await expect(page.getByTestId('sheet-route-0-finish-keep')).toBeVisible()
    await expect(page.getByTestId('sheet-route-0-finish-byhand')).toBeVisible()
    await expect(page.getByTestId('sheet-route-0-finish-change')).toBeVisible()
    expect(retouch.posts).toHaveLength(1)

    await page.getByTestId('sheet-route-0-finish-keep').click()
    await expect(refusal).toHaveCount(0)
    await expect(page.getByTestId('sheet-route-0-finish')).toContainText(AWAY(far))
    await expect(page.getByTestId('sheet-route-0-realign')).toHaveCount(0)
    expect(retouch.posts).toHaveLength(1)

    // Nothing blocks the save: the routes are kept as they are
    // A change of the title is the one thing to publish: the routes are kept as they are
    await page
      .getByRole('main')
      .getByRole('textbox', { name: 'Titre de la sortie' })
      .fill(`${ride.name} bis`)
    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([
      routes.gravel.slug,
      routes.mixed.slug,
      routes.road.slug,
    ])
  })

  test('« Recaler les N parcours » asks one request per route, one at a time, the cost first; each route has its own outcome', async ({
    context,
    page,
  }) => {
    const { team, organizer, start, far, routes } = await arrivalTeam('tous')
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const ride = await newRide(organizer, team.slug, unique('Sortie en série'), {
      startPlaceId: start.id,
      endPlaceId: far.id,
      groups: [
        { name: a, routeSlug: routes.gravel.slug },
        { name: b, routeSlug: routes.mixed.slug },
        { name: c, routeSlug: routes.road.slug },
      ],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const retouch = await stubMoveEnd(page, {
      end: FAR_END(far),
      refuse: { [routes.mixed.slug]: { status: 400, code: 'ROUTE_RETOUCH_END_UNREACHABLE' } },
      delayMs: 300,
    })
    await openSheet(page, context, organizer, team.slug, ride)

    // The cost is told before anything is asked
    const all = page.getByTestId('sheet-finish-all')
    await expect(all).toContainText(/3 demandes au moteur, une par parcours/)
    await expect(all).toContainText(/30 permises par quart d'heure/)
    await expect(page.getByTestId('sheet-finish-all-ask')).toHaveText('Recaler les 3 parcours')
    expect(retouch.posts).toHaveLength(0)

    await hydrated(page.getByTestId('sheet-finish-all-ask'))
    await page.getByTestId('sheet-finish-all-ask').click()

    await expect(page.getByTestId('sheet-route-0-finish-proposal')).toBeVisible()
    await expect(page.getByTestId('sheet-route-1-finish-refusal')).toContainText(
      'Le parcours ne rejoint pas cette arrivée sans demi-tour'
    )
    await expect(page.getByTestId('sheet-route-2-finish-proposal')).toBeVisible()
    await expect(page.getByTestId('sheet-finish-progress')).toHaveText('Réponses : 3 sur 3')

    // One request per route, never two at once
    expect(retouch.posts.map((p) => p.slug).sort()).toEqual(
      [routes.gravel.slug, routes.mixed.slug, routes.road.slug].sort()
    )
    expect(retouch.maxInFlight()).toBe(1)
    for (const { body } of retouch.posts) expect(body.end).toEqual({ placeId: far.id })
    // Everything answered: the batch button is gone
    await expect(all).toHaveCount(0)
  })
})
