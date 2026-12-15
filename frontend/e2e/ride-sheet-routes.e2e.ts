import type { BrowserContext, Locator, Page } from '@playwright/test'
import type { PlaceDetailDto, PlaceRequest, RideDto, RouteDto, Visibility } from '../src/api/dto'
import { apiGetOrNull, apiPost, type AuthResponse } from './support/api'
import { signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide } from './support/rides'
import {
  RESIZE_OFFER,
  START_LAT,
  START_LON,
  editRidePath,
  menuRide,
  menuTeam,
  startPlaceOf,
  stubDepartureWeather,
  stubRetouch,
} from './support/rideRouteMenu'
import {
  coordinatesOf,
  getRoute,
  gpxOf,
  newRoute,
  stubBasemap,
  stubElevation,
  stubRouter,
  windingTrack,
} from './support/routes'
import { hydrated, watchToasts } from './support/ui'

/**
 * What the ride sheet's route panel learnt on 2026-12-12 (ledger WEB-260): a copy made by the sheet
 * takes the sheet's visibility, the pencil of a block copies a route that may serve elsewhere,
 * « Tracer sur la carte » starts on the ride's start and « Finir à l'arrivée » ends on its finish,
 * « Garder ce parcours ? » when a creation is left before its draft exists, and « Faire une
 * variante » on a block's route; on 2026-12-14, « Finir à l'arrivée » in the fullscreen editor's
 * « Plus d'actions » on a finger.
 *
 * The router and the retouch engine are billed or absent from the e2e stack: both are answered by
 * the page (stubRouter, stubRetouch), as in ride-sheet.e2e.ts. The copies, the creations and the
 * usages are the backend's own.
 */

test.setTimeout(120_000)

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

/** « Publier les modifications » on a published ride: waits for the PUT. */
async function save(page: Page, teamSlug: string, rideSlug: string) {
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides/${rideSlug}`
  )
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

/** A Mantine chip: its radio is hidden, the label beside it takes the click. */
const chip = (page: Page, testId: string) =>
  page.getByTestId(testId).locator('xpath=following-sibling::label')

/** A retouch offer no one can use: no variant is offered anywhere. */
const NO_VARIANT = { ...RESIZE_OFFER, available: false, unavailableReason: 'UNSUPPORTED' } as const

/** A retouch offer that proposes a 5 km and a 10 km variant of a 12 km route. */
const VARIANT_OFFER = {
  ...RESIZE_OFFER,
  originalDistanceM: 12_000,
  minDistanceKm: 5,
  minChangeKm: 1,
} as const

/** Records the reads of a route's usages and the duplications the page sends. */
function watchRouteCalls(page: Page) {
  const calls = { usages: [] as string[], duplicates: [] as string[] }
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (r.method() === 'GET' && path.endsWith('/usages')) calls.usages.push(path)
    if (r.method() === 'POST' && path.endsWith('/duplicate')) calls.duplicates.push(path)
  })
  return calls
}

/** The route edit dialog (`EditRouteModal`), opened over the sheet. */
const editDialog = (page: Page) => page.getByRole('dialog', { name: 'Modifier le parcours' })

/** Closes the route edit dialog, nothing changed in it. */
async function closeEditDialog(page: Page) {
  const dialog = editDialog(page)
  await dialog.getByRole('button', { name: 'Fermer la fenêtre' }).click()
  await expect(dialog).toBeHidden()
}

/** Whether a route is gone (deleted, or unreadable any more). */
const routeGone = async (who: AuthResponse, teamSlug: string, routeSlug: string) => {
  const read = await apiGetOrNull<{ deleted?: boolean }>(
    who,
    `/api/teams/${teamSlug}/routes/${routeSlug}`
  )
  return read === null || read.deleted === true
}

/** A finish place of the team, about 2.2 km north of the start place. */
const FINISH_LAT = START_LAT + 0.02
const finishPlaceOf = (admin: AuthResponse, teamSlug: string) =>
  apiPost<PlaceDetailDto>(admin, `/api/teams/${teamSlug}/places`, {
    name: unique('Place d’arrivée'),
    address: '2 rue du Bourg, Chartres',
    startPlace: false,
    endPlace: true,
    geometry: { type: 'Point', coordinates: [START_LON, FINISH_LAT] },
  } satisfies PlaceRequest)

/**
 * Accessible name of the n-th control point of the planner: « Point 2 sur 3 », the start and the
 * finish told in words (gpx-planner.e2e.ts).
 */
const markerName = (n: number, total: number) =>
  new RegExp(`^(?:(?:Départ|Arrivée), p|P)oint ${n} sur ${total}$`)

test.describe('the pencil of a block (WEB-260)', () => {
  for (const [rideVisibility, copyVisibility] of [
    ['PUBLIC', 'PUBLIC_UNLISTED'],
    ['TEAM', 'TEAM'],
  ] as const satisfies ReadonlyArray<readonly [Visibility, Visibility]>) {
    test(`a public route of the library is never edited in place: « Modifier une copie ? », the copy of a ${rideVisibility} ride is ${copyVisibility}, named after the ride and given to the block; its pencil then edits it in place`, async ({
      context,
      page,
    }) => {
      const { admin, team, organizer } = await menuTeam(`copie ${rideVisibility}`)
      const place = await startPlaceOf(admin, team.slug)
      const source = await newRoute(
        organizer,
        team.slug,
        unique('Route publique'),
        windingTrack(120),
        { visibility: 'PUBLIC' }
      )
      const { ride, first } = await menuRide(organizer, team.slug, {
        ride: { startPlaceId: place.id, visibility: rideVisibility },
        first: { routeSlug: source.slug },
      })
      await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
      await stubRetouch(page, NO_VARIANT)
      const calls = watchRouteCalls(page)
      await openSheet(page, context, organizer, team.slug, ride)
      const shownToasts = await watchToasts(page)

      const block = page.getByTestId('sheet-block-0')
      await expect(block).toContainText(source.name)
      // The engine offers nothing: no dead « Faire une variante » beside « Changer »
      await expect(page.getByTestId('sheet-route-0-change')).toBeVisible()
      await expect(page.getByTestId('sheet-route-0-variant')).toHaveCount(0)

      // A route of the library: the copy is asked at once, without reading its usages
      const pencil = page.getByTestId('sheet-route-0-edit')
      await hydrated(pencil)
      await pencil.click()
      const question = page.getByTestId('sheet-edit-copy-dialog')
      await expect(question).toBeVisible()
      await expect(page.getByText('Modifier une copie ?')).toBeVisible()
      await expect(question).toContainText(`« ${source.name} » est un parcours de la banque`)
      expect(calls.usages).toHaveLength(0)

      // « Annuler » changes nothing
      await page.getByTestId('sheet-edit-copy-dialog-cancel').click()
      await expect(question).toBeHidden()
      await expect(editDialog(page)).toHaveCount(0)
      await expect(block).toContainText(source.name)
      expect(calls.duplicates).toHaveLength(0)

      // « Modifier une copie »: the copy takes the sheet's visibility, never the source's PUBLIC
      await pencil.click()
      const duplicated = page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' &&
          new URL(r.url()).pathname === `/api/teams/${team.slug}/routes/${source.slug}/duplicate`
      )
      await page.getByTestId('sheet-edit-copy-dialog-confirm').click()
      const response = await duplicated
      expect(response.ok()).toBe(true)
      expect(response.request().postDataJSON()).toMatchObject({ visibility: copyVisibility })
      const copy = (await response.json()) as RouteDto
      expect(copy.slug).not.toBe(source.slug)
      expect(copy.visibility).toBe(copyVisibility)
      expect(copy.name).toBe(`${ride.name} – ${first}`)

      // The copy opens in its edit dialog, and is the block's route now
      await expect(editDialog(page)).toBeVisible()
      await expect(editDialog(page).getByRole('textbox', { name: 'Nom du parcours' })).toHaveValue(
        copy.name
      )
      await closeEditDialog(page)
      await expect(block).toContainText(copy.name)
      await expect(block).not.toContainText(source.name)
      // The toast went with the copy; it may be gone by now
      expect(
        (await shownToasts()).some((text) => text.includes(`Parcours « ${copy.name} » créé pour`))
      ).toBe(true)

      // Made for this ride and used nowhere else: its pencil reads its usages, then edits it in place
      await pencil.click()
      await expect(editDialog(page)).toBeVisible()
      await expect(question).toBeHidden()
      expect(calls.usages).toEqual([`/api/teams/${team.slug}/routes/${copy.slug}/usages`])
      expect(calls.duplicates).toHaveLength(1)
      await closeEditDialog(page)

      await save(page, team.slug, ride.slug)
      const saved = await readRide(organizer, team.slug, ride.slug)
      expect(saved.groups[0].routeSlug).toBe(copy.slug)
      const read = await getRoute(organizer, team.slug, copy.slug)
      expect(read.visibility).toBe(copyVisibility)
      expect(read.createdForRideId).toBe(ride.id)
      // The original is untouched
      const original = await getRoute(organizer, team.slug, source.slug)
      expect(original.visibility).toBe('PUBLIC')
      expect(original.name).toBe(source.name)
    })
  }

  test('a route made for the ride that another ride now uses: its usages are read at the click, and the pencil copies it', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('copie usages')
    const place = await startPlaceOf(admin, team.slug)
    const made = await newRoute(
      organizer,
      team.slug,
      unique('Faite pour la sortie'),
      windingTrack(120)
    )
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id, createdRouteSlugs: [made.slug] },
      first: { routeSlug: made.slug },
    })
    expect((await getRoute(organizer, team.slug, made.slug)).createdForRideId).toBe(ride.id)
    // Another ride rides it too
    await newRide(organizer, team.slug, unique('Autre sortie'), {
      groups: [{ name: unique('Groupe ailleurs'), routeSlug: made.slug }],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    const calls = watchRouteCalls(page)
    await openSheet(page, context, organizer, team.slug, ride)

    const pencil = page.getByTestId('sheet-route-0-edit')
    await hydrated(pencil)
    await pencil.click()
    await expect(page.getByTestId('sheet-edit-copy-dialog')).toBeVisible()
    expect(calls.usages).toEqual([`/api/teams/${team.slug}/routes/${made.slug}/usages`])
    await expect(editDialog(page)).toHaveCount(0)
    await page.getByTestId('sheet-edit-copy-dialog-cancel').click()
    await expect(page.getByTestId('sheet-edit-copy-dialog')).toBeHidden()
    await expect(page.getByTestId('sheet-block-0')).toContainText(made.name)
    expect(calls.duplicates).toHaveLength(0)
  })
})

test.describe('drawing a route on the map (WEB-260)', () => {
  /** Opens « Tracer sur la carte » for group 0 from the panel: returns the drawing dialog. */
  async function openDraw(page: Page, groupName: string) {
    const other = page.getByTestId('sheet-answer-0-other')
    await hydrated(other)
    await other.click()
    await page.getByTestId('sheet-panel-draw').click()
    const dialog = page.getByRole('dialog', { name: `Tracer le parcours de ${groupName}` })
    await expect(dialog).toBeVisible()
    return dialog
  }

  /** The planner's map in the drawing dialog: on a finger, in its fullscreen editor, opened here. */
  async function drawingSurface(page: Page, dialog: Locator, isMobile: boolean) {
    if (!isMobile) return dialog
    // The start is already placed: the still preview offers to change the track, not to begin one
    const draw = dialog.getByRole('button', { name: /^(Tracer le parcours|Modifier le tracé)$/ })
    await hydrated(draw)
    await draw.click()
    const editor = page
      .getByRole('dialog')
      .filter({ has: page.locator('canvas.maplibregl-canvas') })
      .filter({ hasNot: page.getByTestId('sheet-draw-use') })
    await expect(editor).toBeVisible()
    return editor
  }

  test('« Tracer sur la carte » opens on the ride’s start, placed as the first point; « Finir à l’arrivée » adds the finish at the end, and the route made runs from the start to the finish', async ({
    context,
    page,
    isMobile,
  }) => {
    const { admin, team, organizer } = await menuTeam('tracé')
    const start = await startPlaceOf(admin, team.slug)
    const finish = await finishPlaceOf(admin, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: start.id, endPlaceId: finish.id },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    await stubElevation(page)
    const router = await stubRouter(page)
    await openSheet(page, context, organizer, team.slug, ride)

    const dialog = await openDraw(page, first)
    const toFinish = dialog.getByTestId('sheet-draw-finish')
    const use = dialog.getByTestId('sheet-draw-use')
    // Offered for a ride that does not come back, idle before the first leg
    await expect(toFinish).toBeVisible()
    await expect(toFinish).toBeDisabled()
    await expect(use).toBeDisabled()

    const surface = await drawingSurface(page, dialog, isMobile)
    // The start is already there: one point, and nothing asked of the router
    await expect(surface.getByRole('button', { name: markerName(1, 1) })).toBeVisible()
    expect(router).toHaveLength(0)

    // One click: the first leg leaves from the ride's start
    const canvas = surface.locator('canvas.maplibregl-canvas').first()
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    // On a finger the editor must cover the drawing window: a click that cannot reach its map fails here
    await canvas.click({
      position: { x: box.width / 2 + 60, y: box.height / 2 + 40 },
      timeout: 15_000,
    })
    await expect(surface.getByRole('button', { name: markerName(2, 2) })).toBeVisible()
    await expect.poll(() => router.length).toBe(1)
    expect(router[0].from.lat).toBeCloseTo(START_LAT, 4)
    expect(router[0].from.lng).toBeCloseTo(START_LON, 4)

    // On a finger the button is at the foot of the dialog, under the editor: leave it first
    if (isMobile) {
      await surface.getByRole('button', { name: 'Terminer' }).click()
      await expect(surface).toBeHidden()
    }
    await expect(toFinish).toBeEnabled()
    await toFinish.click()
    // Routed like a click, from the last point to the finish
    await expect.poll(() => router.length).toBe(2)
    expect(router[1].to.lat).toBeCloseTo(FINISH_LAT, 4)
    expect(router[1].to.lng).toBeCloseTo(START_LON, 4)
    expect(router[1].from.lat).toBeCloseTo(router[0].to.lat, 6)
    await expect(use).toBeEnabled()

    const created = waitRouteCreated(page, team.slug)
    await use.click()
    const route = (await (await created).json()) as RouteDto
    expect(route.name).toBe(`${ride.name} – ${first}`)
    await expect(dialog).toBeHidden()
    await expect(page.getByTestId('sheet-route-panel')).toBeHidden()
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)

    const line = coordinatesOf(await getRoute(organizer, team.slug, route.slug))
    const [startLon, startLat] = line[0]
    const [endLon, endLat] = line.at(-1) as number[]
    expect(startLat).toBeCloseTo(START_LAT, 3)
    expect(startLon).toBeCloseTo(START_LON, 3)
    expect(endLat).toBeCloseTo(FINISH_LAT, 3)
    expect(endLon).toBeCloseTo(START_LON, 3)
  })

  test('on a finger, « Plus d’actions » of the fullscreen editor offers « Finir à l’arrivée »: the finish is added without leaving the editor', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'the fullscreen editor is the finger’s; on a mouse the footer is in sight')
    const { admin, team, organizer } = await menuTeam('tracé menu')
    const start = await startPlaceOf(admin, team.slug)
    const finish = await finishPlaceOf(admin, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: start.id, endPlaceId: finish.id },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    await stubElevation(page)
    const router = await stubRouter(page)
    await openSheet(page, context, organizer, team.slug, ride)

    const dialog = await openDraw(page, first)
    const surface = await drawingSurface(page, dialog, true)
    const more = surface.getByRole('button', { name: "Plus d'actions" })
    const toFinish = page.getByTestId('sheet-draw-finish-menu')

    // Idle before the first leg, as the footer's button
    await more.click()
    await expect(toFinish).toBeVisible()
    await expect(toFinish).toBeDisabled()
    // Closed by its own button: Escape would also reach the editor's dialog
    await more.click()
    await expect(toFinish).toBeHidden()
    await expect(surface).toBeVisible()

    const canvas = surface.locator('canvas.maplibregl-canvas').first()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    await canvas.click({
      position: { x: box.width / 2 + 60, y: box.height / 2 + 40 },
      timeout: 15_000,
    })
    await expect(surface.getByRole('button', { name: markerName(2, 2) })).toBeVisible()
    await expect.poll(() => router.length).toBe(1)

    await more.click()
    await expect(toFinish).toBeEnabled()
    await toFinish.click()
    // Routed like a click, from the last point to the finish, and the editor stays open
    await expect.poll(() => router.length).toBe(2)
    expect(router[1].to.lat).toBeCloseTo(FINISH_LAT, 4)
    expect(router[1].to.lng).toBeCloseTo(START_LON, 4)
    await expect(surface.getByRole('button', { name: markerName(3, 3) })).toBeVisible()

    await surface.getByRole('button', { name: 'Terminer' }).click()
    await expect(surface).toBeHidden()
    const created = waitRouteCreated(page, team.slug)
    await dialog.getByTestId('sheet-draw-use').click()
    const route = (await (await created).json()) as RouteDto
    const [endLon, endLat] = coordinatesOf(await getRoute(organizer, team.slug, route.slug)).at(
      -1
    ) as number[]
    expect(endLat).toBeCloseTo(FINISH_LAT, 3)
    expect(endLon).toBeCloseTo(START_LON, 3)
  })

  test('a loop has no « Finir à l’arrivée »: the start is placed, the planner’s own « Retour au départ » closes it', async ({
    context,
    page,
    isMobile,
  }) => {
    const { admin, team, organizer } = await menuTeam('tracé boucle')
    const start = await startPlaceOf(admin, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: start.id },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    await stubElevation(page)
    const router = await stubRouter(page)
    await openSheet(page, context, organizer, team.slug, ride)

    const dialog = await openDraw(page, first)
    await expect(dialog.getByTestId('sheet-draw-use')).toBeDisabled()
    await expect(dialog.getByTestId('sheet-draw-finish')).toHaveCount(0)
    const surface = await drawingSurface(page, dialog, isMobile)
    await expect(surface.getByRole('button', { name: markerName(1, 1) })).toBeVisible()
    // Its map takes the clicks (on a finger, the editor is not under the drawing window)
    // (off the centre, where the start's marker sits)
    const canvas = surface.locator('canvas.maplibregl-canvas').first()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    await canvas.click({
      trial: true,
      position: { x: box.width / 2 + 60, y: box.height / 2 + 40 },
      timeout: 15_000,
    })
    expect(router).toHaveLength(0)
    // Nor in the editor's « Plus d'actions » on a finger: « Retour au départ » is the gesture there
    if (isMobile) {
      await surface.getByRole('button', { name: "Plus d'actions" }).click()
      await expect(page.getByRole('menuitem', { name: 'Retour au départ' })).toBeVisible()
      await expect(page.getByTestId('sheet-draw-finish-menu')).toHaveCount(0)
    }
  })
})

test.describe('leaving a creation before its draft exists (WEB-260)', () => {
  test('« Fermer » asks « Garder ce parcours ? » for the route made here, « Le supprimer » deletes it, and no ride is created', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('départ avant brouillon')
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)
    const ridePosts: string[] = []
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname
      if (r.method() === 'POST' && path === `/api/teams/${team.slug}/rides`) ridePosts.push(path)
    })

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    const other = page.getByTestId('sheet-answer-0-other')
    await expect(other).toBeVisible()
    await hydrated(other)

    // A route made here, from a file, before the ride has a name (so before any draft)
    await other.click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByTestId('sheet-panel-import').click()
    const created = waitRouteCreated(page, team.slug)
    await (
      await chooser
    ).setFiles({
      name: 'avant-brouillon.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(unique('Trace sans brouillon'), windingTrack(80))),
    })
    const route = (await (await created).json()) as RouteDto
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)

    // Leaving by the site's own « Fermer »: « Quitter sans enregistrer ? » first when it applies
    await page.getByTestId('sheet-close').click()
    const leaveGuard = page.getByTestId('leave-guard')
    const question = page.getByTestId('sheet-release-dialog')
    await expect(leaveGuard.or(question)).toBeVisible()
    if (await leaveGuard.isVisible()) {
      await page.getByTestId('leave-guard-confirm').click()
    }
    await expect(question).toBeVisible()
    await expect(page.getByText('Garder ce parcours ?')).toBeVisible()
    await expect(question).toContainText(`« ${route.name} »`)
    // The page waits for the answer
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/nouvelle`))

    await page.getByTestId('sheet-release-dialog-confirm').click()
    await expect(page).not.toHaveURL(/\/sorties\/nouvelle/)
    await expect.poll(() => routeGone(organizer, team.slug, route.slug)).toBe(true)
    // No draft was created under the question
    expect(ridePosts).toHaveLength(0)
  })

  test('« Garder ce parcours dans la banque » keeps it, and the page still goes', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('départ en gardant')
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await stubRetouch(page, NO_VARIANT)

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    const other = page.getByTestId('sheet-answer-0-other')
    await expect(other).toBeVisible()
    await hydrated(other)
    await other.click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByTestId('sheet-panel-import').click()
    const created = waitRouteCreated(page, team.slug)
    await (
      await chooser
    ).setFiles({
      name: 'gardee.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(unique('Trace gardée'), windingTrack(80))),
    })
    const route = (await (await created).json()) as RouteDto
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)

    await page.getByTestId('sheet-close').click()
    const leaveGuard = page.getByTestId('leave-guard')
    const question = page.getByTestId('sheet-release-dialog')
    await expect(leaveGuard.or(question)).toBeVisible()
    if (await leaveGuard.isVisible()) {
      await page.getByTestId('leave-guard-confirm').click()
    }
    await expect(question).toContainText(`« ${route.name} »`)
    await page.getByTestId('sheet-release-dialog-cancel').click()
    await expect(page).not.toHaveURL(/\/sorties\/nouvelle/)
    expect((await getRoute(organizer, team.slug, route.slug)).deleted).toBe(false)
  })
})

test.describe('« Faire une variante » on a block’s route (WEB-260)', () => {
  test('« Pour quel groupe ? » lists the block’s groups then those without a route; the answer opens in the block, « Fermer » closes it; « Utiliser cette variante » gives the variant to that group alone', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('variante de bloc')
    const place = await startPlaceOf(admin, team.slug)
    const road = await newRoute(organizer, team.slug, unique('Route du coin'), windingTrack(120), {
      surfaceType: 'ROAD',
    })
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const ride = await newRide(organizer, team.slug, unique('Sortie à variante'), {
      startPlaceId: place.id,
      groups: [{ name: a, routeSlug: road.slug }, { name: b, routeSlug: road.slug }, { name: c }],
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const routerRequests = await stubRouter(page)
    const retouch = await stubRetouch(page, VARIANT_OFFER)
    await openSheet(page, context, organizer, team.slug, ride)

    const block = page.getByTestId('sheet-block-0')
    await expect(block).toContainText(a)
    await expect(block).toContainText(b)
    const variant = page.getByTestId('sheet-route-0-variant')
    await expect(variant).toHaveText('Faire une variante')
    await hydrated(variant)
    // The offer is read, nothing is proposed yet
    expect(retouch.gets.some((p) => p.endsWith(`/routes/${road.slug}/retouch`))).toBe(true)
    expect(retouch.posts).toHaveLength(0)

    // Always asked: the block's groups, then the one without a route
    await variant.click()
    await expect(page.getByText('Pour quel groupe ?')).toBeVisible()
    await expect(page.getByTestId('sheet-route-0-variant-target-0')).toHaveText(a)
    await expect(page.getByTestId('sheet-route-0-variant-target-1')).toHaveText(b)
    await expect(page.getByTestId('sheet-route-0-variant-target-2')).toHaveText(
      `${c}, sans parcours`
    )
    await page.getByTestId('sheet-route-0-variant-target-2').click()
    const forC = page.getByTestId('sheet-route-0-variant-for-2')
    await expect(forC).toBeVisible()
    await expect(forC).toContainText(`Variante de « ${road.name} » pour ${c}`)
    await page.getByTestId('sheet-route-0-variant-close').click()
    await expect(forC).toHaveCount(0)
    expect(retouch.posts).toHaveLength(0)

    // For B: one retouch at the chip, then the variant is B's alone
    await variant.click()
    await page.getByTestId('sheet-route-0-variant-target-1').click()
    const forB = page.getByTestId('sheet-route-0-variant-for-1')
    await expect(forB).toContainText(`Variante de « ${road.name} » pour ${b}`)
    await hydrated(page.getByTestId('sheet-route-0-variant-for-1-5'))
    await chip(page, 'sheet-route-0-variant-for-1-5').click()
    await expect(page.getByTestId('sheet-route-0-variant-proposal')).toBeVisible()
    expect(retouch.posts).toHaveLength(1)
    expect(retouch.posts[0].targetDistanceKm).toBe(5)

    const created = waitRouteCreated(page, team.slug)
    await page.getByTestId('sheet-route-0-variant-use').click()
    const route = (await (await created).json()) as RouteDto
    expect(route.name).toBe(`${ride.name} – ${b}`)
    await expect(page.getByRole('dialog', { name: 'Créer un parcours' })).toHaveCount(0)
    // B leaves the block for its variant; A keeps the road route
    await expect(page.getByTestId('sheet-block-0')).toContainText(a)
    await expect(page.getByTestId('sheet-block-0')).not.toContainText(b)
    await expect(page.getByTestId('sheet-block-1')).toContainText(b)
    await expect(page.getByTestId('sheet-block-1')).toContainText(route.name)
    await expect(page.getByTestId('sheet-route-1-lineage')).toContainText(
      new RegExp(`Variante du parcours de ${a}, .+ en commun`)
    )
    await expect(page.getByTestId('sheet-route-0-variant-proposal')).toHaveCount(0)
    expect(routerRequests).toHaveLength(0)
    expect(retouch.posts).toHaveLength(1)

    await save(page, team.slug, ride.slug)
    const saved = await readRide(organizer, team.slug, ride.slug)
    const byName = new Map(saved.groups.map((g) => [g.name, g.routeSlug]))
    expect(byName.get(a)).toBe(road.slug)
    expect(byName.get(b)).toBe(route.slug)
    expect(byName.get(c)).toBeUndefined()
    expect((await getRoute(organizer, team.slug, route.slug)).derivedFrom?.slug).toBe(road.slug)
    // The original is untouched
    expect((await getRoute(organizer, team.slug, road.slug)).distance).toBe(road.distance)
  })
})
