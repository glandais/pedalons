import type { Page } from '@playwright/test'
import type { RollCallDto } from '../src/api/dto'
import { apiGet, type AuthResponse } from './support/api'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { groupId, joinGroup, newRide, openRide } from './support/rides'
import { hydrated, pageHydrated } from './support/ui'

/**
 * « Pointer les personnes » (docs/LEDGER_*.md API-348), on a ride leaving in one hour: nothing
 * while the team setting is off; on, a captain whose team role is Member ticks their group, a tick
 * made without a network is kept across a reload and sent, and a ticked member sees nothing. At
 * 390 px.
 */

async function setup() {
  const owner = await newUser(unique('Propriétaire'))
  const captain = await newUser(unique('Capitaine'))
  const first = await newUser(unique('Membre'))
  const second = await newUser(unique('Équipière'))
  const team = await newTeam(owner, unique('Équipe pointée'))
  for (const user of [captain, first, second]) await addMember(team.slug, user)
  const ride = await newRide(owner, team.slug, unique('Sortie du jour'), {
    dateTime: wallTimeOf(Date.now() + 3600 * 1000),
    groups: [{ name: 'Groupe A', leaderId: captain.user.id }],
  })
  for (const user of [first, second]) await joinGroup(user, team.slug, ride, 'Groupe A')
  return { owner, captain, first, second, team, ride }
}

const openButton = (page: Page) => page.getByRole('button', { name: 'Pointer les personnes' })

test('a captain calls the roll, without a network too, and nobody else sees it', async ({
  browser,
  context,
  page,
}) => {
  test.setTimeout(180_000)
  const { owner, captain, first, second, team, ride } = await setup()
  const rollCall = (who: AuthResponse) =>
    apiGet<RollCallDto>(
      who,
      `/api/teams/${team.slug}/rides/${ride.slug}/groups/${groupId(ride, 'Groupe A')}/roll-call`
    )
  const ticked = async () =>
    (await rollCall(owner)).people.filter((p) => p.present).map((p) => p.user.id)

  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(context, captain)

  await test.step('off by default, nothing is offered', async () => {
    await openRide(page, team.slug, ride)
    await expect(page.getByTestId('solo-group')).toBeVisible()
    // The button only shows once the page is the app's: before that, its absence says nothing.
    await pageHydrated(page)
    await expect(openButton(page)).toHaveCount(0)
  })

  await test.step('the administrator turns it on', async () => {
    const admin = await browser.newContext()
    await signIn(admin, owner)
    const settings = await admin.newPage()
    await settings.goto(`/equipes/${team.slug}/admin/parametres/fonctions`)
    const box = settings.getByTestId('team-enable-roll-call')
    await hydrated(box)
    await expect(box).not.toBeChecked()
    await box.check()
    await settings
      .getByRole('main')
      .locator('form')
      .getByRole('button', { name: 'Enregistrer' })
      .click()
    await expect(
      settings.getByText('Équipe mise à jour avec succès', { exact: true })
    ).toBeVisible()
    await admin.close()
  })

  const dialog = page.getByRole('dialog', { name: 'Pointage au départ' })
  const box = (who: AuthResponse) => dialog.getByRole('checkbox', { name: who.user.displayName })

  await test.step('the captain ticks a person', async () => {
    await openRide(page, team.slug, ride)
    await hydrated(openButton(page))
    await openButton(page).click()
    await expect(dialog.getByTestId('roll-call-count')).toContainText('0 / 2 personnes')
    await box(first).click()
    await expect(box(first)).toBeChecked()
    await expect.poll(ticked).toEqual([first.user.id])
    // The dialog scrolls in its own box: the page behind it says nothing.
    const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow, 'nothing overflows a phone').toBeLessThanOrEqual(0)
  })

  await test.step('a tick made without a network is kept, then sent after a reload', async () => {
    await context.setOffline(true)
    await box(second).click()
    await expect(box(second)).toBeChecked()
    await expect(dialog.getByTestId('roll-call-modal-pending')).toContainText(
      '1 pointage pas encore envoyé'
    )
    // Back online, every send still fails, until the page is loaded again.
    let blocked = true
    await page.route('**/roll-call', (route) => (blocked ? route.abort() : route.fallback()))
    await context.setOffline(false)
    const stored = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      `pedalons.rollCall.${captain.user.id}`
    )
    expect(stored, 'the tick waits on the device').toContain(second.user.id)
    expect(await ticked()).toEqual([first.user.id])
    // The new document's sends go through, not one of the old page's.
    page.once('framenavigated', () => {
      blocked = false
    })
    await page.reload()
    await expect
      .poll(async () => (await ticked()).sort())
      .toEqual([first.user.id, second.user.id].sort())
    await expect(page.getByTestId('roll-call-pending')).toHaveCount(0)
  })

  await test.step('a ticked member sees nothing of it', async () => {
    const reader = await browser.newContext()
    await signIn(reader, first)
    const other = await reader.newPage()
    await openRide(other, team.slug, ride)
    await expect(other.getByTestId('solo-group')).toBeVisible()
    await pageHydrated(other)
    await expect(openButton(other)).toHaveCount(0)
    await reader.close()
  })
})
