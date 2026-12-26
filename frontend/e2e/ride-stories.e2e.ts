import type { Page } from '@playwright/test'
import type { RideStoriesResponse } from '../src/api/dto'
import { apiGet, apiPut, type AuthResponse } from './support/api'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { itemAbout, teamQueue } from './support/moderation'
import { groupId, newRide, openRide, readRide, ridePath, rideRequest } from './support/rides'
import { hydrated, toasts } from './support/ui'

/**
 * « Après la sortie » (docs/LEDGER_*.md API-347), on a past ride with two groups: a captain whose
 * team role is Member writes on their own group, a member reads and reports it, someone outside the
 * team sees nothing, the team setting hides the text and gives it back, and a save of the ride that
 * knows nothing of it (an older app) leaves it alone. One pass at 390 px.
 */

const TURNOUT = 'Une dizaine, dont deux nouvelles têtes'
const TEXT = 'Vent de face à l’aller.\nCafé au retour.'

async function setup() {
  const owner = await newUser(unique('Propriétaire'))
  const captain = await newUser(unique('Capitaine'))
  const member = await newUser(unique('Membre'))
  const outsider = await newUser(unique('Passante'))
  const team = await newTeam(owner, unique('Équipe racontée'), { visibility: 'PUBLIC' })
  await addMember(team.slug, captain)
  await addMember(team.slug, member)
  const ride = await newRide(owner, team.slug, unique('Sortie passée'), {
    visibility: 'PUBLIC',
    dateTime: wallTimeOf(Date.now() - 24 * 3600 * 1000),
    groups: [{ name: 'Groupe A', leaderId: captain.user.id }, { name: 'Groupe B' }],
  })
  return { owner, captain, member, outsider, team, ride }
}

const section = (page: Page) =>
  page.getByRole('main').getByRole('heading', { name: 'Après la sortie', level: 2 })
const card = (page: Page, group: string) =>
  page.getByTestId('ride-story').filter({ has: page.getByRole('heading', { name: group }) })

const stories = (who: AuthResponse, teamSlug: string, rideSlug: string) =>
  apiGet<RideStoriesResponse>(who, `/api/teams/${teamSlug}/rides/${rideSlug}/stories`)

async function setStories(page: Page, teamSlug: string, on: boolean) {
  await page.goto(`/equipes/${teamSlug}/admin/parametres/fonctions`)
  const box = page.getByTestId('team-enable-ride-stories')
  await hydrated(box)
  await expect(box).toBeChecked({ checked: !on })
  await box.setChecked(on)
  await page.getByRole('main').locator('form').getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Équipe mise à jour avec succès', { exact: true })).toBeVisible()
}

test('a captain tells the ride, the members read it, nobody else does', async ({
  browser,
  context,
  page,
}) => {
  test.setTimeout(180_000)
  const { owner, captain, member, outsider, team, ride } = await setup()

  await test.step('at 390 px, the captain writes on their group only', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(context, captain)
    await openRide(page, team.slug, ride)
    await expect(section(page)).toBeVisible()
    // Their own group alone has a card: nothing is written yet, and they may not write B's.
    await expect(page.getByTestId('ride-story')).toHaveCount(1)
    const add = card(page, 'Groupe A').getByRole('button', { name: 'Raconter la sortie' })
    await hydrated(add)
    await add.click()

    const dialog = page.getByRole('dialog', { name: 'Après la sortie · Groupe A' })
    await dialog.getByRole('textbox', { name: 'Personnes présentes' }).fill(TURNOUT)
    await dialog.getByRole('textbox', { name: "Comment s'est passée la sortie ?" }).fill(TEXT)
    await dialog.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(dialog).toBeHidden()

    await expect(card(page, 'Groupe A')).toContainText(TURNOUT)
    await expect(card(page, 'Groupe A')).toContainText('Café au retour.')
    await expect(card(page, 'Groupe A')).toContainText(`${captain.user.displayName}, capitaine`)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow, 'nothing overflows a phone').toBeLessThanOrEqual(0)
  })

  await test.step('a member reads it and reports it', async () => {
    const reader = await browser.newContext()
    await signIn(reader, member)
    const other = await reader.newPage()
    await openRide(other, team.slug, ride)
    await expect(card(other, 'Groupe A')).toContainText(TURNOUT)
    await expect(other.getByRole('button', { name: 'Raconter la sortie' })).toHaveCount(0)
    await expect(card(other, 'Groupe A').getByRole('button', { name: 'Modifier' })).toHaveCount(0)

    const menu = card(other, 'Groupe A').getByRole('button', { name: "Plus d'actions" })
    await hydrated(menu)
    await menu.click()
    await other.getByRole('menuitem', { name: 'Signaler' }).click()
    const dialog = other.getByRole('dialog', { name: 'Signaler ce texte' })
    await dialog.getByRole('radio').first().check()
    await dialog.getByRole('button', { name: 'Envoyer' }).click()
    await expect(toasts(other)).toContainText('Votre signalement a été transmis.')
    expect(itemAbout(await teamQueue(owner, team.slug), captain.user.id)).toBeTruthy()
    await reader.close()
  })

  await test.step('someone outside the team reads the public ride and sees nothing', async () => {
    const visitor = await browser.newContext()
    await signIn(visitor, outsider)
    const other = await visitor.newPage()
    await openRide(other, team.slug, ride)
    await expect(section(other)).toHaveCount(0)
    await expect(other.getByText(TURNOUT)).toHaveCount(0)
    await expect(other.getByText(captain.user.displayName)).toHaveCount(0)
    await visitor.close()
  })

  await test.step('switched off the text is hidden, switched on it comes back', async () => {
    const admin = await browser.newContext()
    await signIn(admin, owner)
    const other = await admin.newPage()
    await setStories(other, team.slug, false)
    expect((await stories(member, team.slug, ride.slug)).groups).toEqual([])
    await openRide(other, team.slug, ride)
    await expect(section(other)).toHaveCount(0)

    await setStories(other, team.slug, true)
    await openRide(other, team.slug, ride)
    await expect(card(other, 'Groupe A')).toContainText(TURNOUT)
    await admin.close()
  })

  await test.step('a save of the ride that knows nothing of the text keeps it', async () => {
    const before = await readRide(owner, team.slug, ride.slug)
    const renamed = unique('Sortie renommée')
    await apiPut(
      owner,
      `/api/teams/${team.slug}/rides/${ride.slug}`,
      rideRequest(renamed, {
        visibility: 'PUBLIC',
        dateTime: wallTimeOf(before.dateTime, before.timezone),
        groups: [
          { id: groupId(before, 'Groupe A'), name: 'Groupe A', leaderId: captain.user.id },
          { id: groupId(before, 'Groupe B'), name: 'Groupe B' },
        ],
      })
    )
    const after = await readRide(owner, team.slug, ride.slug)
    const kept = (await stories(member, team.slug, after.slug)).groups.find(
      (g) => g.groupId === groupId(before, 'Groupe A')
    )
    expect(kept?.story).toMatchObject({ turnout: TURNOUT, text: TEXT })
    await page.goto(`${ridePath(team.slug, after.slug)}?vue=tous`)
    await expect(card(page, 'Groupe A')).toContainText(TURNOUT)
  })
})
