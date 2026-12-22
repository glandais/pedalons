import type {
  CompassPoint,
  GeneratedRouteDto,
  RouteGeneratorCatalogResponse,
  RouteGeneratorRequest,
  RouteGeneratorResponse,
} from '../src/api/dto'
import { encode2 } from '../src/lib/polyline'
import { addMember, getTeam, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  coordinatesOf,
  getRoute,
  newRoute,
  stubBasemap,
  stubElevation,
  stubRouter,
  traceMapPixels,
  windingTrack,
} from './support/routes'
import { hydrated, toasts } from './support/ui'
import type { Page } from '@playwright/test'

/**
 * The team route generator's site (ledger WEB-179, plan docs/plans/archive/2026-11-13-generateur-boucles-equipe-lot4.md):
 * the page /equipes/{slug}/parcours/generer (RouteGeneratorPage), the same panel in the route
 * editor's dialog, « Ouvrir dans l'éditeur » (a replacing import that keeps no file, so the save
 * draws the planner quota) and the exclusion box of the route form.
 *
 * The e2e stack runs osm-route-details without a graph (it serves the altitude only), so the real
 * endpoint answers GENERATOR_UNAVAILABLE. One test makes that real call; the others stub
 * POST /api/teams/{slug}/route-generator, as gpx-planner.e2e.ts stubs the router. A real
 * generation is checked by hand on a local stack with the graph (lot 3b plan).
 */

test.setTimeout(120_000)

/** Where the candidates are: the winding track's start, in the Beauce. */
const START = '48.4469,1.4875'
const GENERATE_PATH = (slug: string) => `/equipes/${slug}/parcours/generer`
const ROUTE_NEW_PATH = (slug: string) => `/equipes/${slug}/parcours/nouveau`

/** An organizer, a team with the planner on, two ROAD routes and one GRAVEL route, and a member. */
function setup() {
  return (async () => {
    const owner = await newUser('generator-owner')
    const team = await newTeam(owner, unique('Équipe générateur'), {
      geometry: { type: 'Point', coordinates: [1.4875, 48.4469] },
    })
    const track = windingTrack(120)
    const road1 = await newRoute(owner, team.slug, unique('Route un'), track)
    const road2 = await newRoute(owner, team.slug, unique('Route deux'), track)
    const gravel = await newRoute(owner, team.slug, unique('Gravel un'), track, {
      surfaceType: 'GRAVEL',
    })
    const member = await newUser('generator-member')
    await addMember(team.slug, member)
    return { owner, team, road1, road2, gravel, member }
  })()
}
let fixture: ReturnType<typeof setup> | undefined
const seeded = () => (fixture ??= setup())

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
      unpavedShare: 0,
      sharedM: i === 0 ? 1200 : 0,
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

/** Answers the generator with `candidates()` and records each body. */
async function stubGenerator(page: Page) {
  const bodies: RouteGeneratorRequest[] = []
  const response: RouteGeneratorResponse = {
    candidates: candidates(),
    partialCoverage: false,
  }
  await page.route('**/api/teams/*/route-generator', async (route) => {
    bodies.push(route.request().postDataJSON() as RouteGeneratorRequest)
    await route.fulfill({ json: response })
  })
  return { bodies, first: response.candidates[0] }
}

/** `n` loops shaped like the winding track, `0.002°` of latitude apart: the first three are `candidates()`. */
function loops(n: number): GeneratedRouteDto[] {
  const three = candidates()
  return Array.from({ length: n }, (_, i) => {
    if (i < three.length) return three[i]
    const line = windingTrack(120).map(([lat, lon]) => [lon, lat + i * 0.002])
    const lons = line.map((c) => c[0])
    const lats = line.map((c) => c[1])
    return {
      ...three[0],
      polyline: encode2(line),
      fingerprint: encode2(line).slice(0, 16),
      distanceM: 5950 + i * 400,
      teamShare: 0.5,
      sharedM: 0,
      bounds: {
        minLon: Math.min(...lons),
        maxLon: Math.max(...lons),
        minLat: Math.min(...lats),
        maxLat: Math.max(...lats),
      },
    }
  })
}

interface CatalogStub {
  /** No loop at all: the catalog ships off. */
  empty?: boolean
  /** How many loops, one per bearing from north clockwise; by default N, NE and S. */
  count?: number
  type?: RouteGeneratorCatalogResponse['type']
  /** The band served. */
  distanceKm?: number
}

/**
 * Answers the night's catalog (API-207 lot 7, shipped off: the e2e stack serves nothing) with the
 * candidates as loops towards N, NE and S (or `count` loops from north clockwise), from the team's
 * location; records each query string.
 */
async function stubCatalog(
  page: Page,
  { empty = false, count, type = 'ROAD', distanceKm = 50 }: CatalogStub = {}
) {
  const queries: URLSearchParams[] = []
  const bearings: CompassPoint[] = count
    ? (['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as CompassPoint[]).slice(0, count)
    : ['N', 'NE', 'S']
  const response: RouteGeneratorCatalogResponse = {
    type,
    distanceKm,
    start: { lat: 48.4469, lng: 1.4875 },
    preparedAt: '2026-12-14T03:10:00Z',
    routes: empty
      ? []
      : loops(bearings.length).map((route, i) => ({ bearing: bearings[i], route })),
  }
  await page.route('**/api/teams/*/route-generator/catalog?*', async (route) => {
    queries.push(new URL(route.request().url()).searchParams)
    await route.fulfill({ json: response })
  })
  return { queries, response }
}

const generateButton = (page: Page) => page.getByRole('button', { name: 'Générer', exact: true })
const cards = (page: Page) => page.getByTestId('generated-route-card')

test('the organizer reaches the generator from the routes list, and the real answer says the generator is unavailable', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const watched = toasts(page)

  await page.goto(`/equipes/${team.slug}/parcours`)
  // Behind the chevron of « Tracer sur la carte ▾ »
  const more = page.getByRole('main').getByRole('button', { name: 'Créer autre chose' })
  await hydrated(more)
  await more.click()
  await page.getByRole('menuitem', { name: /Générer un parcours/ }).click()
  await expect(page).toHaveURL(GENERATE_PATH(team.slug))
  await expect(page.getByRole('heading', { level: 2, name: 'Générer un parcours' })).toBeVisible()

  // An explicit start, as a shared link carries it
  await page.goto(`${GENERATE_PATH(team.slug)}?s=${START}`)
  // Two ROAD routes against one GRAVEL: « Route » is preselected
  await expect(page.getByRole('radio', { name: 'Route', exact: true })).toBeChecked()
  await hydrated(generateButton(page))
  await generateButton(page).click()
  await expect(page.getByText(/Le générateur de parcours est indisponible/)).toBeVisible()
  // The panel words the failure itself: no toast
  await expect(watched).toHaveCount(0)
})

test('stubbed candidates: three cards and lines, other proposals ask seed 1, a far end drops the bearing', async ({
  context,
  page,
  isMobile,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const generator = await stubGenerator(page)

  await page.goto(`${GENERATE_PATH(team.slug)}?s=${START}`)
  await hydrated(generateButton(page))
  await generateButton(page).click()
  await expect(cards(page)).toHaveCount(3)
  expect(generator.bodies).toHaveLength(1)
  expect(generator.bodies[0]).toMatchObject({ distanceKm: 50, type: 'ROAD', seed: 0 })
  expect(generator.bodies[0].start).toBeDefined()

  const canvas = page.getByTestId('route-generator-map').locator('canvas.maplibregl-canvas').first()
  await expect(canvas).toBeVisible()
  await expect.poll(() => traceMapPixels(page, canvas)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Autres propositions' }).click()
  await expect.poll(() => generator.bodies.length).toBe(2)
  expect(generator.bodies[1].seed).toBe(1)

  // A far end (about 85 km from the start for 50 km wished): the compass is out, no bearing sent
  await page.goto(`${GENERATE_PATH(team.slug)}?s=${START}&e=48.9,2.4&cap=N&go=true`)
  await expect(page.getByRole('button', { name: 'Nord', exact: true })).toBeDisabled()
  await expect(page.getByText("L'arrivée est loin du départ", { exact: false })).toBeVisible()
  await expect(cards(page)).toHaveCount(3)
  const last = generator.bodies.at(-1)!
  expect(last.end).toBeDefined()
  expect('bearing' in last).toBe(false)
  void isMobile
})

test("« Ouvrir dans l'éditeur » loads the candidate with no router call and draws the planner quota; coming back sends no new request", async ({
  context,
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the planner of the form is the mouse's inline map")
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubElevation(page)
  const routerRequests = await stubRouter(page)
  const generator = await stubGenerator(page)
  const quotaBefore = (await getTeam(owner, team.slug)).plannerQuota?.used ?? 0

  await page.goto(`${GENERATE_PATH(team.slug)}?s=${START}&t=GRAVEL`)
  await hydrated(generateButton(page))
  await generateButton(page).click()
  await expect(cards(page)).toHaveCount(3)
  expect(generator.bodies[0].type).toBe('GRAVEL')
  await cards(page).first().getByRole('button', { name: "Ouvrir dans l'éditeur" }).click()

  await expect(page).toHaveURL(ROUTE_NEW_PATH(team.slug))
  const main = page.getByRole('main')
  await expect(main.getByLabel(/^Nom/)).toHaveValue(/Parcours généré de/)
  await expect(main.locator('canvas.maplibregl-canvas').first()).toBeVisible()
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith(`/api/teams/${team.slug}/routes`)
  )
  await main.getByRole('button', { name: 'Créer le parcours' }).click()
  expect((await saved).ok()).toBe(true)
  await expect(page).not.toHaveURL(ROUTE_NEW_PATH(team.slug))

  // No routing provider was called, the type is the generated one, the line is the candidate's
  expect(routerRequests).toHaveLength(0)
  const slug = new URL(page.url()).pathname.split('/').at(-1)!
  const route = await getRoute(owner, team.slug, slug)
  expect(route.surfaceType).toBe('GRAVEL')
  const line = coordinatesOf(route)
  const [lon0, lat0] = line[0]
  const [lonN, latN] = line.at(-1)!
  const wanted = windingTrack(120)
  const metres = (lat: number, lon: number, [wLat, wLon]: [number, number, number]) =>
    Math.hypot((lat - wLat) * 111_320, (lon - wLon) * 111_320 * Math.cos((wLat * Math.PI) / 180))
  // The first candidate is the track itself, shifted by 0
  expect(metres(lat0, lon0, wanted[0])).toBeLessThan(15)
  expect(metres(latN, lonN, wanted.at(-1)!)).toBeLessThan(15)
  // A drawn track counts: the file would not have
  expect((await getTeam(owner, team.slug)).plannerQuota?.used).toBe(quotaBefore + 1)

  // Back to the generator: the cache answers
  const posts = generator.bodies.length
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${GENERATE_PATH(team.slug)}`))
  await expect(cards(page)).toHaveCount(3)
  expect(generator.bodies).toHaveLength(posts)
})

test("from the editor's opening panel, a candidate chosen in the dialog goes to the planner", async ({
  context,
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the planner of the form is the mouse's inline map")
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubElevation(page)
  await stubRouter(page)
  await stubGenerator(page)

  await page.goto(ROUTE_NEW_PATH(team.slug))
  const main = page.getByRole('main')
  const open = main.getByRole('button', { name: 'Générer un parcours' })
  await hydrated(open)
  await open.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Générer un parcours' })).toBeVisible()
  await expect(dialog.getByText('Aucune proposition pour le moment')).toBeVisible()
  // The team's location is the start: nothing to place
  await dialog.getByRole('button', { name: 'Générer', exact: true }).click()
  await expect(dialog.getByTestId('generated-route-card')).toHaveCount(3)
  await dialog.getByRole('button', { name: 'Utiliser ce parcours' }).first().click()
  await expect(dialog).toHaveCount(0)
  await expect(main.locator('canvas.maplibregl-canvas').first()).toBeVisible()
  await expect(main.getByLabel(/^Nom/)).toHaveValue(/Parcours généré de/)
  // The track is in the editor, not still loading (docs/LEDGER_*.md WEB-233)
  await expect(main.getByText(/^Tracé de \d+ points$/)).toBeVisible()
  await expect(main.getByText("Calcul de l'itinéraire...")).toBeHidden()
})

test('the exclusion box is saved and reread, and gone on a team without the planner', async ({
  context,
  page,
}) => {
  const { owner, team, road1 } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const editPath = `/equipes/${team.slug}/parcours/${road1.slug}/modifier`
  const box = () => page.getByRole('main').getByLabel('Ne pas utiliser pour générer des parcours')

  await page.goto(editPath)
  await hydrated(box())
  await expect(box()).not.toBeChecked()
  await box().check()
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith(`/routes/${road1.slug}`)
  )
  await page.getByRole('main').getByRole('button', { name: 'Enregistrer' }).click()
  expect((await saved).ok()).toBe(true)
  expect((await getRoute(owner, team.slug, road1.slug)).excludedFromGenerator).toBe(true)

  await page.goto(editPath)
  await hydrated(box())
  await expect(box()).toBeChecked()
  await box().uncheck()
  const again = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith(`/routes/${road1.slug}`)
  )
  await page.getByRole('main').getByRole('button', { name: 'Enregistrer' }).click()
  expect((await again).ok()).toBe(true)
  expect((await getRoute(owner, team.slug, road1.slug)).excludedFromGenerator).toBe(false)
})

test('a member sees no button and is sent back to the list', async ({ context, page }) => {
  const { team, member, road1 } = await seeded()

  // The member
  await signIn(context, member)
  await page.goto(`/equipes/${team.slug}/parcours`)
  await expect(page.getByRole('heading', { name: 'Parcours', level: 2 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Créer autre chose' })).toHaveCount(0)
  await page.goto(GENERATE_PATH(team.slug))
  await expect(page).toHaveURL(`/equipes/${team.slug}/parcours`)

  void road1
})

test('gravel at the « Beaucoup » stop sends unpaved HIGH, and the URL keeps it as ch', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const generator = await stubGenerator(page)

  await page.goto(`${GENERATE_PATH(team.slug)}?s=${START}&t=GRAVEL`)
  await hydrated(generateButton(page))
  await page.getByText('Beaucoup', { exact: true }).click()
  await expect(page).toHaveURL(/ch=HIGH/)
  await generateButton(page).click()
  await expect(cards(page)).toHaveCount(3)
  expect(generator.bodies[0]).toMatchObject({ type: 'GRAVEL', unpaved: 'HIGH' })
})

test('the rose of the usual start: a bearing goes in the URL, its loop opens in the editor (WEB-312)', async ({
  context,
  page,
  isMobile,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubElevation(page)
  const generator = await stubGenerator(page)
  const catalog = await stubCatalog(page)

  // No start in the URL: the team's location, which is its usual start
  await page.goto(GENERATE_PATH(team.slug))
  const rose = page.getByTestId('catalog-rose')
  await expect(rose.getByText('Boucles préparées cette nuit')).toBeVisible()
  expect(catalog.queries[0].get('type')).toBe('ROAD')
  expect(catalog.queries[0].get('distanceKm')).toBe('50')
  await expect(page.getByText('Aucune proposition pour le moment')).toHaveCount(0)
  // The first loop served is shown, a bearing without a loop is disabled
  await expect(rose.getByText('Boucle · Nord')).toBeVisible()
  // exact: « Ouest », « Sud-est »… end the same way
  await expect(
    rose.getByRole('button', { name: 'Est : pas de boucle préparée', exact: true })
  ).toBeDisabled()
  const canvas = page.getByTestId('route-generator-map').locator('canvas.maplibregl-canvas').first()
  await expect(canvas).toBeVisible()
  await expect.poll(() => traceMapPixels(page, canvas)).toBeGreaterThan(0)

  const ne = rose.getByRole('button', { name: /^Nord-est : / })
  await hydrated(ne)
  await ne.click()
  await expect(page).toHaveURL(/[?&]cap=NE/)
  await expect(ne).toHaveAttribute('aria-pressed', 'true')
  await expect(rose.getByText('Boucle · Nord-est')).toBeVisible()
  // The compass of the request follows: it is the next generation's direction
  await expect(
    page
      .getByRole('group', { name: 'Direction' })
      .getByRole('button', { name: 'Nord-est', exact: true })
  ).toHaveAttribute('aria-pressed', 'true')
  // Nothing was generated: the rose only reads what the night prepared
  expect(generator.bodies).toHaveLength(0)

  if (isMobile) return // the planner of the form is the mouse's inline map
  await rose.getByRole('button', { name: "Ouvrir dans l'éditeur" }).click()
  await expect(page).toHaveURL(ROUTE_NEW_PATH(team.slug))
  const main = page.getByRole('main')
  await expect(main.getByLabel(/^Nom/)).toHaveValue(/Parcours généré de/)
  await expect(main.locator('canvas.maplibregl-canvas').first()).toBeVisible()
})

test('the rose gives way to the empty state when the catalog serves nothing (WEB-312)', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const catalog = await stubCatalog(page, { empty: true })

  await page.goto(GENERATE_PATH(team.slug))
  await expect(page.getByText('Aucune proposition pour le moment')).toBeVisible()
  await expect.poll(() => catalog.queries.length).toBeGreaterThan(0)
  await expect(page.getByTestId('catalog-rose')).toHaveCount(0)
})

const rose = (page: Page) => page.getByTestId('catalog-rose')
const emptyState = (page: Page) => page.getByText('Aucune proposition pour le moment')

test('a start that is not the usual one shows the empty state, not the rose (WEB-312)', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const catalog = await stubCatalog(page)

  // A start some 50 km from the team's location, its usual start
  await page.goto(`${GENERATE_PATH(team.slug)}?s=48.9,2.4`)
  await expect(emptyState(page)).toBeVisible()
  // The catalog was asked: the start, not the call, keeps the rose away
  await expect.poll(() => catalog.queries.length).toBeGreaterThan(0)
  await expect(rose(page)).toHaveCount(0)
})

test('a ride elsewhere and MTB never ask the catalog (WEB-312)', async ({ context, page }) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const catalog = await stubCatalog(page)

  await page.goto(`${GENERATE_PATH(team.slug)}?e=48.5,1.6`)
  await hydrated(generateButton(page))
  await expect(emptyState(page)).toBeVisible()
  await page.goto(`${GENERATE_PATH(team.slug)}?t=MTB`)
  await hydrated(generateButton(page))
  await expect(emptyState(page)).toBeVisible()
  // Room for a late request to show up before the count is judged
  await page.waitForTimeout(500)
  expect(catalog.queries).toHaveLength(0)
  await expect(rose(page)).toHaveCount(0)
})

test('a bearing in the link opens the rose on its loop; one without a loop shows the first and stays in the URL (WEB-312)', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubCatalog(page)

  await page.goto(`${GENERATE_PATH(team.slug)}?cap=S`)
  await expect(rose(page).getByText('Boucle · Sud', { exact: true })).toBeVisible()
  await expect(rose(page).getByRole('button', { name: /^Sud : / })).toHaveAttribute(
    'aria-pressed',
    'true'
  )

  await page.goto(`${GENERATE_PATH(team.slug)}?cap=E`)
  await expect(rose(page).getByText('Boucle · Nord', { exact: true })).toBeVisible()
  await expect(
    rose(page).getByRole('button', { name: 'Est : pas de boucle préparée', exact: true })
  ).toBeDisabled()
  await expect(page).toHaveURL(/[?&]cap=E(&|$)/)
})

test('gravel asks its own loops and the rose announces the band served (WEB-312)', async ({
  context,
  page,
}) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const catalog = await stubCatalog(page, { type: 'GRAVEL', distanceKm: 80 })

  await page.goto(`${GENERATE_PATH(team.slug)}?t=GRAVEL&d=75`)
  await expect(rose(page)).toBeVisible()
  expect(catalog.queries[0].get('type')).toBe('GRAVEL')
  // The distance goes as asked, the rose says the band the night prepared
  expect(catalog.queries[0].get('distanceKm')).toBe('75')
  await expect(rose(page).getByRole('group', { name: 'Boucles par direction' })).toContainText(
    /80\s+km/
  )
})

test('« Générer » replaces the rose with the proposals (WEB-312)', async ({ context, page }) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  const generator = await stubGenerator(page)
  await stubCatalog(page)

  await page.goto(GENERATE_PATH(team.slug))
  await expect(rose(page)).toBeVisible()
  await hydrated(generateButton(page))
  await generateButton(page).click()
  await expect(cards(page)).toHaveCount(3)
  await expect(rose(page)).toHaveCount(0)
  expect(generator.bodies).toHaveLength(1)
})

test('eight loops: eight petals, the eighth dashed, a picture for the morning (WEB-312)', async ({
  context,
  page,
}, testInfo) => {
  const { owner, team } = await seeded()
  await signIn(context, owner)
  await stubBasemap(page)
  await stubCatalog(page, { count: 8 })

  await page.goto(GENERATE_PATH(team.slug))
  const petals = rose(page)
    .getByRole('group', { name: 'Boucles par direction' })
    .getByRole('button')
  await expect(petals).toHaveCount(8)
  for (const petal of await petals.all()) await expect(petal).toBeEnabled()
  await expect(rose(page).locator('[data-trace-swatch][data-dashed]')).toHaveCount(1)
  await expect(
    rose(page)
      .getByRole('button', { name: /^Nord-ouest : / })
      .locator('[data-dashed]')
  ).toHaveCount(1)

  const canvas = page.getByTestId('route-generator-map').locator('canvas.maplibregl-canvas').first()
  await expect(canvas).toBeVisible()
  await expect.poll(() => traceMapPixels(page, canvas)).toBeGreaterThan(0)
  // The lines' legibility is judged by eye (WEB-312, « Demande encore un œil »)
  await testInfo.attach('rose-huit-boucles', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  })
})
