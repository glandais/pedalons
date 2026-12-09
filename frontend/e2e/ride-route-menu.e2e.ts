import type { Page, Request } from '@playwright/test'
import type { RideDto, RouteDto, RouteRequest } from '../src/api/dto'
import { expectOk, withApi } from './support/api'
import { markdownMedia, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { groupCard, readRide, ridePath } from './support/rides'
import {
  MOVE_END_OFFER,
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
import { hydrated } from './support/ui'

// Written against the previous ride form, kept by this browser until it goes (docs/LEDGER_*.md WEB-256)
test.use({ previousRideForm: true })

/**
 * The ride form's route menu (ledger WEB-232 lot B, plan docs/plans/2026-11-29-sortie-choix-du-parcours.md
 * §4 and §10): « Sélectionner / Changer de parcours » and what hides behind its chevron, one test
 * per entry, then the quota, and the forecast, the gap notice and the practice around it.
 *
 * Every test edits a ride its organizer created through the API (a start place, two groups): the
 * place is then already in the form, and the picker's presets are known. The e2e engine has no
 * graph and the stack has no forecast: the generator, the retouch and the forecast are stubbed
 * (route-generator.e2e.ts, route-retouch.e2e.ts); the picker and the lists are the backend's own.
 */

test.setTimeout(120_000)

const main = (page: Page) => page.getByRole('main')
const picker = (page: Page) => page.getByTestId('route-picker')

/** The path and query of the GETs of the team's route list (not the bulk, not a single route). */
const isRouteList = (request: Request, teamSlug: string) =>
  request.method() === 'GET' && new URL(request.url()).pathname === `/api/teams/${teamSlug}/routes`

/** Opens the form on `ride`, signed in as its organizer, once the menus are hydrated. */
async function openForm(
  page: Page,
  context: Parameters<typeof signIn>[0],
  organizer: Parameters<typeof signIn>[1],
  teamSlug: string,
  ride: RideDto
) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await page.goto(editRidePath(teamSlug, ride.slug))
  const button = page.getByTestId('group-route-menu-0')
  await expect(button).toBeVisible()
  await hydrated(button)
}

/** The ride's form saved as it is: waits for the PUT. */
async function save(page: Page, teamSlug: string, rideSlug: string) {
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides/${rideSlug}`
  )
  await main(page).getByRole('button', { name: 'Enregistrer' }).click()
  expect((await saved).ok()).toBe(true)
}

/**
 * Opens a route menu's chevron, again until its menu shows: the cards above it (a group's route,
 * its gap notice) can still be settling, and a click during that shift lands beside the chevron.
 */
const openMore = async (page: Page, testId: string) => {
  await expect(async () => {
    await page.getByTestId(`${testId}-more`).click()
    await expect(page.getByTestId(`${testId}-item-select`)).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 15_000 })
}

test.describe('the ride form route menu', () => {
  test('« Sélectionner » opens the picker preset from the group and the place; lifting a chip widens the list; « Choisir » puts the route under the group', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('sélection')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { practice: 'GRAVEL' },
    })
    // A forecast with no wind sector: two chips, near and surface
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openForm(page, context, organizer, team.slug, ride)

    const first = page.waitForRequest((r) => isRouteList(r, team.slug))
    await page.getByTestId('group-route-menu-0').click()
    const asked = new URL((await first).url()).searchParams
    expect(asked.getAll('surfaceType').sort()).toEqual(['GRAVEL', 'MIXED'])
    expect(asked.get('sortBy')).toBe('LAST_USED')
    expect(asked.get('view')).toBe('COMPACT')
    // On the place itself by default (WEB-242)
    expect(asked.get('nearRadius')).toBe('300')
    expect(Number(asked.get('nearLat'))).toBeCloseTo(START_LAT, 3)
    expect(Number(asked.get('nearLon'))).toBeCloseTo(START_LON, 3)

    const dialog = picker(page)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByTestId('route-picker-chip-near')).toContainText(
      'À moins de 300 m du départ'
    )
    await expect(dialog.getByTestId('route-picker-chip-surface')).toContainText('Gravel ou mixte')
    await expect(dialog.getByTestId('route-picker-chip-wind')).toHaveCount(0)
    const card = (route: RouteDto) =>
      dialog.locator(`[data-testid="route-picker-card"][data-route-slug="${route.slug}"]`)
    await expect(card(routes.gravel)).toBeVisible()
    await expect(card(routes.mixed)).toBeVisible()
    await expect(card(routes.road)).toHaveCount(0)
    await expect(card(routes.far)).toHaveCount(0)

    // Lifting the surface chip: the same list without surfaceType, the road route joins
    const widened = page.waitForRequest(
      (r) => isRouteList(r, team.slug) && !new URL(r.url()).searchParams.has('surfaceType')
    )
    await dialog.getByRole('button', { name: /Retirer le filtre : Gravel ou mixte/ }).click()
    await widened
    await expect(dialog.getByTestId('route-picker-chip-surface')).toHaveCount(0)
    await expect(card(routes.road)).toBeVisible()
    await expect(card(routes.far)).toHaveCount(0)

    await card(routes.gravel).getByRole('button', { name: 'Choisir' }).click()
    await expect(dialog).toBeHidden()
    await expect(main(page).getByText(routes.gravel.name).first()).toBeVisible()
    // The route starts on the place, but the winding track runs east and ends ~5.9 km away while
    // the ride, with no finish place, is a loop: the notice speaks of the return only
    const gap = page.getByTestId('route-gap-notice')
    await expect(gap).toHaveCount(1)
    await expect(gap).toContainText('Ce parcours revient à')
    await expect(gap).not.toContainText('part à')

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[0].routeSlug).toBe(routes.gravel.slug)
    expect(saved.groups[1].routeSlug).toBeUndefined()
    expect(saved.groups[0].practice).toBe('GRAVEL')
  })

  test('« Générer un parcours » starts from the place with the group practice, and the chosen proposal is saved on the group', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the planner of the form is the mouse's inline map")
    const { admin, team, organizer } = await menuTeam('génération')
    const place = await startPlaceOf(admin, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { practice: 'GRAVEL' },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubElevation(page)
    const routerRequests = await stubRouter(page)
    const bodies = await stubGenerator(page)
    await openForm(page, context, organizer, team.slug, ride)

    await openMore(page, 'group-route-menu-0')
    const generate = page.getByTestId('group-route-menu-0-item-generate')
    await expect(generate).toBeEnabled()
    await generate.click()

    await expect(page.getByRole('radio', { name: 'Gravel', exact: true })).toBeChecked()
    await page.getByRole('button', { name: 'Générer', exact: true }).click()
    await expect(page.getByTestId('generated-route-card')).toHaveCount(3)
    expect(bodies).toHaveLength(1)
    expect(bodies[0].type).toBe('GRAVEL')
    expect(bodies[0].start?.lat).toBeCloseTo(START_LAT, 3)
    expect(bodies[0].start?.lng).toBeCloseTo(START_LON, 3)
    // No end place: a loop
    expect(bodies[0].end).toBeUndefined()

    await page.getByRole('button', { name: 'Utiliser ce parcours' }).first().click()
    const modal = page.getByRole('dialog', { name: 'Créer un parcours' })
    await expect(modal).toBeVisible()
    await expect(modal.locator('canvas.maplibregl-canvas').first()).toBeVisible()
    await expect(modal.getByRole('textbox', { name: 'Nom du parcours' })).toHaveValue(
      /Parcours généré de/
    )
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes`
    )
    await modal.getByRole('button', { name: 'Créer le parcours' }).click()
    const route = (await (await created).json()) as RouteDto
    await expect(modal).toBeHidden()
    await expect(main(page).getByText(route.name).first()).toBeVisible()

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[0].routeSlug).toBe(route.slug)
    expect((await getRoute(organizer, team.slug, route.slug)).surfaceType).toBe('GRAVEL')
    // The proposal is loaded as it is: no routing provider was called
    expect(routerRequests).toHaveLength(0)
  })

  test('« Importer un GPX » creates the route from the file at once, and it is the group’s', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('import')
    const place = await startPlaceOf(admin, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      second: { practice: 'GRAVEL' },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openForm(page, context, organizer, team.slug, ride)

    await openMore(page, 'group-route-menu-1')
    // The file dialog opens from the menu itself, and no creation form follows (WEB-237)
    const chooser = page.waitForEvent('filechooser')
    await page.getByTestId('group-route-menu-1-item-import').click()
    const routeName = unique('Boucle importée')
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes`
    )
    await (
      await chooser
    ).setFiles({
      name: 'importe.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(routeName, windingTrack(80))),
    })
    const route = (await (await created).json()) as RouteDto
    // Named after the file's track
    expect(route.name).toBe(routeName)
    await expect(page.getByRole('dialog', { name: 'Créer un parcours' })).toHaveCount(0)
    await expect(main(page).getByText(routeName).first()).toBeVisible()

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[1].routeSlug).toBe(route.slug)
    expect(saved.groups[0].routeSlug).toBeUndefined()
    // The group's practice presets the surface of the route it creates
    expect(route.surfaceType).toBe('GRAVEL')
  })

  test('« Tracer sur la carte » opens the planner on the group’s profile and the drawn route is the group’s', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'drawn on the inline map of a mouse')
    const { admin, team, organizer } = await menuTeam('tracé')
    const place = await startPlaceOf(admin, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { practice: 'MTB' },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubElevation(page)
    const routerRequests = await stubRouter(page)
    await openForm(page, context, organizer, team.slug, ride)

    await openMore(page, 'group-route-menu-0')
    await page.getByTestId('group-route-menu-0-item-draw').click()
    const modal = page.getByRole('dialog', { name: 'Créer un parcours' })
    const canvas = modal.locator('canvas.maplibregl-canvas').first()
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    await canvas.click({ position: { x: box.width / 2 - 80, y: box.height / 2 } })
    await expect(modal.getByText('1 point', { exact: true })).toBeVisible()
    await canvas.click({ position: { x: box.width / 2 + 80, y: box.height / 2 } })
    await expect(modal.getByText('2 points', { exact: true })).toBeVisible()
    expect(routerRequests).toHaveLength(1)
    // MTB practice: the planner's profile, without writing the device's memory
    expect(routerRequests[0].profile).toBe('MTB')

    const routeName = unique('Tracé à la souris')
    await modal.getByRole('textbox', { name: 'Nom du parcours' }).fill(routeName)
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes`
    )
    await modal.getByRole('button', { name: 'Créer le parcours' }).click()
    const route = (await (await created).json()) as RouteDto
    await expect(modal).toBeHidden()
    await expect(main(page).getByText(routeName).first()).toBeVisible()

    await save(page, team.slug, ride.slug)
    expect((await readRide(organizer, team.slug, ride.slug)).groups[0].routeSlug).toBe(route.slug)
    expect(route.surfaceType).toBe('MTB')
  })

  test('a chosen route opens in a new tab, and edited in a dialog it shows its new name in the form', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('voir modifier')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.gravel.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openForm(page, context, organizer, team.slug, ride)
    await expect(main(page).getByText(routes.gravel.name).first()).toBeVisible()
    // Only the group that has a route offers them (WEB-238)
    await expect(page.getByTestId('group-route-1-view')).toHaveCount(0)

    const view = page.getByTestId('group-route-0-view')
    await expect(view).toHaveAttribute('target', '_blank')
    expect(await view.getAttribute('href')).toMatch(new RegExp(`/${routes.gravel.slug}$`))

    await page.getByTestId('group-route-0-edit').click()
    const dialog = page.getByRole('dialog', { name: 'Modifier le parcours' })
    const name = dialog.getByRole('textbox', { name: 'Nom du parcours' })
    await expect(name).toHaveValue(routes.gravel.name)
    const renamed = unique('Boucle renommée')
    await name.fill(renamed)
    const updated = page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes/${routes.gravel.slug}`
    )
    await dialog.getByRole('button', { name: 'Enregistrer' }).click()
    expect((await updated).ok()).toBe(true)
    await expect(dialog).toBeHidden()
    // The form below reads the route again: the new name, without reloading the page
    await expect(main(page).getByText(renamed).first()).toBeVisible()
    expect((await getRoute(organizer, team.slug, routes.gravel.slug)).name).toBe(renamed)

    // The ride still holds the route by its slug
    await save(page, team.slug, ride.slug)
    expect((await readRide(organizer, team.slug, ride.slug)).groups[0].routeSlug).toBe(
      routes.gravel.slug
    )
  })

  test('« Recaler l’arrivée » moves the group route’s finish onto the ride’s, replacing its track', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the planner of the form is the mouse's inline map")
    const { admin, team, organizer } = await menuTeam('recaler')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    // No finish place: a loop, the winding track ends ~5.9 km from the start
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.gravel.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubElevation(page)
    const routerRequests = await stubRouter(page)
    const retouch = await stubRetouch(page, MOVE_END_OFFER())
    await openForm(page, context, organizer, team.slug, ride)

    const realign = page.getByTestId('group-route-0-realign')
    await expect(realign).toBeEnabled()
    await realign.click()
    const retouchDialog = page.getByRole('dialog', {
      name: `Retoucher « ${routes.gravel.name} »`,
    })
    await expect(retouchDialog).toBeVisible()
    // No distance tab; the ride's place is asked at once
    await expect(retouchDialog.getByText('Ajuster la distance')).toHaveCount(0)
    await expect(page.getByTestId('retouched-route-card')).toHaveCount(3)
    expect(retouch.posts).toHaveLength(1)
    expect(retouch.posts[0].end).toEqual({ placeId: place.id })

    // The organiser may edit the route: its track is replaced, the ride keeps it by its slug
    await retouchDialog.getByRole('button', { name: 'Remplacer le tracé' }).click()
    const edit = page.getByRole('dialog', { name: 'Modifier le parcours' })
    await expect(edit).toBeVisible()
    await expect(edit.locator('canvas.maplibregl-canvas').first()).toBeVisible()
    const updated = page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes/${routes.gravel.slug}`
    )
    await edit.getByRole('button', { name: 'Enregistrer' }).click()
    expect((await updated).ok()).toBe(true)
    await expect(edit).toBeHidden()
    expect(routerRequests).toHaveLength(0)

    await save(page, team.slug, ride.slug)
    expect((await readRide(organizer, team.slug, ride.slug)).groups[0].routeSlug).toBe(
      routes.gravel.slug
    )
  })

  test('« Recaler l’arrivée » is greyed with the reason while the route is being analysed', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('recaler grisé')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.gravel.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, { available: false, operations: [], unavailableReason: 'NOT_READY' })
    await openForm(page, context, organizer, team.slug, ride)

    await expect(page.getByTestId('group-route-0-realign')).toBeDisabled()
    await expect(page.getByTestId('group-route-0-realign-reason')).toContainText(
      "le parcours est en cours d'analyse"
    )
  })

  test('« Même parcours que » gives the second group the first one’s route', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('même parcours')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.gravel.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openForm(page, context, organizer, team.slug, ride)
    // The first group's preview, once: the second has none yet
    await expect(main(page).getByText(routes.gravel.name).first()).toBeVisible()

    await openMore(page, 'group-route-menu-1')
    await page.getByTestId('group-route-menu-1-item-same-0').click()
    // The same preview under both groups
    await expect(main(page).getByText(routes.gravel.name).nth(1)).toBeVisible()

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[0].routeSlug).toBe(routes.gravel.slug)
    expect(saved.groups[1].routeSlug).toBe(routes.gravel.slug)
  })

  test('« Dérivé de » reads the first group’s offer once, and keeps its route untouched', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the planner of the form is the mouse's inline map")
    const { admin, team, organizer } = await menuTeam('dérivé')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const before = await getRoute(organizer, team.slug, routes.gravel.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { routeSlug: routes.gravel.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubElevation(page)
    const routerRequests = await stubRouter(page)
    const retouch = await stubRetouch(page)
    await openForm(page, context, organizer, team.slug, ride)
    await expect(main(page).getByText(routes.gravel.name).first()).toBeVisible()
    // The gap notice's « Recaler l'arrivée » asks the first group's offer (the loop ends ~5.9 km
    // away, WEB-242); the menu reads the same cached answer instead of asking again
    // — an offer without MOVE_END: greyed, with why
    await expect(page.getByTestId('group-route-0-realign-reason')).toContainText(
      "ne sait pas déplacer l'arrivée"
    )
    expect(retouch.gets).toHaveLength(1)

    await openMore(page, 'group-route-menu-1')
    const derive = page.getByTestId('group-route-menu-1-item-derive-0')
    // Named after the group whose route it derives (mockup: « Rapide, à une autre distance »)
    await expect(derive).toContainText(`${first}, à une autre distance`)
    expect(retouch.gets).toHaveLength(1)
    expect(retouch.gets[0]).toContain(`/routes/${routes.gravel.slug}/retouch`)
    await derive.click()

    const retouchDialog = page.getByRole('dialog', {
      name: `Retoucher « ${routes.gravel.name} »`,
    })
    await expect(retouchDialog).toBeVisible()
    // The distance on the app's slider, and no finish to move (WEB-242)
    await expect(retouchDialog.getByText("Déplacer l'arrivée")).toHaveCount(0)
    await expect(retouchDialog.getByTestId('retouch-distance-value')).toHaveText('5,9 km')
    await retouchDialog.getByTestId('retouch-distance-minus').click()
    await expect(retouchDialog.getByTestId('retouch-distance-value')).toHaveText('4,9 km')
    await retouchDialog.getByRole('button', { name: 'Proposer' }).click()
    await expect(page.getByTestId('retouched-route-card')).toHaveCount(3)
    expect(retouch.posts).toHaveLength(1)
    expect(retouch.posts[0].targetDistanceKm).toBe(4.9)
    // The original never changes: no « Remplacer le tracé »
    await expect(retouchDialog.getByRole('button', { name: 'Remplacer le tracé' })).toHaveCount(0)
    await retouchDialog.getByRole('button', { name: "Ouvrir dans l'éditeur" }).click()

    const modal = page.getByRole('dialog', { name: 'Créer un parcours' })
    await expect(modal).toBeVisible()
    await expect(modal.getByRole('textbox', { name: 'Nom du parcours' })).toHaveValue(
      `${routes.gravel.name} (retouché)`
    )
    await expect(modal.locator('canvas.maplibregl-canvas').first()).toBeVisible()
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes`
    )
    await modal.getByRole('button', { name: 'Créer le parcours' }).click()
    const route = (await (await created).json()) as RouteDto
    await expect(modal).toBeHidden()
    expect(route.slug).not.toBe(routes.gravel.slug)
    expect(routerRequests).toHaveLength(0)

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[0].routeSlug).toBe(routes.gravel.slug)
    expect(saved.groups[1].routeSlug).toBe(route.slug)
    const after = await getRoute(organizer, team.slug, routes.gravel.slug)
    expect(after.name).toBe(before.name)
    expect(after.distance).toBe(before.distance)
  })

  test('a team whose month is used up sees « Générer » and « Tracer » closed with the reason, « Importer » open', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('quota')
    expect(team.tier).toBe('FREE')
    for (let i = 1; i <= 20; i++) {
      await withApi(organizer, async (api) =>
        expectOk(
          await api.post(`/api/teams/${team.slug}/routes`, {
            multipart: {
              route: {
                name: 'route.json',
                mimeType: 'application/json',
                // Points and no file: a drawn track, what the planner quota counts (planner-quota.e2e.ts)
                buffer: Buffer.from(
                  JSON.stringify({
                    name: `Tracé ${i}`,
                    media: markdownMedia(),
                    surfaceType: 'ROAD',
                    visibility: 'TEAM',
                    points: [
                      { lng: 6.1294, lat: 45.8992 },
                      { lng: 6.1354, lat: 45.9012 },
                    ],
                  } satisfies RouteRequest)
                ),
              },
            },
          })
        )
      )
    }
    const place = await startPlaceOf(admin, team.slug)
    const { ride } = await menuRide(organizer, team.slug, { ride: { startPlaceId: place.id } })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openForm(page, context, organizer, team.slug, ride)

    await openMore(page, 'group-route-menu-0')
    const generate = page.getByTestId('group-route-menu-0-item-generate')
    const draw = page.getByTestId('group-route-menu-0-item-draw')
    await expect(generate).toBeDisabled()
    await expect(draw).toBeDisabled()
    await expect(generate).toContainText(/Les 20 tracés du mois de l.équipe sont utilisés/)
    await expect(page.getByTestId('group-route-menu-0-item-import')).toBeEnabled()
  })

  test('the forecast at the place, the practice badge on both pages and the gap notice', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('météo')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride, second } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      // The route starts about 1.1 km from the place: beyond the 100 m of the notice
      first: { routeSlug: routes.offset.slug },
    })
    const asks = await stubDepartureWeather(page, 'OK')
    await openForm(page, context, organizer, team.slug, ride)

    // The forecast: « Au départ », the place's point, the credit
    const weather = page.getByTestId('ride-form-weather')
    await expect(weather).toHaveAttribute('data-state', 'ready')
    await expect(weather).toHaveAttribute('data-status', 'OK')
    await expect(weather).toContainText('Au départ')
    await expect(weather.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
    expect(asks.length).toBeGreaterThan(0)
    expect(asks[0].lat).toBeCloseTo(START_LAT, 3)
    expect(asks[0].lon).toBeCloseTo(START_LON, 3)
    expect(new Date(asks[0].at).toISOString()).toBe(new Date(ride.dateTime).toISOString())

    // The gap, on the first group's route (non blocking: « Vous pouvez enregistrer quand même »)
    const gap = page.getByTestId('route-gap-notice').first()
    await expect(gap).toBeVisible()
    await expect(gap).toContainText('du lieu de départ de la sortie')
    await expect(gap).toContainText('Vous pouvez enregistrer quand même')

    // The second group is MTB: the picker presets its surface, and the forecast's wind
    const practice = page.getByTestId('group-practice-1')
    await practice.click()
    await page.getByRole('option', { name: 'VTT', exact: true }).click()
    const asked = page.waitForRequest((r) => isRouteList(r, team.slug))
    await page.getByTestId('group-route-menu-1').click()
    const params = new URL((await asked).url()).searchParams
    expect(params.getAll('surfaceType')).toEqual(['MTB'])
    expect(params.get('windDirection')).toBe('WEST')
    await expect(picker(page).getByTestId('route-picker-chip-wind')).toContainText(
      "Retour vent de dos (vent d'ouest)"
    )
    await page.keyboard.press('Escape')
    await expect(picker(page)).toBeHidden()

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups[1].practice).toBe('MTB')
    expect(saved.groups[0].practice).toBeUndefined()

    // The badge: on the group's card of the ride page, and on the group's page; never on the other
    await page.goto(ridePath(team.slug, ride.slug))
    await expect(page.getByTestId('ride-groups')).toBeVisible()
    const badge = groupCard(page, second).getByTestId('practice-badge')
    await expect(badge).toHaveText('VTT')
    await expect(badge).toHaveAttribute('data-practice', 'MTB')
    await expect(page.getByTestId('practice-badge')).toHaveCount(1)
    await page.goto(`${ridePath(team.slug, ride.slug)}/groupes/${saved.groups[1].id}`)
    const groupBadge = page.getByTestId('practice-badge')
    await expect(groupBadge).toHaveText('VTT')
    await expect(groupBadge).toHaveAttribute('data-practice', 'MTB')
  })
})
