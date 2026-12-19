import type { Page } from '@playwright/test'
import type { PlaceDetailDto, PlaceRequest, RouteDto } from '../src/api/dto'
import { apiGetOrNull, apiPost, type AuthResponse } from './support/api'
import { signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { stubMoveEnd } from './support/moveEnd'
import {
  RESIZE_OFFER,
  menuTeam,
  startPlaceOf,
  stubGenerator,
  stubRetouch,
} from './support/rideRouteMenu'
import {
  fetchTrip,
  getRoute,
  newRoute,
  newTrip,
  stubBasemap,
  tripPath,
  windingTrack,
} from './support/routes'
import { hydrated, toasts } from './support/ui'

/**
 * A stage's route, chosen or made in the panel of the ride sheet (ledger WEB-362, plan
 * docs/plans/archive/2026-12-19-feuille-de-voyage.md §6.1) : from where the stage leaves to its finish, named
 * after the trip and the stage, marked as made for the trip (API-301). The generator and the retouch are
 * answered by the page (the e2e engine has no graph); the lists, the creations and the saves are the
 * backend's own.
 */

test.setTimeout(120_000)

const TRACK = windingTrack(120)
const [START_LAT, START_LON] = TRACK[0]
const [END_LAT, END_LON] = TRACK[TRACK.length - 1]

/** A finish of the team; `dLat` degrees north of the track's end (about 111 m per 0.001). */
const finishAt = (admin: AuthResponse, teamSlug: string, label: string, dLat = 0) =>
  apiPost<PlaceDetailDto>(admin, `/api/teams/${teamSlug}/places`, {
    name: unique(label),
    address: '2 rue du Café, Chartres',
    startPlace: false,
    endPlace: true,
    geometry: { type: 'Point', coordinates: [END_LON, END_LAT + dLat] },
  } satisfies PlaceRequest)

const NO_RETOUCH = {
  ...RESIZE_OFFER,
  available: false,
  unavailableReason: 'UNSUPPORTED',
} as const

const stageBlock = (page: Page, number: number) => page.getByTestId(`trip-stage-${number - 1}`)
const panelOf = (page: Page, stageName: string) =>
  page.getByRole('dialog', { name: `Parcours de ${stageName}` })

async function openSheet(page: Page, teamSlug: string, tripSlug: string) {
  await stubBasemap(page)
  await page.goto(`${tripPath(teamSlug, tripSlug)}/modifier`)
  await hydrated(page.getByRole('main').getByRole('button', { name: 'Ajouter une étape' }))
}

const publish = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: 'Publier les modifications' }).click()

const saved = (page: Page) =>
  expect(toasts(page).filter({ hasText: 'Voyage mis à jour avec succès' })).toBeVisible()

const waitRouteCreated = (page: Page, teamSlug: string) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/routes`
  )

test('the panel offers the routes leaving from where the previous stage ends, and gives the one chosen', async ({
  context,
  page,
}) => {
  const { admin, team, organizer } = await menuTeam('étape')
  const middle = await finishAt(admin, team.slug, 'Gîte étape')
  const here = await newRoute(
    organizer,
    team.slug,
    unique('Depuis le gîte'),
    windingTrack(120).map(([lat, lon, ele]) => [
      lat + END_LAT - START_LAT,
      lon + END_LON - START_LON,
      ele,
    ])
  )
  const elsewhere = await newRoute(organizer, team.slug, unique('D’ailleurs'), TRACK)
  const [one, two] = [unique('Jour un'), unique('Jour deux')]
  const trip = await newTrip(organizer, team.slug, unique('Voyage'), [
    { name: one, endPlaceId: middle.id },
    { name: two },
  ])
  await stubRetouch(page, NO_RETOUCH)
  await signIn(context, organizer)
  await openSheet(page, team.slug, trip.slug)

  await stageBlock(page, 2)
    .getByRole('button', { name: /^Choisir un parcours/ })
    .click()
  const panel = panelOf(page, two)
  await expect(panel.getByTestId('sheet-panel-context')).toContainText(middle.name)
  await expect(panel).toContainText("partent près du départ de l'étape")
  await expect(panel.getByTestId(`sheet-panel-row-${here.slug}`)).toBeVisible()
  await expect(panel.getByTestId(`sheet-panel-row-${elsewhere.slug}`)).toHaveCount(0)
  await panel.getByTestId(`sheet-panel-use-${here.slug}`).click()
  await expect(panel).toBeHidden()
  await expect(stageBlock(page, 2)).toContainText(here.name)
  // The button that opened it is gone: the focus is on the one that took its place
  await expect(stageBlock(page, 2).getByRole('button', { name: /^Changer de/ })).toBeFocused()

  await publish(page)
  await saved(page)
  const after = (await fetchTrip(organizer, team.slug, trip.slug))!
  expect(after.stages.map((stage) => stage.route?.slug)).toEqual([undefined, here.slug])
  // A route of the library is not made for the trip
  expect((await getRoute(organizer, team.slug, here.slug)).createdForTripId).toBeUndefined()
})

test('the generator goes from the start to the finish of the stage; its route is made for the trip, and asked about once taken off', async ({
  context,
  page,
}) => {
  const { admin, team, organizer } = await menuTeam('générer étape')
  const start = await startPlaceOf(admin, team.slug)
  const finish = await finishAt(admin, team.slug, 'Auberge')
  const stageName = unique('Jour un')
  const trip = await newTrip(organizer, team.slug, unique('Voyage généré'), [
    { name: stageName, startPlaceId: start.id, endPlaceId: finish.id },
  ])
  await stubRetouch(page, NO_RETOUCH)
  const bodies = await stubGenerator(page)
  await signIn(context, organizer)
  await openSheet(page, team.slug, trip.slug)

  const block = stageBlock(page, 1)
  await block.getByRole('button', { name: /^Choisir un parcours/ }).click()
  const panel = panelOf(page, stageName)
  await expect(panel.getByTestId('sheet-panel-context')).toContainText(
    `${start.name} vers ${finish.name}`
  )
  await panel.getByTestId('sheet-panel-generate').click()
  await page.getByRole('button', { name: 'Générer', exact: true }).click()
  await expect(page.getByTestId('generated-route-card')).toHaveCount(3)
  expect(bodies[0].start?.lat).toBeCloseTo(START_LAT, 3)
  expect(bodies[0].end?.lat).toBeCloseTo(END_LAT, 3)

  const created = waitRouteCreated(page, team.slug)
  await page.getByRole('button', { name: 'Utiliser ce parcours' }).first().click()
  const route = (await (await created).json()) as RouteDto
  expect(route.name).toBe(`${trip.name} – ${stageName}`)
  await expect(block).toContainText(route.name)
  await publish(page)
  await saved(page)
  expect((await getRoute(organizer, team.slug, route.slug)).createdForTripId).toBe(trip.id)

  // Taken off: asked once the removal is saved, before the page leaves
  await openSheet(page, team.slug, trip.slug)
  await page.getByTestId('stage-route-0-remove').click()
  const question = page.getByTestId('sheet-release-dialog')
  await expect(question).toHaveCount(0)
  await publish(page)
  await expect(question).toContainText('a été créé pour ce voyage')
  expect((await fetchTrip(organizer, team.slug, trip.slug))!.stages[0].route).toBeUndefined()
  await page.getByTestId('sheet-release-dialog-confirm').click()
  await expect(page).toHaveURL(new RegExp(`${tripPath(team.slug, trip.slug)}$`))
  const gone = await apiGetOrNull<{ deleted?: boolean }>(
    organizer,
    `/api/teams/${team.slug}/routes/${route.slug}`
  )
  expect(gone === null || gone.deleted).toBeTruthy()
})

test('a stage whose route ends away from its finish is realigned by a proposal, the original untouched', async ({
  context,
  page,
}) => {
  const { admin, team, organizer } = await menuTeam('recaler étape')
  const far = await finishAt(admin, team.slug, 'Gîte au nord', 0.02)
  const original = await newRoute(organizer, team.slug, unique('Trop courte'), TRACK)
  const trip = await newTrip(organizer, team.slug, unique('Voyage à recaler'), [
    { name: unique('Jour un'), endPlaceId: far.id, routeSlug: original.slug },
  ])
  const retouch = await stubMoveEnd(page, { end: [END_LON, END_LAT + 0.02] })
  await signIn(context, organizer)
  await openSheet(page, team.slug, trip.slug)

  await expect(page.getByTestId('sheet-route-0-finish')).toContainText(
    new RegExp(`^Finit à .+ de l'arrivée, ${far.name}$`)
  )
  // Nothing is asked on its own
  expect(retouch.posts).toHaveLength(0)
  await page.getByTestId('sheet-route-0-realign').click()
  await expect(page.getByTestId('sheet-route-0-finish-proposal')).toContainText('Proposition')
  expect(retouch.posts[0].body.end).toEqual({ placeId: far.id })
  await page.getByTestId('sheet-route-0-finish-accept').click()
  const created = waitRouteCreated(page, team.slug)
  await page.getByRole('button', { name: 'Utiliser cette proposition' }).click()
  const route = (await (await created).json()) as RouteDto
  await expect(stageBlock(page, 1)).toContainText(route.name)
  await expect(page.getByTestId('sheet-route-0-finish')).toHaveText(
    `Finit à l'arrivée, ${far.name}`
  )
  await publish(page)
  await saved(page)
  expect((await fetchTrip(organizer, team.slug, trip.slug))!.stages[0].route?.slug).toBe(route.slug)
  expect((await getRoute(organizer, team.slug, original.slug)).distance).toBeCloseTo(
    original.distance,
    0
  )
})
