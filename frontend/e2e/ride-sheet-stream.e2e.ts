import type { Page } from '@playwright/test'
import { addMember, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide } from './support/rides'
import { editRidePath, menuTeam, startPlaceOf, stubDepartureWeather } from './support/rideRouteMenu'
import { stubBasemap } from './support/routes'
import { hydrated } from './support/ui'

/**
 * The ride sheet and the change stream (ledger WEB-277): a ride saved in another session shows as
 * a conflict on the open sheet by itself, before anything is typed or sent here. The other specs
 * hold the stream (support/fixtures.ts); this one lets it through.
 */

test.setTimeout(120_000)
test.use({ changeStream: true, changeStreamDefault: true })

const titleField = (page: Page) =>
  page.getByRole('main').getByRole('textbox', { name: 'Titre de la sortie' })

async function openSheet(page: Page, as: Parameters<typeof signIn>[1], path: string) {
  await signIn(page.context(), as)
  await stubBasemap(page)
  await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
  const stream = page.waitForResponse((r) => r.url().endsWith('/api/me/changes'))
  await page.goto(path)
  const add = page.getByTestId('sheet-add-group')
  await expect(add).toBeVisible()
  await hydrated(add)
  expect((await stream).status(), 'the page opened its change stream').toBe(200)
}

test('a draft saved by someone else stops the open sheet by itself, and its own saves do not', async ({
  browser,
  page,
}) => {
  const { admin, team, organizer } = await menuTeam('flux')
  const colleague = await newUser(unique('Collègue'))
  await addMember(team.slug, colleague, 'ORGANIZER')
  const place = await startPlaceOf(admin, team.slug)
  const name = unique('Sortie à deux')
  const ride = await newRide(organizer, team.slug, name, {
    startPlaceId: place.id,
    status: 'DRAFT',
  })
  const path = editRidePath(team.slug, ride.slug)
  await openSheet(page, organizer, path)

  const isPut = (url: string, method: string) =>
    method === 'PUT' && new URL(url).pathname === `/api/teams/${team.slug}/rides/${ride.slug}`
  const puts: string[] = []
  page.on('request', (r) => {
    if (isPut(r.url(), r.method())) puts.push(r.url())
  })

  const context = await browser.newContext()
  try {
    const theirs = await context.newPage()
    await openSheet(theirs, colleague, path)
    const saved = theirs.waitForResponse((r) => isPut(r.url(), r.request().method()))
    await titleField(theirs).fill(`${name} collègue`)
    expect((await saved).ok()).toBe(true)

    // Nothing was typed here: the sheet says it, refuses « Publier », and has sent nothing
    await expect(page.getByTestId('sheet-footer-conflict')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('sheet-publish')).toBeDisabled()
    expect(puts).toEqual([])
    // The session that saved hears its own change too: no conflict there
    await expect(theirs.getByTestId('sheet-footer-state')).toContainText(/^Enregistré à/)
    await expect(theirs.getByTestId('sheet-footer-conflict')).toHaveCount(0)

    // Nothing to lose here: « Recharger » asks nothing, and the other version comes
    await page.getByTestId('sheet-footer-reload').click()
    await expect(titleField(page)).toHaveValue(`${name} collègue`)
    await expect(page.getByTestId('sheet-footer-conflict')).toHaveCount(0)
    expect((await readRide(organizer, team.slug, ride.slug)).name).toBe(`${name} collègue`)
  } finally {
    await context.close()
  }
})
