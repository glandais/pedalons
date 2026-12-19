import type { Page } from '@playwright/test'
import type { TripRequest } from '../src/api/dto'
import { apiPut } from './support/api'
import { newTeam, newUser, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { fetchTrip, newTrip, stubBasemap, tripNewPath, tripPath } from './support/routes'
import { hydrated, pageAs, toasts } from './support/ui'

/**
 * A draft of a trip saved as it is written (ledger WEB-363, plan
 * docs/plans/archive/2026-12-19-feuille-de-voyage.md §6.2), as ride-sheet-draft.e2e.ts holds it for a ride: made
 * when its title is left, saved a moment after each change, never over someone else's save, deleted
 * from its own sheet.
 */

const main = (page: Page) => page.getByRole('main')
const footer = (page: Page) => page.getByTestId('sheet-footer-state')
const title = (page: Page) => main(page).getByRole('textbox', { name: 'Titre du voyage' })
const stage = (page: Page, number: number) => page.getByTestId(`trip-stage-${number - 1}`)
const stageName = (page: Page, number: number) =>
  stage(page, number).getByRole('textbox', { name: "Nom de l'étape" })

async function team() {
  const admin = await newUser(unique('Admin brouillons'))
  return { admin, team: await newTeam(admin, unique('Brouillons de voyage')) }
}

test('a draft is made when its title is left, and nothing written after is lost with the tab', async ({
  page,
}) => {
  const { admin, team: club } = await team()
  const name = unique('Voyage au fil de l’eau')
  await stubBasemap(page)
  await signIn(page.context(), admin)
  await page.goto(tripNewPath(club.slug))
  await hydrated(title(page))
  await expect(footer(page)).toContainText('dès que le voyage a un titre')
  await title(page).fill(name)

  // Leaving the title for the first stage makes the draft; the sheet stays, the stage open in it
  await stage(page, 1)
    .getByRole('button', { name: /^Modifier l'étape/ })
    .click()
  await expect(page).toHaveURL(/\/voyages\/(?!nouveau)[^/]+\/modifier$/)
  const slug = new URL(page.url()).pathname.split('/').at(-2)!
  await expect(stageName(page, 1)).toBeVisible()
  const first = unique('Brest Roscoff')
  await stageName(page, 1).fill(first)
  await main(page).getByRole('button', { name: 'Ajouter une étape' }).click()
  const second = unique('Roscoff Morlaix')
  await stageName(page, 2).fill(second)

  await expect
    .poll(async () => (await fetchTrip(admin, club.slug, slug))?.stages.map((s) => s.name))
    .toEqual([first, second])
  await expect(footer(page)).toHaveText(/^Enregistré à /)
  const saved = (await fetchTrip(admin, club.slug, slug))!
  expect(saved.status).toBe('DRAFT')
  // Each stage was first saved under its default name: its address followed the real one
  expect(saved.stages[0].slug).toMatch(/^brest-roscoff/)
  expect(saved.stages[1].slug).toMatch(/^roscoff-morlaix/)

  // A later change sends the same stages, it does not make them again
  await title(page).fill(`${name} bis`)
  await expect.poll(async () => (await fetchTrip(admin, club.slug, slug))?.name).toBe(`${name} bis`)
  expect((await fetchTrip(admin, club.slug, slug))!.stages.map((s) => s.id)).toEqual(
    saved.stages.map((s) => s.id)
  )

  await page.reload()
  await expect(title(page)).toHaveValue(`${name} bis`)
  await expect(stage(page, 2).getByRole('heading', { name: second })).toBeVisible()
})

test('a draft someone else saves meanwhile is not overwritten: the sheet says so, and reloads', async ({
  page,
  browser,
}) => {
  const { admin, team: club } = await team()
  const trip = await newTrip(
    admin,
    club.slug,
    unique('Voyage à deux'),
    [{ name: unique('Étape') }],
    { status: 'DRAFT' }
  )
  await stubBasemap(page)
  await signIn(page.context(), admin)
  await page.goto(`${tripPath(club.slug, trip.slug)}/modifier`)
  await hydrated(title(page))

  // The other one, from another browser
  const other = await pageAs(browser, admin)
  const theirs = unique('Titre de l’autre')
  try {
    await stubBasemap(other.page)
    await other.page.goto(`${tripPath(club.slug, trip.slug)}/modifier`)
    await hydrated(title(other.page))
    await title(other.page).fill(theirs)
    await expect(footer(other.page)).toHaveText(/^Enregistré à /)
  } finally {
    await other.context.close()
  }

  await title(page).fill(unique('Titre perdu'))
  const conflict = page.getByTestId('sheet-footer-conflict')
  await expect(conflict).toContainText('Ce voyage a été modifié ailleurs')
  await expect(main(page).getByRole('button', { name: 'Publier', exact: true })).toBeDisabled()
  expect((await fetchTrip(admin, club.slug, trip.slug))!.name).toBe(theirs)

  await page.getByTestId('sheet-footer-reload').click()
  await page.getByTestId('sheet-reload-dialog-confirm').click()
  await expect(title(page)).toHaveValue(theirs)
  await expect(conflict).toHaveCount(0)
})

test('a published trip keeps its changes to itself until they are published; the app, which sends no version, still saves', async ({
  page,
}) => {
  const { admin, team: club } = await team()
  const trip = await newTrip(admin, club.slug, unique('Voyage publié'), [{ name: unique('Étape') }])
  await stubBasemap(page)
  await signIn(page.context(), admin)
  await page.goto(`${tripPath(club.slug, trip.slug)}/modifier`)
  await hydrated(title(page))
  const renamed = unique('Nouveau titre')
  await title(page).fill(renamed)
  await title(page).blur()
  await expect(footer(page)).toHaveText('Modifications non publiées')
  // Longer than the pause of a draft
  await page.waitForTimeout(3_000)
  expect((await fetchTrip(admin, club.slug, trip.slug))!.name).toBe(trip.name)
  await main(page).getByRole('button', { name: 'Publier les modifications' }).click()
  await expect(toasts(page).filter({ hasText: 'Voyage mis à jour avec succès' })).toBeVisible()
  expect((await fetchTrip(admin, club.slug, trip.slug))!.name).toBe(renamed)

  const now = (await fetchTrip(admin, club.slug, trip.slug))!
  await apiPut(admin, `/api/teams/${club.slug}/trips/${trip.slug}`, {
    name: trip.name,
    media: now.media,
    dateTime: wallTimeOf(now.dateTime, now.timezone),
    status: now.status,
    visibility: now.visibility,
    stages: now.stages.map((s) => ({
      id: s.id,
      name: s.name,
      dateTime: wallTimeOf(s.dateTime, s.timezone),
      media: s.media,
    })),
  } satisfies TripRequest)
  expect((await fetchTrip(admin, club.slug, trip.slug))!.name).toBe(trip.name)
})

test('a draft is deleted from its sheet', async ({ page }) => {
  const { admin, team: club } = await team()
  const trip = await newTrip(admin, club.slug, unique('Brouillon à jeter'), [], { status: 'DRAFT' })
  await stubBasemap(page)
  await signIn(page.context(), admin)
  await page.goto(`${tripPath(club.slug, trip.slug)}/modifier`)
  await hydrated(title(page))
  await page.getByTestId('sheet-delete-draft').click()
  await page.getByTestId('sheet-delete-dialog-confirm').click()
  await expect(toasts(page).filter({ hasText: 'Voyage supprimé avec succès' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/equipes/${club.slug}/agenda$`))
  expect((await fetchTrip(admin, club.slug, trip.slug))?.deleted).toBe(true)
})
