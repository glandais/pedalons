import type {
  RetouchedRouteDto,
  RouteRetouchOfferDto,
  RouteRetouchRequest,
  RouteRetouchResponse,
} from '../src/api/dto'
import { encode2 } from '../src/lib/polyline'
import { apiPost } from './support/api'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  coordinatesOf,
  drawnWidthShare,
  getRoute,
  newRoute,
  routePath,
  stubBasemap,
  stubElevation,
  stubRouter,
  traceMapPixels,
  windingTrack,
} from './support/routes'
import { hydrated, openActionsMenu } from './support/ui'
import type { Page } from '@playwright/test'

/**
 * Retouching a saved route from its page (ledger API-212, plan
 * docs/plans/archive/2026-11-24-retouche-parcours-lot7c.md): « Retoucher » menu, the dialog, the proposals
 * over the original, « Ouvrir dans l'éditeur » and « Remplacer le tracé ».
 *
 * Green with the full suite on the e2e stack on 2026-11-25 (ledger WEB-201); the tests of the
 * distance's bounds, the finish tapped on the map, « Remplacer le tracé » saved and the phone's
 * layout added and green on 2026-12-18. The e2e stack's engine has no graph, so the real offer
 * answers ENGINE_UNAVAILABLE: one test makes that real call, the others stub GET and POST
 * .../routes/{slug}/retouch as route-generator.e2e.ts stubs the generator — the proposals are the
 * route's own shape, shifted north, so no test here sees a real splice by the engine.
 */

test.setTimeout(120_000)

const ROUTE_NEW_PATH = (slug: string) => `/equipes/${slug}/parcours/nouveau`

function setup() {
  return (async () => {
    const owner = await newUser('retouch-owner')
    const team = await newTeam(owner, unique('Équipe retouche'), {
      geometry: { type: 'Point', coordinates: [1.4875, 48.4469] },
    })
    const route = await newRoute(owner, team.slug, unique('Boucle'), windingTrack(120))
    const member = await newUser('retouch-member')
    await addMember(team.slug, member)
    const place = await apiPost<{ id: string; name: string }>(
      owner,
      `/api/teams/${team.slug}/places`,
      {
        name: 'Café du port',
        startPlace: false,
        endPlace: true,
        geometry: { type: 'Point', coordinates: [1.49, 48.45] },
      }
    )
    return { owner, team, route, member, place }
  })()
}
let fixture: ReturnType<typeof setup> | undefined
const seeded = () => (fixture ??= setup())

const OFFER: RouteRetouchOfferDto = {
  available: true,
  operations: ['RESIZE', 'MOVE_END'],
  originalDistanceM: 5_900,
  minDistanceKm: 4.2,
  maxDistanceKm: 7.6,
  // Below 0.9 km, so that the tests' 5 km target (5.9 km today) is a change and not the dead zone.
  minChangeKm: 0.5,
  maxChangeShare: 0.3,
  endSnapM: 500,
  proposalsMax: 3,
  rideType: 'ROAD',
}

const VARIANTS = ['BEST', 'KEEP_ALL', 'NEAREST'] as const

/**
 * Three proposals shaped like the winding track, `shift` degrees of latitude apart; a moved finish
 * names its variants.
 */
function proposals(operation: 'RESIZE' | 'MOVE_END' = 'RESIZE'): RetouchedRouteDto[] {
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
      kind: operation === 'MOVE_END' ? 'MOVE_END' : 'SHORTEN',
      ...(operation === 'MOVE_END' ? { variant: VARIANTS[i] } : {}),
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

async function stubOffer(page: Page, offer: RouteRetouchOfferDto) {
  await page.route('**/api/teams/*/routes/*/retouch', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    await route.fulfill({ json: offer })
  })
}

/**
 * Answers the POST with `proposals()`, or with the given refusal, and records each body. A body with
 * an `end` is answered as a moved finish (MOVE_END, its three variants).
 */
async function stubRetouch(page: Page, refusal?: { status: number; code: string }) {
  const bodies: RouteRetouchRequest[] = []
  await page.route('**/api/teams/*/routes/*/retouch', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    bodies.push(route.request().postDataJSON() as RouteRetouchRequest)
    if (refusal) {
      await route.fulfill({
        status: refusal.status,
        json: { code: refusal.code, message: refusal.code },
      })
      return
    }
    const body = route.request().postDataJSON() as RouteRetouchRequest
    const operation = body.end ? 'MOVE_END' : 'RESIZE'
    const response: RouteRetouchResponse = {
      operation,
      originalDistanceM: 5_900,
      originalAscentM: 60,
      originalDescentM: 60,
      ...(operation === 'RESIZE' ? { targetDistanceM: 5_000 } : {}),
      candidates: proposals(operation),
    }
    await route.fulfill({ json: response })
  })
  return bodies
}

// An editor's « Retoucher » is a section of the « Modifier ▾ » menu (its operations as items)
const retouchItem = (page: Page) => page.getByRole('menuitem', { name: 'Ajuster la distance' })
const cards = (page: Page) => page.getByTestId('retouched-route-card')

test('the real offer says the engine cannot retouch: the page has no « Retoucher »', async ({
  context,
  page,
}) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await page.goto(routePath(team.slug, route.slug))
  await expect(page.getByRole('heading', { level: 1, name: route.name })).toBeVisible()
  // « Dupliquer » is in the menu behind « Modifier » (docs/LEDGER_*.md WEB-206)
  await expect(
    (await openActionsMenu(page)).getByRole('menuitem', { name: 'Dupliquer' })
  ).toBeVisible()
  await expect(retouchItem(page)).toHaveCount(0)
})

test('adjust the distance: three cards before → after, the next seed on « Autres propositions », the changed stretch painted', async ({
  context,
  page,
}) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  const bodies = await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Actuellement 5,9/)).toBeVisible()
  await dialog.getByLabel('Distance visée').fill('5')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(cards(page)).toHaveCount(3)
  expect(bodies).toHaveLength(1)
  expect(bodies[0]).toMatchObject({ targetDistanceKm: 5, seed: 0 })
  expect(bodies[0].end).toBeUndefined()
  await expect(cards(page).first()).toContainText('5,9')
  await expect(cards(page).first()).toContainText('→')

  const canvas = dialog.getByTestId('route-retouch-map').locator('canvas.maplibregl-canvas').first()
  await expect(canvas).toBeVisible()
  await expect.poll(() => traceMapPixels(page, canvas)).toBeGreaterThan(0)

  // « Légende » names the three strokes (WEB-284); Escape closes it, not the dialog
  await dialog.getByRole('button', { name: 'Légende', exact: true }).click()
  const legend = page.getByTestId('trace-legend')
  await expect(legend).toContainText('Gardé')
  await expect(legend).toContainText('Nouveau tronçon')
  await expect(legend).toContainText('Tracé actuel et autres propositions')
  await page.keyboard.press('Escape')
  await expect(legend).toHaveCount(0)
  await expect(cards(page)).toHaveCount(3)

  await dialog.getByRole('button', { name: 'Autres propositions' }).click()
  await expect.poll(() => bodies.length).toBe(2)
  expect(bodies[1].seed).toBe(1)
})

for (const operation of ['Ajuster la distance', "Déplacer l'arrivée"])
  test(`« ${operation} » opens on the whole route, drawn before any proposal (WEB-231)`, async ({
    context,
    page,
  }) => {
    const { owner, team, route } = await seeded()
    await signIn(context, owner)
    await stubBasemap(page)
    await stubOffer(page, OFFER)
    await page.goto(routePath(team.slug, route.slug))
    await openActionsMenu(page)
    await page.getByRole('menuitem', { name: operation }).click()
    const canvas = page
      .getByRole('dialog')
      .getByTestId('route-retouch-map')
      .locator('canvas.maplibregl-canvas')
      .first()
    await expect(canvas).toBeVisible()
    // Framed, the track spans the map but for its padding
    await expect.poll(() => drawnWidthShare(page, canvas)).toBeGreaterThan(0.6)
    expect(await drawnWidthShare(page, canvas)).toBeLessThan(0.97)
  })

test('a refused shortening is an answer: blue message, the finish and the generator', async ({
  context,
  page,
}) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  await stubRetouch(page, { status: 400, code: 'ROUTE_RETOUCH_NO_SHORTER' })

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Distance visée').fill('5')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(dialog.getByText(/ne se raccourcit pas à 5/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Réessayer' })).toHaveCount(0)
  await dialog.getByRole('link', { name: 'Ouvrir le générateur' }).click()
  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/parcours/generer\\?.*d=10`))
  await expect(page).toHaveURL(/s=/)
})

test('move the finish to a place of the team: the request carries end.placeId', async ({
  context,
  page,
}) => {
  const { owner, team, route, place } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  const bodies = await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: "Déplacer l'arrivée" }).click()
  const dialog = page.getByRole('dialog')
  // The place field opens a list of the team's places, searchable in its dropdown (a portal,
  // outside the dialog).
  await dialog.getByRole('button', { name: 'Choisir un lieu' }).click()
  await page.getByPlaceholder('Rechercher des lieux...').fill('Café')
  await page.getByRole('option', { name: /Café du port/ }).click()
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(cards(page)).toHaveCount(3)
  expect(bodies[0].end).toEqual({ placeId: place.id })
  expect(bodies[0].targetDistanceKm).toBeUndefined()
})

test("« Ouvrir dans l'éditeur » loads the proposal in a new route named « (retouché) », no router call", async ({
  context,
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the planner of the form is the mouse's inline map")
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubElevation(page)
  const routerRequests = await stubRouter(page)
  await stubOffer(page, OFFER)
  await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Distance visée').fill('5')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(cards(page)).toHaveCount(3)
  await dialog.getByRole('button', { name: "Ouvrir dans l'éditeur" }).click()

  await expect(page).toHaveURL(ROUTE_NEW_PATH(team.slug))
  const main = page.getByRole('main')
  await expect(main.getByLabel(/^Nom/)).toHaveValue(/\(retouché\)$/)
  await expect(main.locator('canvas.maplibregl-canvas').first()).toBeVisible()
  // The track is in the editor, not still loading (docs/LEDGER_*.md WEB-233)
  await expect(main.getByText(/^Tracé de \d+ points$/)).toBeVisible()
  await expect(main.getByText("Calcul de l'itinéraire...")).toBeHidden()
  expect(routerRequests).toHaveLength(0)
})

test('a member who may not plan has no button; a route still being analysed shows it disabled', async ({
  browser,
  context,
  page,
}) => {
  const { team, route, member } = await seeded()

  // The member: the offer is NOT_ALLOWED, nothing is shown (the real answer, no stub)
  await signIn(context, member)
  await stubBasemap(page)
  await page.goto(routePath(team.slug, route.slug))
  await expect(page.getByRole('heading', { level: 1, name: route.name })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retoucher', exact: true })).toHaveCount(0)

  // NOT_READY, stubbed: disabled, with its reason
  const other = await browser.newContext()
  const otherPage = await other.newPage()
  const { owner } = await seeded()
  await signIn(other, owner)
  await stubBasemap(otherPage)
  await stubOffer(otherPage, {
    available: false,
    operations: [],
    unavailableReason: 'NOT_READY',
  })
  await otherPage.goto(routePath(team.slug, route.slug))
  const menu = await openActionsMenu(otherPage)
  const notReady = menu.getByRole('menuitem', { name: /Retoucher/ })
  await expect(notReady).toBeDisabled()
  await expect(notReady).toContainText("en cours d'analyse")
  await other.close()
})

test('an order anomaly has its own message', async ({ context, page }) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  await stubRetouch(page, { status: 400, code: 'ROUTE_RETOUCH_ORDER_ANOMALY' })

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Distance visée').fill('7')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(dialog.getByText(/repasse sur elle-même/)).toBeVisible()
})

test('adjust the distance: the dead zone and the range are judged before any call, a shortening says its odds', async ({
  context,
  page,
}) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  const bodies = await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByLabel('Distance visée')
  const submit = dialog.getByRole('button', { name: 'Proposer' })
  await expect(dialog.getByText(/Entre 4,2.*km et 7,6.*km/)).toBeVisible()

  // 5.9 km today, 0.5 km at least: 5.7 km is no change
  await field.fill('5,7')
  await expect(dialog.getByText(/Visez au moins 0,5.*km de plus ou de moins/)).toBeVisible()
  await expect(submit).toBeDisabled()

  await field.fill('9')
  await expect(dialog.getByText(/doit être comprise entre 4,2.*km et 7,6.*km/)).toBeVisible()
  await expect(submit).toBeDisabled()

  await field.fill('5')
  await expect(dialog.getByText(/Raccourcir réussit un peu plus d'une fois sur deux/)).toBeVisible()
  await expect(submit).toBeEnabled()
  expect(bodies, 'nothing asked while the target was refused').toHaveLength(0)
  await submit.click()
  await expect(cards(page)).toHaveCount(3)
  expect(bodies).toHaveLength(1)
  expect(bodies[0]).toMatchObject({ targetDistanceKm: 5, seed: 0 })
})

test('move the finish by a tap on the map: the hint goes, the request carries the point, the variants are named', async ({
  context,
  page,
}) => {
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  const bodies = await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: "Déplacer l'arrivée" }).click()
  const dialog = page.getByRole('dialog')
  const submit = dialog.getByRole('button', { name: 'Proposer' })
  const map = dialog.getByTestId('route-retouch-map')
  const hint = map.getByText('Touchez la carte pour poser la nouvelle arrivée')
  await expect(hint).toBeVisible()
  await expect(submit).toBeDisabled()

  const canvas = map.locator('canvas.maplibregl-canvas').first()
  await expect.poll(() => drawnWidthShare(page, canvas)).toBeGreaterThan(0.6)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('the map has no box')
  await canvas.click({ position: { x: box.width * 0.6, y: box.height * 0.6 } })
  // The finish is placed: the hint goes (WEB-201), the form's help still says a tap moves it
  await expect(hint).toHaveCount(0)
  await expect(
    dialog.getByText(/Touchez la carte pour poser la nouvelle arrivée, ou choisissez/)
  ).toBeVisible()
  await expect(submit).toBeEnabled()
  await submit.click()

  await expect(cards(page)).toHaveCount(3)
  expect(bodies).toHaveLength(1)
  expect(bodies[0].targetDistanceKm).toBeUndefined()
  expect(bodies[0].end?.placeId).toBeUndefined()
  const point = bodies[0].end?.point
  expect(point, 'the tapped point').toBeDefined()
  // On the map, round the route (a line heading east from 1.4875, about 6 km long)
  expect(point!.lat).toBeGreaterThan(48.43)
  expect(point!.lat).toBeLessThan(48.46)
  expect(point!.lng).toBeGreaterThan(1.48)
  expect(point!.lng).toBeLessThan(1.58)
  await expect(cards(page).nth(0)).toContainText('Le moins de changement')
  await expect(cards(page).nth(1)).toContainText("Tout le parcours, puis l'arrivée")
  await expect(cards(page).nth(2)).toContainText("Quitter au plus près de l'arrivée")

  // Another tap moves the finish and drops the proposals, still without the hint
  await canvas.click({ position: { x: box.width * 0.4, y: box.height * 0.4 } })
  await expect(cards(page)).toHaveCount(0)
  await expect(hint).toHaveCount(0)
})

test('« Remplacer le tracé » opens the same route on the proposal: nothing saved until « Enregistrer »', async ({
  context,
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the planner of the form is the mouse's inline map")
  const { owner, team } = await seeded()
  // A route of its own: this test saves it
  const route = await newRoute(owner, team.slug, unique('Boucle à remplacer'), windingTrack(120))
  const before = coordinatesOf(await getRoute(owner, team.slug, route.slug))
  await signIn(context, owner)
  await stubBasemap(page)
  await stubElevation(page)
  const routerRequests = await stubRouter(page)
  await stubOffer(page, OFFER)
  await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Distance visée').fill('5')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(cards(page)).toHaveCount(3)
  // The third proposal: the track 0.004° (about 445 m) further north
  await cards(page).nth(2).click()
  await dialog.getByRole('button', { name: 'Remplacer le tracé' }).click()

  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/parcours/${route.slug}/modifier$`))
  const main = page.getByRole('main')
  await hydrated(main.getByLabel(/^Nom/))
  await expect(main.getByLabel(/^Nom/)).toHaveValue(route.name)
  await expect(main.locator('canvas.maplibregl-canvas').first()).toBeVisible()
  expect(routerRequests).toHaveLength(0)
  expect(coordinatesOf(await getRoute(owner, team.slug, route.slug))[0]).toEqual(before[0])

  // Leaving asks first: « Rester » keeps the editor and its track
  await main.getByRole('button', { name: 'Annuler', exact: true }).click()
  const guard = page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' })
  await expect(guard).toBeVisible()
  await guard.getByRole('button', { name: 'Rester' }).click()
  await expect(guard).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/parcours/${route.slug}/modifier$`))

  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith(`/routes/${route.slug}`)
  )
  await main.getByRole('button', { name: 'Enregistrer' }).click()
  expect((await saved).ok()).toBe(true)
  const after = await getRoute(owner, team.slug, route.slug)
  expect(after.name).toBe(route.name)
  const [lng, lat] = coordinatesOf(after)[0]
  expect(lng).toBeCloseTo(before[0][0], 4)
  expect(lat).toBeCloseTo(before[0][1] + 0.004, 3)
})

test('on a phone: a full-screen dialog, the map above the field, the hand-off buttons in view after « Proposer »', async ({
  context,
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the layout of one column')
  const { owner, team, route } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubOffer(page, OFFER)
  await stubRetouch(page)

  await page.goto(routePath(team.slug, route.slug))
  await openActionsMenu(page)
  await page.getByRole('menuitem', { name: 'Ajuster la distance' }).click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByLabel('Distance visée')
  const map = dialog.getByTestId('route-retouch-map')
  await expect(map).toBeVisible()

  // Full screen: the dialog's content fills the viewport's width
  const viewport = page.viewportSize()!
  const content = await dialog.boundingBox()
  expect(content!.width).toBeGreaterThan(viewport.width - 2)

  // The map first (plan lot 7c §7.2, WEB-201)
  const mapBox = (await map.boundingBox())!
  const fieldBox = (await field.boundingBox())!
  expect(mapBox.y + mapBox.height).toBeLessThanOrEqual(fieldBox.y)

  await field.fill('5')
  await dialog.getByRole('button', { name: 'Proposer' }).click()
  await expect(cards(page)).toHaveCount(3)
  await expect(dialog.getByRole('button', { name: 'Remplacer le tracé' })).toBeInViewport()
  await expect(dialog.getByRole('button', { name: "Ouvrir dans l'éditeur" })).toBeInViewport()
})
