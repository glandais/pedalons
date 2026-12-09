import { expect, type Locator, type Page } from '@playwright/test'
import { hydrated } from './ui'

/**
 * The ride form, « la feuille de sortie » (ledger WEB-249 to WEB-256): what the specs that are not
 * about the sheet itself need of it — open it, name the ride, fill a group, give it a route from the
 * panel, wait for the draft to be saved, publish. The sheet's own behaviour is in ride-sheet*.e2e.ts.
 */

const main = (page: Page) => page.getByRole('main')

/** The sheet is on screen and hydrated (the server shows a loader until then). */
export async function sheetReady(page: Page) {
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible({ timeout: 15_000 })
  await hydrated(add)
}

export const rideTitle = (page: Page) =>
  main(page).getByRole('textbox', { name: 'Titre de la sortie' })

/**
 * Names a new ride: leaving the field creates the draft, whose address becomes the page's own
 * (`…/sorties/<slug>/modifier`). Returns the draft's slug.
 */
export async function nameNewRide(page: Page, teamSlug: string, name: string): Promise<string> {
  const created = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === `/api/teams/${teamSlug}/rides`
  )
  const title = rideTitle(page)
  await title.fill(name)
  await title.blur()
  expect((await created).ok()).toBe(true)
  await expect(page).toHaveURL(new RegExp(`/equipes/${teamSlug}/sorties/[^/]+/modifier$`))
  await sheetReady(page)
  return new URL(page.url()).pathname.split('/').at(-2) as string
}

/** The sheet's state line, at its foot (« Enregistré à 10:42 », « Modifications non publiées »…). */
export const sheetState = (page: Page) => page.getByTestId('sheet-footer-state')

/** A draft has saved everything typed: its foot says « Enregistré à … ». */
export async function draftSaved(page: Page) {
  await expect(sheetState(page)).toContainText(/^Enregistré à/, { timeout: 15_000 })
}

/** Opens the fields of group `index` (its « Modifier le groupe »): returns its block. */
export async function openGroup(page: Page, index: number): Promise<Locator> {
  const edit = page.getByTestId(`sheet-group-${index}-edit`)
  await hydrated(edit)
  if ((await edit.getAttribute('aria-expanded')) !== 'true') await edit.click()
  await expect(page.locator(`#sheet-group-${index}-name`)).toBeVisible()
  return groupBlock(page, index)
}

/** The block that holds group `index`'s open fields. */
const groupBlock = (page: Page, index: number) =>
  page.getByTestId(/^sheet-block-\d+$/).filter({ has: page.locator(`#sheet-group-${index}-name`) })

/** Closes the fields of group `index` (« Terminé »). */
export async function closeGroup(page: Page, index: number) {
  await page.getByTestId(`sheet-group-${index}-done`).click()
  await expect(page.getByTestId(`sheet-group-${index}-edit`)).toHaveAttribute(
    'aria-expanded',
    'false'
  )
}

/** Fills the fields of group `index`, opened for it and closed after. */
export async function fillGroup(
  page: Page,
  index: number,
  fields: { name?: string; capacity?: number; time?: string; speed?: number }
) {
  await openGroup(page, index)
  if (fields.name !== undefined) await page.locator(`#sheet-group-${index}-name`).fill(fields.name)
  const block = groupBlock(page, index)
  if (fields.time !== undefined) await block.getByLabel('Heure de départ').fill(fields.time)
  if (fields.speed !== undefined)
    await block.getByRole('textbox', { name: 'Allure' }).fill(String(fields.speed))
  if (fields.capacity !== undefined)
    await block.getByRole('textbox', { name: 'Places' }).fill(String(fields.capacity))
  await closeGroup(page, index)
}

/** Adds a group named `name`, at the end: returns its index. */
export async function addGroup(page: Page, name: string): Promise<number> {
  const count = await page.getByTestId(/^sheet-group-\d+$/).count()
  await page.getByTestId('sheet-add-group').click()
  await expect(page.locator(`#sheet-group-${count}-name`)).toBeVisible()
  await page.locator(`#sheet-group-${count}-name`).fill(name)
  await closeGroup(page, count)
  return count
}

/**
 * Gives group `index`, which has no route yet, a route of the team's from the panel, found by its
 * name (any wind, any distance).
 */
export async function chooseTeamRoute(
  page: Page,
  index: number,
  route: { slug: string; name: string }
) {
  await page.getByTestId(`sheet-answer-${index}-other`).click()
  const panel = page.getByTestId('sheet-route-panel')
  const wind = page.getByTestId('sheet-panel-wind')
  await expect(wind).toBeVisible()
  await wind.selectOption('')
  const search = panel.getByPlaceholder('Rechercher un parcours…')
  const row = page.getByTestId(`sheet-panel-use-${route.slug}`)
  await search.fill(route.name)
  // The group's practice or the ride's start may hide it: « Effacer les filtres », then by name again
  await expect(row.or(page.getByTestId('sheet-panel-clear'))).toBeVisible()
  if (!(await row.isVisible())) {
    await page.getByTestId('sheet-panel-clear').click()
    await search.fill(route.name)
  }
  await row.click()
  await expect(page.getByTestId(`sheet-panel-use-${route.slug}`)).toBeHidden()
}

/**
 * « Publier » (a draft) or « Publier les modifications » (a ride already out): the sheet saves and
 * the page goes to the ride's own.
 */
export async function publishSheet(page: Page, teamSlug: string) {
  await page.getByTestId('sheet-publish').click()
  await expect(page).toHaveURL(new RegExp(`/equipes/${teamSlug}/sorties/(?!nouvelle)[^/]+$`))
  return new URL(page.url()).pathname.split('/').at(-1) as string
}
