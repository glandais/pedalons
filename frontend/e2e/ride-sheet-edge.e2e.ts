import type { BrowserContext, Page, Request } from '@playwright/test'
import type { RideDto, RouteDto } from '../src/api/dto'
import { apiPut } from './support/api'
import { signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide, rideRequest } from './support/rides'
import {
  editRidePath,
  menuTeam,
  pickerRoutes,
  startPlaceOf,
  stubDepartureWeather,
} from './support/rideRouteMenu'
import { gpxOf, stubBasemap, windingTrack } from './support/routes'
import { hydrated, watchToasts } from './support/ui'

/**
 * What the other ride sheet specs left uncovered (ledger WEB-277): the arrows that move a group
 * and the group ids that survive a re-blocking, the version conflict on a PUBLISHED ride, the
 * « N groupes sans parcours » line, and the sheet that is not remounted when the draft gets its
 * address (WEB-266). The sheet is behind the browser flag `pedalons-ride-sheet`.
 */

test.setTimeout(120_000)

const main = (page: Page) => page.getByRole('main')

type Auth = Parameters<typeof signIn>[1]

const isRidePut = (r: Request, teamSlug: string, rideSlug: string) =>
  r.method() === 'PUT' && new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides/${rideSlug}`
const isRidesPost = (r: Request, teamSlug: string) =>
  r.method() === 'POST' && new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides`

async function open(page: Page, context: BrowserContext, organizer: Auth, path: string) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
  await page.goto(path)
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
}

const titleField = (page: Page) => main(page).getByRole('textbox', { name: 'Titre de la sortie' })
const arrow = (page: Page, index: number, direction: 'up' | 'down') =>
  page.locator(`#sheet-group-${index}-move-${direction}`)

const idsByName = (ride: RideDto) => new Map(ride.groups.map((g) => [g.name, g.id]))

test.describe('the arrows that move a group', () => {
  test('a group moves inside its block by one, the ends are disabled, and the group ids survive the save', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('flèches')
    const place = await startPlaceOf(admin, team.slug)
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    const ride = await newRide(organizer, team.slug, unique('Sortie à ordonner'), {
      startPlaceId: place.id,
      groups: [{ name: a }, { name: b }, { name: c }],
    })
    const before = idsByName(await readRide(organizer, team.slug, ride.slug))
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))

    // The first group has nowhere to go up
    await page.getByTestId('sheet-group-0-edit').click()
    await expect(arrow(page, 0, 'up')).toBeDisabled()
    await arrow(page, 0, 'down').click()
    // It is now the second, and its panel followed it
    await expect(page.getByTestId('sheet-group-0')).toContainText(b)
    await expect(page.getByTestId('sheet-group-1')).toContainText(a)
    await expect(page.getByTestId('sheet-group-1-edit')).toHaveAttribute('aria-expanded', 'true')
    await arrow(page, 1, 'down').click()
    await expect(page.getByTestId('sheet-group-2')).toContainText(a)
    // At the bottom: no further down
    await expect(arrow(page, 2, 'down')).toBeDisabled()

    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.name)).toEqual([b, c, a])
    // Moved, not recreated: every group keeps its id (the participants' registrations hang on it)
    const after = idsByName(saved)
    for (const name of [a, b, c]) expect(after.get(name)).toBe(before.get(name))
  })

  test('a lone group takes its whole block across a shared one; the ids survive the re-blocking', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('flèches blocs')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const [a, b, c] = [unique('Alpha'), unique('Bravo'), unique('Charlie')]
    // Alpha and Charlie share the road route: the sheet shows (Alpha, Charlie), then Bravo
    const ride = await newRide(organizer, team.slug, unique('Sortie en blocs'), {
      startPlaceId: place.id,
      groups: [
        { name: a, routeSlug: routes.road.slug },
        { name: b },
        { name: c, routeSlug: routes.road.slug },
      ],
    })
    const before = idsByName(await readRide(organizer, team.slug, ride.slug))
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))
    await expect(page.getByTestId('sheet-block-0')).toContainText(a)
    await expect(page.getByTestId('sheet-block-0')).toContainText(c)
    await expect(page.getByTestId('sheet-block-2')).toContainText(b)

    await page.getByTestId('sheet-group-2-edit').click()
    await arrow(page, 2, 'up').click()
    await expect(page.getByTestId('sheet-block-0')).toContainText(b)
    await expect(page.getByTestId('sheet-block-1')).toContainText(a)
    await expect(page.getByTestId('sheet-block-1')).toContainText(c)

    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    const saved = await readRide(organizer, team.slug, ride.slug)
    expect(saved.groups.map((g) => g.name)).toEqual([b, a, c])
    expect(saved.groups.map((g) => g.routeSlug)).toEqual([
      undefined,
      routes.road.slug,
      routes.road.slug,
    ])
    const after = idsByName(saved)
    for (const name of [a, b, c]) expect(after.get(name)).toBe(before.get(name))
  })
})

test.describe('a published ride changed elsewhere', () => {
  test('« Publier les modifications » on a stale version is refused with a conflict, nothing is overwritten, « Recharger » brings the other version', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('conflit publiée')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie publiée contestée')
    const ride = await newRide(organizer, team.slug, name, { startPlaceId: place.id })
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))
    await expect(titleField(page)).toHaveValue(name)

    await titleField(page).fill(`${name} ici`)
    await titleField(page).blur()
    await expect(page.getByTestId('sheet-footer-state')).toHaveText('Modifications non publiées')

    // Another session saves the ride meanwhile
    const elsewhere = `${name} ailleurs`
    const current = await readRide(organizer, team.slug, ride.slug)
    await apiPut<RideDto>(
      organizer,
      `/api/teams/${team.slug}/rides/${ride.slug}`,
      rideRequest(elsewhere, {
        startPlaceId: place.id,
        expectedVersion: current.version,
        groups: current.groups.map((g) => ({ id: g.id, name: g.name })),
      })
    )

    const refused = page.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await page.getByTestId('sheet-publish').click()
    expect((await refused).status()).toBe(409)
    await expect(page.getByTestId('sheet-footer-conflict')).toBeVisible()
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()
    // Still on the sheet, the other version still the server's
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}/modifier$`))
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(elsewhere)

    // Reloading with something unsaved asks first
    await page.getByTestId('sheet-footer-reload').click()
    await page.getByTestId('sheet-reload-dialog-confirm').click()
    await expect(titleField(page)).toHaveValue(elsewhere)
    await expect(page.getByTestId('sheet-footer-conflict')).toHaveCount(0)
  })
})

test.describe('« N groupes sans parcours »', () => {
  test('the footer counts the named groups with no route and follows a route given to one', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('à venir compté')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const ride = await newRide(organizer, team.slug, unique('Sortie à compter'), {
      startPlaceId: place.id,
      groups: [
        { name: unique('Avec'), routeSlug: routes.road.slug },
        { name: unique('Sans un') },
        { name: unique('Sans deux') },
      ],
    })
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))

    const upcoming = page.getByTestId('sheet-footer-upcoming')
    await expect(upcoming).toHaveText(
      '2 groupes sans parcours : ils afficheront « Parcours à venir ».'
    )
    // « Le même que … » for one of them: one is left
    await page.getByTestId('sheet-answer-1-same-0').click()
    await expect(upcoming).toHaveText('1 groupe sans parcours : il affichera « Parcours à venir ».')
    await page.getByTestId('sheet-answer-2-same-0').click()
    await expect(upcoming).toHaveCount(0)
  })
})

test.describe('the sheet is not remounted when the draft gets its address (WEB-266)', () => {
  test('the ride is named, the import panel opens meanwhile: the draft is created, the panel stays, the route lands on the group', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('sans remontage')
    await open(page, context, organizer, `/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    // A mark on the live DOM node: a remount would drop it
    await page.getByTestId('sheet-add-group').evaluate((el) => (el.dataset.mounted = 'once'))

    const name = unique('Sortie nommée d’abord')
    const created = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/rides`
    )
    await titleField(page).fill(name)
    // No explicit blur: opening the panel leaves the field, which creates the draft
    await page.getByTestId('sheet-answer-0-other').click()
    expect((await created).ok()).toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier$`))
    const slug = new URL(page.url()).pathname.split('/').at(-2) as string

    // The panel is still open, and the very same sheet is on screen
    await expect(page.getByTestId('sheet-panel-import')).toBeVisible()
    await expect(page.getByTestId('sheet-add-group')).toHaveAttribute('data-mounted', 'once')
    await expect(titleField(page)).toHaveValue(name)

    const chooser = page.waitForEvent('filechooser')
    await page.getByTestId('sheet-panel-import').click()
    const madeResponse = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes`
    )
    await (
      await chooser
    ).setFiles({
      name: 'sans-remontage.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(unique('Trace sans remontage'), windingTrack(80))),
    })
    const route = (await (await madeResponse).json()) as RouteDto
    await expect(page.getByTestId('sheet-route-panel')).toBeHidden()
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)
    await expect(page.getByTestId('sheet-add-group')).toHaveAttribute('data-mounted', 'once')
    await expect
      // The save answers once the ride's two thumbnails are drawn: 7 s on a slow stack.
      .poll(async () => (await readRide(organizer, team.slug, slug)).groups[0].routeSlug, {
        timeout: 30_000,
      })
      .toBe(route.slug)
  })
})

test.describe('two tabs on one draft', () => {
  test('the tab left behind is refused, reloads on one confirmation, and saves again from there', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('deux onglets')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie en deux onglets')
    const ride = await newRide(organizer, team.slug, name, {
      startPlaceId: place.id,
      status: 'DRAFT',
    })
    const path = editRidePath(team.slug, ride.slug)
    await open(page, context, organizer, path)
    const other = await context.newPage()
    await stubBasemap(other)
    await stubDepartureWeather(other, 'NOT_YET_AVAILABLE')
    await other.goto(path)
    await expect(other.getByTestId('sheet-add-group')).toBeVisible()
    await hydrated(other.getByTestId('sheet-add-group'))

    const saved = other.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await titleField(other).fill(`${name} autre onglet`)
    expect((await saved).ok()).toBe(true)

    await page.bringToFront()
    const refused = page.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await titleField(page).fill(`${name} premier onglet`)
    expect((await refused).status()).toBe(409)
    await expect(page.getByTestId('sheet-footer-conflict')).toBeVisible()
    // What is typed next is not sent either: the other tab's version stands
    await titleField(page).fill(`${name} encore`)
    await titleField(page).blur()
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(`${name} autre onglet`)

    // « Recharger » asks once: the browser's own question does not come on top of the sheet's
    const asked: string[] = []
    page.on('dialog', (dialog) => {
      asked.push(dialog.type())
      void dialog.accept()
    })
    await page.getByTestId('sheet-footer-reload').click()
    await page.getByTestId('sheet-reload-dialog-confirm').click()
    await expect(titleField(page)).toHaveValue(`${name} autre onglet`)
    expect(asked).toEqual([])
    await hydrated(page.getByTestId('sheet-add-group'))

    const again = page.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await titleField(page).fill(`${name} repris`)
    expect((await again).ok()).toBe(true)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(`${name} repris`)
  })
})

test.describe('a lost connection', () => {
  test('the foot says so and keeps what is typed; « Réessayer » saves it once the network is back', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('hors ligne')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie hors ligne')
    const ride = await newRide(organizer, team.slug, name, {
      startPlaceId: place.id,
      status: 'DRAFT',
    })
    // A fake clock, running: the wait for a retry of its own can be run out at once
    await page.clock.install()
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))
    const state = page.getByTestId('sheet-footer-state')
    const shown = await watchToasts(page)
    let attempts = 0
    page.on('request', (r) => {
      if (isRidePut(r, team.slug, ride.slug)) attempts++
    })

    await context.setOffline(true)
    await titleField(page).fill(`${name} sans réseau`)
    await expect(state).toHaveText('Non enregistré : pas de connexion')
    await expect(titleField(page)).toHaveValue(`${name} sans réseau`)
    expect(attempts).toBe(1)
    // No new try of its own (ledger WEB-268), and no toast on top of the foot
    await page.clock.fastForward(20_000)
    expect(attempts).toBe(1)
    await expect(state).toHaveText('Non enregistré : pas de connexion')
    expect(await shown()).toEqual([])
    // Still offline: trying again changes nothing
    const failed = page.waitForEvent('requestfailed', (r) => isRidePut(r, team.slug, ride.slug))
    await page.getByTestId('sheet-footer-retry').click()
    await failed
    await expect(state).toHaveText('Non enregistré : pas de connexion')
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(name)

    await context.setOffline(false)
    await page.getByTestId('sheet-footer-retry').click()
    await expect(state).toContainText(/^Enregistré à/)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(`${name} sans réseau`)
  })

  test('creating a draft offline: the name left creates nothing and says so; « Réessayer » once back creates one draft', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('création hors ligne')
    await open(page, context, organizer, `/equipes/${team.slug}/sorties/nouvelle?blank=1`)
    // The answers that reach the page: the request sent offline never gets one
    const created: number[] = []
    page.on('response', (r) => {
      if (isRidesPost(r.request(), team.slug)) created.push(r.status())
    })
    const failed = page.waitForEvent('requestfailed', (r) => isRidesPost(r, team.slug))

    const name = unique('Brouillon hors ligne')
    await titleField(page).fill(name)
    // `navigator.onLine` turns false too: the sheet reads it to tell a lost network apart
    await context.setOffline(true)
    await titleField(page).blur()
    await failed
    await expect(page.getByTestId('sheet-footer-state')).toHaveText(
      'Non enregistré : pas de connexion'
    )
    const retry = page.getByTestId('sheet-footer-retry')
    await expect(retry).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/nouvelle`))
    // What was typed stays
    await expect(titleField(page)).toHaveValue(name)

    await context.setOffline(false)
    const made = page.waitForResponse((r) => isRidesPost(r.request(), team.slug))
    await retry.click()
    expect((await made).ok()).toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier$`))
    await expect(page.getByTestId('sheet-footer-state')).toContainText(/^Enregistré à/)
    await expect(retry).toHaveCount(0)
    const slug = new URL(page.url()).pathname.split('/').at(-2) as string
    const draft = await readRide(organizer, team.slug, slug)
    expect(draft.name).toBe(name)
    expect(draft.status).toBe('DRAFT')
    // One creation answered: the attempt made offline never reached the server
    expect(created).toEqual([201])
  })
})

test.describe('the browser’s own question on leaving', () => {
  test('closing the tab asks while a change is not published, and not once it is dropped', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('fermeture')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie à fermer')
    const ride = await newRide(organizer, team.slug, name, { startPlaceId: place.id })
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))
    // A real gesture: without one, browsers do not ask at all
    await titleField(page).click()
    await titleField(page).fill(`${name} bis`)
    await expect(page.getByTestId('sheet-footer-state')).toHaveText('Modifications non publiées')

    const question = page.waitForEvent('dialog')
    await page.close({ runBeforeUnload: true })
    const dialog = await question
    expect(dialog.type()).toBe('beforeunload')
    await dialog.dismiss()
    // Stayed, with what was typed
    await expect(titleField(page)).toHaveValue(`${name} bis`)

    await page.getByTestId('sheet-discard').click()
    await expect(page.getByTestId('sheet-footer-state')).toHaveText('Aucune modification')
    let askedAgain = false
    page.on('dialog', (d) => {
      askedAgain = true
      void d.accept()
    })
    const closed = page.waitForEvent('close')
    await page.close({ runBeforeUnload: true })
    await closed
    expect(askedAgain).toBe(false)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(name)
  })

  test('« Fermer » asks « Quitter sans enregistrer ? »: « Rester » keeps the sheet, « Quitter » leaves without saving', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('quitter')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie à quitter')
    const ride = await newRide(organizer, team.slug, name, { startPlaceId: place.id })
    await open(page, context, organizer, editRidePath(team.slug, ride.slug))
    let puts = 0
    page.on('request', (r) => {
      if (isRidePut(r, team.slug, ride.slug)) puts++
    })

    const edited = `${name} modifiée`
    await titleField(page).fill(edited)
    await titleField(page).blur()
    await expect(page.getByTestId('sheet-footer-state')).toHaveText('Modifications non publiées')

    const guard = page.getByTestId('leave-guard')
    await page.getByTestId('sheet-close').click()
    await expect(guard).toBeVisible()
    await page.getByTestId('leave-guard-cancel').click()
    await expect(guard).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}/modifier$`))
    await expect(titleField(page)).toHaveValue(edited)

    await page.getByTestId('sheet-close').click()
    await expect(guard).toBeVisible()
    await page.getByTestId('leave-guard-confirm').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    await expect(main(page).getByRole('heading', { name, level: 1 })).toBeVisible()
    expect(puts, 'leaving saves nothing').toBe(0)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(name)
  })
})
