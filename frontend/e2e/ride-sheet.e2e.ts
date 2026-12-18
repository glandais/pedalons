import type { BrowserContext, Page, Request } from '@playwright/test'
import type { RideDto, RouteDto } from '../src/api/dto'
import { apiGetOrNull } from './support/api'
import { signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide } from './support/rides'
import {
  RESIZE_OFFER,
  START_LAT,
  START_LON,
  editRidePath,
  menuRide,
  menuTeam,
  pickerRoutes,
  startPlaceOf,
  stubDepartureWeather,
  stubGenerator,
  stubRetouch,
} from './support/rideRouteMenu'
import {
  getRoute,
  gpxOf,
  stubBasemap,
  stubElevation,
  stubRouter,
  windingTrack,
} from './support/routes'
import { hydrated, toasts } from './support/ui'

/**
 * The ride sheet, « la feuille de sortie » (ledger WEB-249, WEB-250 and WEB-256, plan
 * docs/plans/archive/2026-12-01-feuille-de-sortie.md): the ride form, groups and their routes in blocks, and
 * one panel to choose a route.
 *
 * The e2e engine has no graph and the stack no forecast: the forecast, the generator and the retouch
 * are stubbed (ride-route-menu.e2e.ts, route-generator.e2e.ts); the lists, the creations and the
 * saves are the backend's own.
 */

test.setTimeout(120_000)

const main = (page: Page) => page.getByRole('main')

type Auth = Parameters<typeof signIn>[1]

/** Opens the sheet on `ride`, signed in as its organizer, once it has taken over from the server markup. */
async function openSheet(
  page: Page,
  context: BrowserContext,
  organizer: Auth,
  teamSlug: string,
  ride: Pick<RideDto, 'slug'>
) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await page.goto(editRidePath(teamSlug, ride.slug))
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
}

/** The ride's form saved as it is: waits for the PUT. */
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

/** The POST that creates a route of the team. */
const waitRouteCreated = (page: Page, teamSlug: string) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/routes`
  )

/** The GETs of the team's route list (not the bulk, not a single route). */
const isRouteList = (request: Request, teamSlug: string) =>
  request.method() === 'GET' && new URL(request.url()).pathname === `/api/teams/${teamSlug}/routes`

/** A Mantine chip: its radio is hidden, the label beside it takes the click. */
const chip = (page: Page, testId: string) =>
  page.getByTestId(testId).locator('xpath=following-sibling::label')

const panel = (page: Page) => page.getByTestId('sheet-route-panel')

/** The panel preselects the forecast wind (WEB-261): the routes of these tests have no wind sector of their own. */
const anyWind = async (page: Page) => {
  await page.getByTestId('sheet-panel-wind').selectOption('')
}

/** Opens a group's « … » menu again until its item shows: the cards above can still be settling. */
const openGroupMore = async (page: Page, index: number) => {
  await expect(async () => {
    await page.getByTestId(`sheet-group-${index}-more`).click()
    await expect(page.getByTestId(`sheet-group-${index}-other-route`)).toBeVisible({
      timeout: 2_000,
    })
  }).toPass({ timeout: 15_000 })
}

/** A retouch offer no one can use: the in-place variant answer never shows. */
const NO_VARIANT = { ...RESIZE_OFFER, available: false, unavailableReason: 'UNSUPPORTED' } as const

test.describe('the ride sheet', () => {
  test('three blocks on one page, no tabs; a lone group cannot be removed', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('feuille')
    const place = await startPlaceOf(admin, team.slug)
    const ride = await newRide(organizer, team.slug, unique('Sortie seule'), {
      startPlaceId: place.id,
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openSheet(page, context, organizer, team.slug, ride)

    const headings = main(page).getByRole('heading', { level: 2 })
    await expect(headings.filter({ hasText: 'Groupes et parcours' })).toBeVisible()
    await expect(headings.filter({ hasText: 'Quand et où' })).toBeVisible()
    await expect(headings.filter({ hasText: 'Annonce' })).toBeVisible()
    await expect(page.getByRole('tab')).toHaveCount(0)
    // No other form to switch to (WEB-256)
    await expect(page.getByTestId('ride-sheet-leave')).toHaveCount(0)

    // One group: everybody rides together, and the group cannot be removed
    await hydrated(page.getByTestId('sheet-group-0-edit'))
    await expect(page.getByText(/^Un seul groupe : tout le monde roule ensemble/)).toBeVisible()
    await page.getByTestId('sheet-group-0-edit').click()
    await expect(page.getByTestId('sheet-group-0-done')).toBeVisible()
    await expect(page.getByTestId('sheet-group-0-remove')).toHaveCount(0)
  })

  test('a ride created blank through the sheet has a single group', async ({ context, page }) => {
    const { team, organizer } = await menuTeam('création vierge')
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    const add = page.getByTestId('sheet-add-group')
    await expect(add).toBeVisible()
    await hydrated(add)
    const name = unique('Sortie vierge')
    await main(page).getByRole('textbox', { name: 'Titre de la sortie' }).fill(name)
    await page.getByTestId('sheet-publish').click()

    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/(?!nouvelle)[^/]+$`))
    const slug = new URL(page.url()).pathname.split('/').at(-1) as string
    const created = await readRide(organizer, team.slug, slug)
    expect(created.name).toBe(name)
    expect(created.groups).toHaveLength(1)
  })
})

test.describe('the draft saved as it goes (WEB-253)', () => {
  test('the first name creates the draft and the address becomes its own; a later change saves it and « Publier » publishes it', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('brouillon au fil de l’eau')
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    const add = page.getByTestId('sheet-add-group')
    await expect(add).toBeVisible()
    await hydrated(add)
    const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
    const name = unique('Sortie au fil de l’eau')
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/rides`
    )
    await title.fill(name)
    // Leaving the name field saves without waiting for the pause
    await title.blur()
    expect((await created).ok()).toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier$`))
    const slug = new URL(page.url()).pathname.split('/').at(-2) as string
    expect((await readRide(organizer, team.slug, slug)).status).toBe('DRAFT')

    // A later change goes by itself, on the ride's own address
    await expect(add).toBeVisible()
    await hydrated(add)
    const updated = page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/rides/${slug}`
    )
    await title.fill(`${name} bis`)
    expect((await updated).ok()).toBe(true)

    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${slug}$`))
    const published = await readRide(organizer, team.slug, slug)
    expect(published.status).toBe('PUBLISHED')
    expect(published.name).toBe(`${name} bis`)
    expect(published.groups).toHaveLength(1)
  })
})

test.describe('groups and routes in blocks', () => {
  test('groups on the same route form a block, the saved order follows the blocks; « Changer pour les 2 groupes » then « Donner un autre parcours à ce groupe » split it', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('blocs')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const ride = await newRide(organizer, team.slug, unique('Sortie en blocs'), {
      startPlaceId: place.id,
      groups: [
        { name: a, routeSlug: routes.road.slug },
        { name: b },
        { name: c, routeSlug: routes.road.slug },
      ],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openSheet(page, context, organizer, team.slug, ride)

    // A and C ride the road route: one block, the form's order follows (A, C, B)
    const block0 = page.getByTestId('sheet-block-0')
    await expect(block0).toContainText(a)
    await expect(block0).toContainText(c)
    await expect(block0).not.toContainText(b)
    await expect(block0).toContainText(routes.road.name)
    const change = page.getByTestId('sheet-route-0-change')
    await expect(change).toHaveText('Changer pour les 2 groupes')
    await hydrated(change)
    const lone = page.getByTestId('sheet-block-2')
    await expect(lone).toContainText(b)
    await expect(lone).toContainText('Quel parcours pour ce groupe ?')
    // The « … » only exists in a block of several groups
    await expect(page.getByTestId('sheet-group-1-more')).toBeVisible()
    await expect(page.getByTestId('sheet-group-2-more')).toHaveCount(0)

    // For both groups: the current route is marked, not offered
    await change.click()
    await expect(panel(page)).toContainText(`Parcours de ${a} et ${c}`)
    await anyWind(page)
    await expect(page.getByTestId(`sheet-panel-row-${routes.road.slug}`)).toBeVisible()
    await expect(page.getByTestId(`sheet-panel-use-${routes.road.slug}`)).toHaveCount(0)
    await page.getByTestId(`sheet-panel-use-${routes.gravel.slug}`).click()
    await expect(panel(page)).toBeHidden()
    await expect(page.getByTestId('sheet-block-0')).toContainText(routes.gravel.name)
    await expect(page.getByTestId('sheet-block-0')).toContainText(a)
    await expect(page.getByTestId('sheet-block-0')).toContainText(c)

    // One group of the block leaves it for a route of its own
    await openGroupMore(page, 1)
    await page.getByTestId('sheet-group-1-other-route').click()
    await expect(panel(page)).toContainText(`Parcours de ${c}`)
    await expect(panel(page)).not.toContainText(`${a} et ${c}`)
    await anyWind(page)
    await page.getByTestId(`sheet-panel-use-${routes.mixed.slug}`).click()
    await expect(panel(page)).toBeHidden()
    await expect(page.getByTestId('sheet-block-0')).toContainText(routes.gravel.name)
    await expect(page.getByTestId('sheet-block-0')).not.toContainText(c)
    await expect(page.getByTestId('sheet-block-1')).toContainText(c)
    await expect(page.getByTestId('sheet-block-1')).toContainText(routes.mixed.name)
    await expect(page.getByTestId('sheet-block-2')).toContainText(b)
    // Alone in its block: no « … » any more
    await expect(page.getByTestId('sheet-group-1-more')).toHaveCount(0)

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.name)).toEqual([a, c, b])
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([
      routes.gravel.slug,
      routes.mixed.slug,
      undefined,
    ])
    // No route of its own at the ride's level
    expect(saved).not.toHaveProperty('routeSlug')
  })

  test('a group is edited in its panel, one is added and removed, and « Le même que … » answers in place', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('groupes')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride, second } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.road.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    const usages: string[] = []
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname
      if (r.method() === 'GET' && path.endsWith('/usages')) usages.push(path)
    })
    await openSheet(page, context, organizer, team.slug, ride)
    await hydrated(page.getByTestId('sheet-group-0-edit'))

    // Edit the first group in its panel
    const renamed = unique('Les rapides')
    await page.getByTestId('sheet-group-0-edit').click()
    await expect(page.getByTestId('sheet-group-0-edit')).toHaveAttribute('aria-expanded', 'true')
    const fields = page.getByTestId('sheet-block-0')
    await fields.getByRole('textbox', { name: 'Nom du groupe' }).fill(renamed)
    await fields.getByRole('textbox', { name: 'Allure' }).fill('27')
    await fields.getByLabel('Heure de départ').fill('09:15')
    await page.getByTestId('sheet-group-0-done').click()

    const line = page.getByTestId('sheet-group-0')
    await expect(line).toContainText(renamed)
    await expect(line).toContainText('09:15')
    await expect(line).toContainText(/27\s*km\/h/)
    await expect(page.getByTestId('sheet-group-0-edit')).toHaveAttribute('aria-expanded', 'false')

    // The second group has no route: « Le même que … », in place, no question asked
    await expect(page.getByTestId('sheet-answers-1')).toBeVisible()
    await page.getByTestId('sheet-answer-1-same-0').click()
    const block = page.getByTestId('sheet-block-0')
    await expect(block).toContainText(renamed)
    await expect(block).toContainText(second)
    await expect(page.getByTestId('sheet-route-0-change')).toHaveText('Changer pour les 2 groupes')
    await expect(page.getByTestId('sheet-answers-1')).toHaveCount(0)
    await expect(page.getByTestId('sheet-release-dialog')).toHaveCount(0)

    // A new group: a block of its own, answers for « le même que » the shared route
    await page.getByTestId('sheet-add-group').click()
    const added = unique('Les tranquilles')
    const dock = page.getByTestId('sheet-block-2')
    await expect(dock).toBeVisible()
    await dock.getByRole('textbox', { name: 'Nom du groupe' }).fill(added)
    await page.getByTestId('sheet-group-2-done').click()
    const answers = page.getByTestId('sheet-answers-2')
    await expect(answers).toBeVisible()
    // One line for the two groups on the same route
    await expect(answers.getByRole('button', { name: /^Le même que / })).toHaveCount(1)
    await expect(answers.getByRole('button', { name: /^Le même que / })).toContainText(renamed)
    await expect(answers.getByRole('button', { name: /^Le même que / })).toContainText(second)
    await expect(page.getByTestId('sheet-answer-2-other')).toBeVisible()

    // And removed again
    await page.getByTestId('sheet-group-2-edit').click()
    await page.getByTestId('sheet-group-2-remove').click()
    // The removal is asked (WEB-275)
    await page.getByTestId('sheet-group-remove-dialog-confirm').click()
    await expect(page.getByTestId('sheet-group-2')).toHaveCount(0)
    await expect(page.getByTestId('sheet-route-0-change')).toHaveText('Changer pour les 2 groupes')

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups).toHaveLength(2)
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([routes.road.slug, routes.road.slug])
    expect(saved.groups[0].name).toBe(renamed)
    expect(saved.groups[0].averageSpeed).toBe(27)
    expect(saved.groups[0].time?.startsWith('09:15')).toBe(true)
    expect(saved.groups[1].name).toBe(second)
    // Nothing was asked about the routes: « Le même que » keeps the route
    expect(usages).toHaveLength(0)
  })
})

test.describe('create through the sheet', () => {
  test('redoing a recent ride brings its routes in blocks; a new group takes a team route from the panel (distance, search)', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('création')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const original = await newRide(organizer, team.slug, unique('Sortie refaite'), {
      dateTime: wallTimeOf(Date.now() - 22 * 24 * 3600 * 1000),
      startPlaceId: place.id,
      groups: [
        { name: a, routeSlug: routes.road.slug },
        { name: b, routeSlug: routes.road.slug },
        { name: c, routeSlug: routes.gravel.slug },
      ],
    })
    await stubDepartureWeather(page, 'OK')
    await stubRetouch(page, NO_VARIANT)
    await signIn(context, organizer)
    await stubBasemap(page)

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?from=${original.slug}`)
    const add = page.getByTestId('sheet-add-group')
    await expect(add).toBeVisible()
    await hydrated(add)

    // Two blocks: A and B on the road route, C on the gravel route
    await expect(page.getByTestId('sheet-block-0')).toContainText(a)
    await expect(page.getByTestId('sheet-block-0')).toContainText(b)
    await expect(page.getByTestId('sheet-block-0')).toContainText(routes.road.name)
    await expect(page.getByTestId('sheet-route-0-change')).toHaveText('Changer pour les 2 groupes')
    await expect(page.getByTestId('sheet-block-2')).toContainText(c)
    await expect(page.getByTestId('sheet-block-2')).toContainText(routes.gravel.name)

    const title = unique('Sortie de la feuille')
    // Named last: the draft exists from the first name, and its own groups would show as « Prévu le »
    // on the routes the panel lists

    // A fourth group, another route
    await add.click()
    const d = unique('Delta')
    await page.getByTestId('sheet-block-3').getByRole('textbox', { name: 'Nom du groupe' }).fill(d)
    await page.getByTestId('sheet-group-3-done').click()
    const first = page.waitForRequest((r) => isRouteList(r, team.slug))
    await page.getByTestId('sheet-answer-3-other').click()
    const asked = new URL((await first).url()).searchParams
    expect(asked.get('nearType')).toBe('START')
    expect(asked.get('nearRadius')).toBe('300')
    expect(Number(asked.get('nearLat'))).toBeCloseTo(START_LAT, 3)
    expect(Number(asked.get('nearLon'))).toBeCloseTo(START_LON, 3)
    expect(asked.get('sortBy')).toBe('LAST_USED')
    expect(asked.get('sortDir')).toBe('ASC')
    expect(asked.get('size')).toBe('10')

    await expect(panel(page)).toContainText(`Parcours de ${d}`)
    const context1 = page.getByTestId('sheet-panel-context')
    await expect(context1).toContainText(place.name)
    await expect(context1).toContainText('en boucle')
    await expect(context1).toContainText('vent :')
    // The forecast wind preselects the filter, whenever the forecast arrives
    await expect(page.getByTestId('sheet-panel-wind')).not.toHaveValue('')
    await anyWind(page)

    // The team's routes from this start, with when they were last ridden
    const roadRow = page.getByTestId(`sheet-panel-row-${routes.road.slug}`)
    await expect(roadRow).toBeVisible()
    await expect(roadRow).toContainText(/Roulé il y a \d+ semaines/)
    await expect(page.getByTestId(`sheet-panel-row-${routes.far.slug}`)).toHaveCount(0)
    await expect(page.getByTestId('sheet-panel-cost')).toHaveText(
      'Garder un parcours proposé ou tracé compte 1 des 20 enregistrements du mois. Il en reste 20.'
    )

    // 40 km: nothing of the team's is that long from here
    const forty = page.waitForRequest(
      (r) => isRouteList(r, team.slug) && new URL(r.url()).searchParams.has('minDistance')
    )
    await chip(page, 'sheet-panel-distance-40').click()
    const wanted = new URL((await forty).url()).searchParams
    expect(wanted.get('minDistance')).toBe('34000')
    expect(wanted.get('maxDistance')).toBe('46000')
    await expect(page.getByTestId('sheet-panel-empty')).toContainText(
      'Aucun parcours ne correspond.'
    )

    // « Toutes » again: the list is back
    await chip(page, 'sheet-panel-distance-any').click()
    await expect(page.getByTestId(`sheet-panel-row-${routes.road.slug}`)).toBeVisible()

    // By name, in the same list
    const searched = page.waitForRequest(
      (r) => isRouteList(r, team.slug) && new URL(r.url()).searchParams.has('search')
    )
    await panel(page).getByPlaceholder('Rechercher un parcours…').fill(routes.mixed.name)
    expect(new URL((await searched).url()).searchParams.get('search')).toBe(routes.mixed.name)
    const list = page.getByTestId('sheet-panel-list')
    await expect(list.getByTestId(`sheet-panel-row-${routes.mixed.slug}`)).toBeVisible()
    await list.getByTestId(`sheet-panel-use-${routes.mixed.slug}`).click()
    await expect(panel(page)).toBeHidden()
    await expect(page.getByTestId('sheet-block-3')).toContainText(routes.mixed.name)

    await main(page).getByRole('textbox', { name: 'Titre de la sortie' }).fill(title)
    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/(?!nouvelle)[^/]+$`))
    const slug = new URL(page.url()).pathname.split('/').at(-1) as string
    const created = await readRide(organizer, team.slug, slug)
    expect(created.id).not.toBe(original.id)
    expect(created.startPlace?.id).toBe(place.id)
    const byName = new Map(created.groups.map((g) => [g.name, g.routeSlug]))
    expect(created.groups).toHaveLength(4)
    expect(byName.get(a)).toBe(routes.road.slug)
    expect(byName.get(b)).toBe(routes.road.slug)
    expect(byName.get(c)).toBe(routes.gravel.slug)
    expect(byName.get(d)).toBe(routes.mixed.slug)
  })
})

test.describe('the route choice panel', () => {
  test('« Importer un fichier GPX » creates the route named after the ride at once; removing it asks « Garder ce parcours ? », « Le supprimer » deletes it; a library route is simply detached', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('import')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride, second } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.road.slug },
      second: { practice: 'GRAVEL' },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    const usages: string[] = []
    const deletes: string[] = []
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname
      if (r.method() === 'GET' && path.endsWith('/usages')) usages.push(path)
      if (r.method() === 'DELETE') deletes.push(path)
    })
    await openSheet(page, context, organizer, team.slug, ride)
    await hydrated(page.getByTestId('sheet-answer-1-other'))

    await page.getByTestId('sheet-answer-1-other').click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByTestId('sheet-panel-import').click()
    const created = waitRouteCreated(page, team.slug)
    await (
      await chooser
    ).setFiles({
      name: 'importe.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(unique('Trace du fichier'), windingTrack(80))),
    })
    const route = (await (await created).json()) as RouteDto

    // Named after the ride and the group, not after the file; no form; the panel closes itself
    expect(route.name).toBe(`${ride.name} – ${second}`)
    expect(route.visibility).toBe('TEAM')
    expect(route.surfaceType).toBe('GRAVEL')
    await expect(panel(page)).toBeHidden()
    await expect(page.getByRole('dialog', { name: 'Créer un parcours' })).toHaveCount(0)
    await expect(page.getByTestId('sheet-block-1')).toContainText(route.name)
    await expect(
      toasts(page).filter({ hasText: `Parcours « ${route.name} » créé pour` })
    ).toBeVisible()

    // A route of the library is simply detached: no question, no usages asked
    await page.getByTestId('sheet-route-0-remove').click()
    await expect(page.getByTestId('sheet-answers-0')).toBeVisible()
    await expect(page.getByTestId('sheet-release-dialog')).toHaveCount(0)
    expect(usages.filter((u) => u.includes(`/routes/${routes.road.slug}/`))).toHaveLength(0)
    expect(deletes.filter((d) => d.includes(routes.road.slug))).toHaveLength(0)
    expect((await getRoute(organizer, team.slug, routes.road.slug)).deleted).toBe(false)

    // Taking the made route off the group: it serves nowhere else, but nothing is asked, nor deleted,
    // until the removal is saved (WEB-264)
    await page.getByTestId('sheet-route-1-remove').click()
    await expect(page.getByTestId('sheet-release-dialog')).toHaveCount(0)
    expect(deletes.filter((d) => d.includes(route.slug))).toHaveLength(0)
    await save(page, team.slug, ride.slug)
    const question = page.getByTestId('sheet-release-dialog')
    await expect(question).toBeVisible()
    await expect(question).toContainText(
      `« ${route.name} » a été créé pour cette sortie et ne sert nulle part ailleurs.`
    )
    await expect(page.getByTestId('sheet-release-dialog-cancel')).toBeVisible()
    expect(usages.filter((u) => u.includes(`/routes/${route.slug}/`))).toHaveLength(1)
    await page.getByTestId('sheet-release-dialog-confirm').click()
    await expect
      .poll(async () => {
        const read = await apiGetOrNull<{ deleted?: boolean }>(
          organizer,
          `/api/teams/${team.slug}/routes/${route.slug}`
        )
        return read === null || read.deleted === true
      })
      .toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([undefined, undefined])
    expect((await getRoute(organizer, team.slug, routes.road.slug)).deleted).toBe(false)
  })

  test('« Proposer 3 parcours » starts from the place at the distance chosen, facing the wind; the proposal kept becomes a route with no form, « Garder ce parcours dans la banque » keeps it', async ({
    context,
    page,
    isMobile,
  }) => {
    const { admin, team, organizer } = await menuTeam('générateur')
    const place = await startPlaceOf(admin, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { practice: 'GRAVEL' },
    })
    await stubDepartureWeather(page, 'OK')
    await stubElevation(page)
    const routerRequests = await stubRouter(page)
    const bodies = await stubGenerator(page)
    await stubRetouch(page, NO_VARIANT)
    const deletes: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'DELETE') deletes.push(new URL(r.url()).pathname)
    })
    await openSheet(page, context, organizer, team.slug, ride)
    await hydrated(page.getByTestId('sheet-answer-0-other'))

    await page.getByTestId('sheet-answer-0-other').click()
    await chip(page, 'sheet-panel-distance-60').click()
    await expect(page.getByTestId('sheet-panel-face-wind')).toBeChecked()
    await expect(panel(page).getByText('Partir face au vent (ouest)')).toBeVisible()
    const generate = page.getByTestId('sheet-panel-generate')
    await expect(generate).toContainText(/Proposer 3 parcours de 60\skm/)
    await generate.click()

    await page.getByRole('button', { name: 'Générer', exact: true }).click()
    await expect(page.getByTestId('generated-route-card')).toHaveCount(3)
    // On a phone they are below the form: « Générer » brings them on screen (WEB-250)
    if (isMobile) await expect(page.getByTestId('generated-route-card').first()).toBeInViewport()
    expect(bodies).toHaveLength(1)
    expect(bodies[0].distanceKm).toBe(60)
    expect(bodies[0].type).toBe('GRAVEL')
    expect(bodies[0].start?.lat).toBeCloseTo(START_LAT, 3)
    expect(bodies[0].start?.lng).toBeCloseTo(START_LON, 3)
    expect(bodies[0].end).toBeUndefined()
    // The stubbed forecast blows from the west: facing the wind is starting toward it
    expect(bodies[0].bearing).toBe('W')

    const created = waitRouteCreated(page, team.slug)
    await page.getByRole('button', { name: 'Utiliser ce parcours' }).first().click()
    const response = await created
    const route = (await response.json()) as RouteDto
    // Points and no file: never a GPX made by the site (BILL-10), and no form
    const body = response.request().postDataBuffer()?.toString('latin1') ?? ''
    expect(body).toContain('"points"')
    expect(body).not.toContain('name="gpxFile"')
    await expect(panel(page)).toBeHidden()
    await expect(page.getByRole('dialog', { name: 'Créer un parcours' })).toHaveCount(0)
    expect(route.name).toBe(`${ride.name} – ${first}`)
    expect(route.surfaceType).toBe('GRAVEL')
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)
    expect(routerRequests).toHaveLength(0)

    // Taken off the group: nothing is asked while the removal is not saved (WEB-264)
    await page.getByTestId('sheet-route-0-remove').click()
    await expect(page.getByTestId('sheet-answer-0-other')).toBeVisible()
    await expect(page.getByTestId('sheet-release-dialog')).toHaveCount(0)

    // Without facing the wind, no bearing
    await expect(page.getByTestId('sheet-answer-0-other')).toBeVisible()
    await page.getByTestId('sheet-answer-0-other').click()
    await chip(page, 'sheet-panel-distance-60').click()
    await page.getByTestId('sheet-panel-face-wind').uncheck()
    await page.getByTestId('sheet-panel-generate').click()
    await page.getByRole('button', { name: 'Générer', exact: true }).click()
    await expect(page.getByTestId('generated-route-card')).toHaveCount(3)
    expect(bodies).toHaveLength(2)
    expect(bodies[1].bearing).toBeUndefined()

    // The generator closes first, then the panel
    await page.getByRole('button', { name: 'Retour', exact: true }).click()
    await expect(page.getByTestId('generated-route-card')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
    // Back to what it was: a change of the title is the one thing to publish
    await main(page).getByRole('textbox', { name: 'Titre de la sortie' }).fill(`${ride.name} bis`)
    // The removal is published, then « Garder ce parcours ? » is asked: kept in the bank, on no group
    await save(page, team.slug, ride.slug)
    const question = page.getByTestId('sheet-release-dialog')
    await expect(question).toBeVisible()
    await page.getByTestId('sheet-release-dialog-cancel').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.every((g) => g.routeSlug === undefined)).toBe(true)
    expect(deletes.filter((d) => d.includes(route.slug))).toHaveLength(0)
    expect((await getRoute(organizer, team.slug, route.slug)).deleted).toBe(false)
  })
})

test.describe('answers in place', () => {
  test('« Une variante plus courte du parcours de … »: nothing asked at mounting, a chip sends one retouch, « Utiliser cette variante » creates the route and shows where it comes from, the original stays', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('variante')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride, first, second } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.road.slug },
    })
    const before = await getRoute(organizer, team.slug, routes.road.slug)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const routerRequests = await stubRouter(page)
    const retouch = await stubRetouch(page, {
      ...RESIZE_OFFER,
      originalDistanceM: 12_000,
      minDistanceKm: 5,
      minChangeKm: 1,
    })
    await openSheet(page, context, organizer, team.slug, ride)

    const card = page.getByTestId('sheet-answer-1-variant-0')
    await expect(card).toBeVisible()
    await expect(card).toContainText(`Une variante plus courte du parcours de ${first}`)
    // The offer is read, nothing is proposed before a chip is chosen
    expect(retouch.gets.some((p) => p.endsWith(`/routes/${routes.road.slug}/retouch`))).toBe(true)
    expect(retouch.posts).toHaveLength(0)

    await hydrated(page.getByTestId('sheet-answer-1-variant-0-5'))
    await chip(page, 'sheet-answer-1-variant-0-5').click()
    const proposal = page.getByTestId('sheet-answer-1-variant-proposal')
    await expect(proposal).toBeVisible()
    expect(retouch.posts).toHaveLength(1)
    expect(retouch.posts[0].targetDistanceKm).toBe(5)
    await expect(proposal).toContainText(/Proposition : .+ → .+/)
    await expect(proposal).toContainText(/en commun/)

    const created = waitRouteCreated(page, team.slug)
    await page.getByTestId('sheet-answer-1-variant-use').click()
    const route = (await (await created).json()) as RouteDto
    expect(route.name).toBe(`${ride.name} – ${second}`)
    const block = page.getByTestId('sheet-block-1')
    await expect(block).toContainText(route.name)
    await expect(page.getByRole('dialog', { name: 'Créer un parcours' })).toHaveCount(0)
    await expect(page.getByTestId('sheet-route-1-lineage')).toContainText(
      new RegExp(`Variante du parcours de ${first}, .+ en commun`)
    )
    expect(routerRequests).toHaveLength(0)
    // Still one retouch, seen over the whole scenario
    expect(retouch.posts).toHaveLength(1)

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[0].routeSlug).toBe(routes.road.slug)
    expect(saved.groups[1].routeSlug).toBe(route.slug)
    // The original is untouched
    const after = await getRoute(organizer, team.slug, routes.road.slug)
    expect(after.name).toBe(before.name)
    expect(after.distance).toBe(before.distance)
  })
  test('what the server says survives a reload (API-246): the variant keeps « Variante du parcours de … », and a route made for the ride still asks « Garder ce parcours ? » once removed', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('filiation')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.road.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRouter(page)
    await stubRetouch(page, {
      ...RESIZE_OFFER,
      originalDistanceM: 12_000,
      minDistanceKm: 5,
      minChangeKm: 1,
    })
    await openSheet(page, context, organizer, team.slug, ride)

    await hydrated(page.getByTestId('sheet-answer-1-variant-0-5'))
    await chip(page, 'sheet-answer-1-variant-0-5').click()
    const created = waitRouteCreated(page, team.slug)
    await page.getByTestId('sheet-answer-1-variant-use').click()
    const route = (await (await created).json()) as RouteDto
    await expect(page.getByTestId('sheet-route-1-lineage')).toBeVisible()
    await save(page, team.slug, ride.slug)

    // Reloaded: nothing is kept in the tab any more, the server tells both facts
    await page.reload()
    await hydrated(page.getByTestId('sheet-add-group'))
    await expect(page.getByTestId('sheet-route-1-lineage')).toContainText(
      new RegExp(`Variante du parcours de ${first}, .+ en commun`)
    )
    const read = await getRoute(organizer, team.slug, route.slug)
    expect(read.derivedFrom?.slug).toBe(routes.road.slug)
    expect(read.createdForRideId).toBe(ride.id)

    // Taken off the group and saved: the route made for this ride is asked about
    await page.getByTestId('sheet-route-1-remove').click()
    await save(page, team.slug, ride.slug)
    const question = page.getByTestId('sheet-release-dialog')
    await expect(question).toBeVisible()
    await expect(question).toContainText(route.name)
    await page.getByTestId('sheet-release-dialog-cancel').click()
    await expect(question).toBeHidden()
    expect((await getRoute(organizer, team.slug, route.slug)).deleted).toBe(false)
  })
})

test.describe('the stuck bar of the sheet (WEB-336)', () => {
  test('the calendar stays open when its time, low on the screen, takes the focus', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('barre calendrier')
    const { ride } = await menuRide(organizer, team.slug, {})
    await openSheet(page, context, organizer, team.slug, ride)

    // The field placed so that the calendar's last line stands just above the bar: there, the room
    // the page keeps for the bar scrolled it away, and the calendar closed with its field
    const field = main(page).getByRole('button', { name: 'Départ' })
    await field.evaluate((el) =>
      window.scrollBy(0, el.getBoundingClientRect().bottom - (window.innerHeight - 400))
    )
    const y = () => page.evaluate(() => Math.round(window.scrollY))
    await field.click()
    const calendar = page.getByRole('dialog').filter({ has: page.getByRole('table') })
    const hour = calendar.getByRole('spinbutton').first()
    await expect(hour).toBeInViewport()
    const before = await y()
    await hour.evaluate((el: HTMLElement) => el.focus())
    await expect(hour).toBeFocused()
    // The scroll came a frame after the focus, and the closing after it
    await page.waitForTimeout(400)
    expect(await y(), 'the page did not move').toBe(before)
    await expect(calendar).toBeVisible()
  })
})
