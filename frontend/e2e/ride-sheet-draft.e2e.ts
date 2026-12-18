import type { BrowserContext, Page, Request } from '@playwright/test'
import type { RideDto, RouteDto } from '../src/api/dto'
import { apiGetOrNull, apiPut } from './support/api'
import { signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { findRide, groupCard, newRide, readRide, rideRequest } from './support/rides'
import {
  editRidePath,
  menuRide,
  menuTeam,
  startPlaceOf,
  stubDepartureWeather,
} from './support/rideRouteMenu'
import { gpxOf, newRoute, stubBasemap, windingTrack } from './support/routes'
import { hydrated, toasts } from './support/ui'

/**
 * The ride sheet saved as it goes (ledger WEB-253, plan docs/plans/archive/2026-12-01-feuille-de-sortie.md
 * §4.6): a draft created at the first name and saved by itself, « Publier » in one pass, a published ride
 * changed only when asked, the version conflict between two sessions, what the foot says when a
 * change is not saved (an emptied name, ledger WEB-268; a lost connection is in ride-sheet-edge),
 * « Parcours à venir » on a group without a route, and « Garder ce parcours ? » when a draft goes.
 * The sheet is the only ride form since ledger WEB-256 (no flag any more). The ROUTE notification
 * is not tested here.
 */

test.setTimeout(120_000)

const main = (page: Page) => page.getByRole('main')

type Auth = Parameters<typeof signIn>[1]

const isRidesPost = (r: Request, teamSlug: string) =>
  r.method() === 'POST' && new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides`
const isRidePut = (r: Request, teamSlug: string, rideSlug: string) =>
  r.method() === 'PUT' && new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides/${rideSlug}`

/** Counts the writes of the ride the sheet sends, from now on. */
function watchWrites(page: Page, teamSlug: string) {
  const writes = { posts: 0, puts: 0 }
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (r.method() === 'POST' && path === `/api/teams/${teamSlug}/rides`) writes.posts++
    if (r.method() === 'PUT' && path.startsWith(`/api/teams/${teamSlug}/rides/`)) writes.puts++
  })
  return writes
}

async function openNew(page: Page, context: BrowserContext, organizer: Auth, teamSlug: string) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
  await page.goto(`/equipes/${teamSlug}/sorties/nouvelle?blank=1`)
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
}

async function openEdit(
  page: Page,
  context: BrowserContext,
  organizer: Auth,
  teamSlug: string,
  ride: Pick<RideDto, 'slug'>
) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
  await page.goto(editRidePath(teamSlug, ride.slug))
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
}

const titleField = (page: Page) => main(page).getByRole('textbox', { name: 'Titre de la sortie' })
const footerState = (page: Page) => page.getByTestId('sheet-footer-state')

test.describe('a draft saved as it goes', () => {
  test('the first name creates the draft with one POST, the address becomes the ride’s, later changes save without duplicating groups, a reload finds the draft, « Publier » publishes once', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('brouillon')
    await openNew(page, context, organizer, team.slug)
    const writes = watchWrites(page, team.slug)

    // Nothing is created before there is a name
    await expect(footerState(page)).toContainText('dès que la sortie a un nom')
    expect(writes.posts).toBe(0)

    const name = unique('Sortie brouillon')
    const created = page.waitForResponse((r) => isRidesPost(r.request(), team.slug))
    await titleField(page).fill(name)
    await titleField(page).blur()
    expect((await created).ok()).toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier$`))
    const slug = new URL(page.url()).pathname.split('/').at(-2) as string
    await expect(footerState(page)).toContainText(/^Enregistré à \d{2}:\d{2}$/)
    expect(writes.posts).toBe(1)

    const first = await readRide(organizer, team.slug, slug)
    expect(first.status).toBe('DRAFT')
    expect(first.groups).toHaveLength(1)
    const groupId = first.groups[0].id

    // Several saves in a row: the groups are not created again
    const add = page.getByTestId('sheet-add-group')
    await expect(add).toBeVisible()
    await hydrated(add)
    for (const suffix of ['un', 'deux', 'trois']) {
      const put = page.waitForResponse((r) => isRidePut(r.request(), team.slug, slug))
      await titleField(page).fill(`${name} ${suffix}`)
      expect((await put).ok()).toBe(true)
    }
    await add.click()
    const dock = page.getByTestId('sheet-block-1')
    await expect(dock).toBeVisible()
    const added = unique('Les tranquilles')
    const putGroup = page.waitForResponse((r) => isRidePut(r.request(), team.slug, slug))
    await dock.getByRole('textbox', { name: 'Nom du groupe' }).fill(added)
    await page.getByTestId('sheet-group-1-done').click()
    expect((await putGroup).ok()).toBe(true)
    // One more change after the group got its id
    const putAgain = page.waitForResponse((r) => isRidePut(r.request(), team.slug, slug))
    await titleField(page).fill(`${name} quatre`)
    expect((await putAgain).ok()).toBe(true)

    expect(writes.posts).toBe(1)
    const saved = await readRide(organizer, team.slug, slug)
    expect(saved.status).toBe('DRAFT')
    expect(saved.name).toBe(`${name} quatre`)
    expect(saved.groups).toHaveLength(2)
    expect(saved.groups.map((g) => g.name)).toContain(added)
    expect(saved.groups.find((g) => g.name === first.groups[0].name)?.id).toBe(groupId)

    // A reload on the same address finds the draft and its two groups
    await page.reload()
    await expect(page.getByTestId('sheet-add-group')).toBeVisible()
    await expect(titleField(page)).toHaveValue(`${name} quatre`)
    await expect(page.getByTestId('sheet-block-1')).toBeVisible()
    await expect(page.getByTestId('sheet-block-2')).toHaveCount(0)
    await expect(footerState(page)).toHaveText('Brouillon')

    // « Publier »: one PUT, status PUBLISHED, back to the ride's page
    await hydrated(page.getByTestId('sheet-add-group'))
    const putsBefore = writes.puts
    const publishPuts: Request[] = []
    page.on('request', (r) => {
      if (isRidePut(r, team.slug, slug)) publishPuts.push(r)
    })
    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${slug}$`))
    const published = await readRide(organizer, team.slug, slug)
    expect(published.status).toBe('PUBLISHED')
    expect(published.groups).toHaveLength(2)
    expect(publishPuts).toHaveLength(1)
    expect(writes.puts).toBe(putsBefore + 1)
    expect(writes.posts).toBe(1)
  })
})

test.describe('« Publier » before the draft exists', () => {
  test('typing the name and clicking « Publier » at once creates and publishes the ride, and lands on its page', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await menuTeam('publier tout de suite')
    await openNew(page, context, organizer, team.slug)
    const writes = watchWrites(page, team.slug)
    const name = unique('Sortie publiée aussitôt')
    await titleField(page).fill(name)
    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/(?!nouvelle)[^/]+$`))
    expect(new URL(page.url()).pathname).not.toMatch(/\/modifier$/)
    const slug = new URL(page.url()).pathname.split('/').at(-1) as string
    const ride = await readRide(organizer, team.slug, slug)
    expect(ride.status).toBe('PUBLISHED')
    expect(ride.groups).toHaveLength(1)
    expect(writes.posts).toBe(1)
  })
})

test.describe('a published ride', () => {
  test('nothing is sent while editing; « Annuler les modifications » restores; « Publier les modifications » saves once and returns to the ride', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('publiée')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie publiée')
    const ride = await newRide(organizer, team.slug, name, { startPlaceId: place.id })
    // A fake clock, running: the draft's idle timer can be run out at once instead of waited for
    await page.clock.install()
    await openEdit(page, context, organizer, team.slug, ride)
    const writes = watchWrites(page, team.slug)

    await expect(page.getByTestId('sheet-publish')).toHaveText('Publier les modifications')
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()
    await expect(footerState(page)).toHaveText('Aucune modification')

    await titleField(page).fill(`${name} modifiée`)
    await titleField(page).blur()
    await expect(footerState(page)).toHaveText('Modifications non publiées')
    // Well beyond the pause of a draft: its timer would have fired by now
    await page.clock.fastForward(10_000)
    expect(writes.puts).toBe(0)
    expect(writes.posts).toBe(0)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(name)

    // Dropped
    await page.getByTestId('sheet-discard').click()
    await expect(titleField(page)).toHaveValue(name)
    await expect(footerState(page)).toHaveText('Aucune modification')
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()

    // Published
    await titleField(page).fill(`${name} bis`)
    await expect(footerState(page)).toHaveText('Modifications non publiées')
    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${ride.slug}$`))
    expect(writes.puts).toBe(1)
    const after = await readRide(organizer, team.slug, ride.slug)
    expect(after.name).toBe(`${name} bis`)
    expect(after.status).toBe('PUBLISHED')
  })
})

test.describe('two sessions on one ride', () => {
  test('a save made elsewhere makes the next one a 409: the sheet stops and offers « Recharger »', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('conflit')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie en conflit')
    const ride = await newRide(organizer, team.slug, name, {
      startPlaceId: place.id,
      status: 'DRAFT',
    })
    await openEdit(page, context, organizer, team.slug, ride)
    await expect(titleField(page)).toHaveValue(name)

    // The other session (an API caller as the same organizer) saves the ride first
    const elsewhere = `${name} ailleurs`
    const current = await readRide(organizer, team.slug, ride.slug)
    await apiPut<RideDto>(
      organizer,
      `/api/teams/${team.slug}/rides/${ride.slug}`,
      rideRequest(elsewhere, {
        startPlaceId: place.id,
        status: 'DRAFT',
        expectedVersion: current.version,
        groups: current.groups.map((g) => ({ id: g.id, name: g.name })),
      })
    )

    const refused = page.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await titleField(page).fill(`${name} ici`)
    expect((await refused).status()).toBe(409)
    await expect(page.getByTestId('sheet-footer-conflict')).toBeVisible()
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()
    // The other session's version is still the server's
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(elsewhere)

    await page.getByTestId('sheet-footer-reload').click()
    // Something is unsaved: the reload is asked first
    await page.getByTestId('sheet-reload-dialog-confirm').click()
    await expect(page.getByTestId('sheet-add-group')).toBeVisible()
    await expect(titleField(page)).toHaveValue(elsewhere)
    await expect(page.getByTestId('sheet-footer-conflict')).toHaveCount(0)
  })
})

test.describe('what the foot says when nothing is saved', () => {
  test('an emptied name is not saved and the foot names it', async ({ context, page }) => {
    const { admin, team, organizer } = await menuTeam('nom vidé')
    const place = await startPlaceOf(admin, team.slug)
    const name = unique('Sortie sans nom')
    const ride = await newRide(organizer, team.slug, name, {
      startPlaceId: place.id,
      status: 'DRAFT',
    })
    // A fake clock, running: the pause can be run out at once instead of waited for
    await page.clock.install()
    await openEdit(page, context, organizer, team.slug, ride)
    await expect(titleField(page)).toHaveValue(name)
    const writes = watchWrites(page, team.slug)

    await titleField(page).fill('')
    await expect(footerState(page)).toHaveText('Non enregistré : il manque le nom')
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()
    // Well beyond the pause: nothing the form refuses goes out
    await page.clock.fastForward(10_000)
    expect(writes.puts).toBe(0)
    await expect(footerState(page)).toHaveText('Non enregistré : il manque le nom')

    const renamed = `${name} retrouvée`
    const put = page.waitForResponse((r) => isRidePut(r.request(), team.slug, ride.slug))
    await titleField(page).fill(renamed)
    await page.clock.fastForward(3_000)
    expect((await put).ok()).toBe(true)
    await expect(footerState(page)).toContainText(/^Enregistré à \d{2}:\d{2}$/)
    expect(writes.puts).toBe(1)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(renamed)
  })
})

test.describe('« Parcours à venir »', () => {
  test('a published ride to come says « Parcours à venir » on the group without a route and not on the one that has a route', async ({
    page,
    context,
  }) => {
    const { admin, team, organizer } = await menuTeam('à venir')
    const place = await startPlaceOf(admin, team.slug)
    const withRoute = unique('Avec tracé')
    const withoutRoute = unique('Sans tracé')
    const route = await newRoute(organizer, team.slug, unique('Route prête'), windingTrack(80))
    const ride = await newRide(organizer, team.slug, unique('Sortie à venir'), {
      startPlaceId: place.id,
      groups: [{ name: withRoute, routeSlug: route.slug }, { name: withoutRoute }],
    })
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await page.goto(`/equipes/${team.slug}/sorties/${ride.slug}`)
    await expect(page.getByTestId('ride-groups')).toBeVisible()
    const toCome = page.getByTestId('group-route-to-come')
    await expect(page.getByTestId('ride-groups')).toContainText(withoutRoute)
    await expect(groupCard(page, withoutRoute).getByTestId('group-route-to-come')).toContainText(
      'Parcours à venir'
    )
    await expect(groupCard(page, withRoute).getByTestId('group-route-to-come')).toHaveCount(0)
    await expect(toCome).toHaveCount(1)
  })
})

test.describe('deleting a draft', () => {
  test('« Supprimer le brouillon » asks « Garder ce parcours ? » for a route made for the ride, then deletes the ride', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('suppression')
    const place = await startPlaceOf(admin, team.slug)
    const { ride, first } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id, status: 'DRAFT' },
    })
    await openEdit(page, context, organizer, team.slug, ride)

    // A route made for the ride, from a file
    await page.getByTestId('sheet-answer-0-other').click()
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
      name: 'brouillon.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(gpxOf(unique('Trace du brouillon'), windingTrack(80))),
    })
    const route = (await (await madeResponse).json()) as RouteDto
    expect(route.name).toBe(`${ride.name} – ${first}`)
    await expect(page.getByTestId('sheet-block-0')).toContainText(route.name)
    await expect(
      toasts(page).filter({ hasText: `Parcours « ${route.name} » créé pour` })
    ).toBeVisible()
    // The draft saves the route on the group, after its pause (slower on a loaded stack)
    await expect
      .poll(async () => (await readRide(organizer, team.slug, ride.slug)).groups[0].routeSlug, {
        timeout: 15_000,
      })
      .toBe(route.slug)
    await expect(footerState(page)).toContainText(/^Enregistré à/)

    await page.getByTestId('sheet-delete-draft').click()
    await page.getByTestId('sheet-delete-dialog-confirm').click()
    const question = page.getByTestId('sheet-release-dialog')
    await expect(question).toBeVisible()
    await expect(question).toContainText(`« ${route.name} »`)
    await page.getByTestId('sheet-release-dialog-confirm').click()
    await expect(question).toBeHidden()

    await expect
      .poll(async () => (await findRide(organizer, team.slug, ride.slug)) === null)
      .toBe(true)
    await expect
      .poll(async () => {
        const read = await apiGetOrNull<{ deleted?: boolean }>(
          organizer,
          `/api/teams/${team.slug}/routes/${route.slug}`
        )
        return read === null || read.deleted === true
      })
      .toBe(true)
  })
})
