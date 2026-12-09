import type { Page } from '@playwright/test'
import type { RideDto, RideTemplateDto, RideTemplateRequest } from '../src/api/dto'
import { apiPost, apiPut } from './support/api'
import { addMember, getTeam, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { groupCard, newRide, openRide, readRide, rideRequest } from './support/rides'
import { hydrated } from './support/ui'

// Written against the previous ride form, kept by this browser until it goes (docs/LEDGER_*.md WEB-256)
test.use({ previousRideForm: true })

/**
 * Two settings of a team, « Gérer la taille des groupes » and « Nommer des capitaines »
 * (docs/LEDGER_*.md API-237): switched off, the size and the capitaine leave the ride, its form and
 * the templates; switched on again, the values come back, a save in between included. And the ride
 * form told that the ride changed meanwhile (WEB-262).
 */

const main = (page: Page) => page.getByRole('main')

async function setGroupSettings(page: Page, teamSlug: string, on: boolean) {
  await page.goto(`/equipes/${teamSlug}/admin/parametres`)
  const capacity = page.getByTestId('team-enable-group-capacity')
  const leader = page.getByTestId('team-enable-group-leader')
  await hydrated(capacity)
  await expect(capacity).toBeChecked({ checked: !on })
  await capacity.setChecked(on)
  await leader.setChecked(on)
  await main(page)
    .locator('form')
    .filter({ has: page.getByRole('textbox', { name: "Nom de l'équipe" }) })
    .getByRole('button', { name: 'Enregistrer' })
    .click()
  await expect(page.getByText('Équipe mise à jour avec succès', { exact: true })).toBeVisible()
}

/** The size field and the capitaine picker of an editor open on one group. */
const sizeField = (page: Page) => main(page).getByPlaceholder('Taille max')
const leaderLabel = (page: Page) => main(page).getByText('Capitaine', { exact: true })

async function openEditor(page: Page, path: string) {
  await page.goto(path)
  const name = main(page).getByRole('textbox', { name: 'Nom du groupe' })
  await expect(name).toHaveCount(1)
  await hydrated(name)
}

test('sizes and capitaines switched off leave the ride and its editors, and come back untouched', async ({
  context,
  page,
}) => {
  test.setTimeout(120_000)
  const owner = await newUser(unique('Propriétaire'))
  const leader = await newUser(unique('Capitaine'))
  const team = await newTeam(owner, unique('Équipe sans taille'))
  await addMember(team.slug, leader)
  const group = unique('Groupe réglé')
  const ride = await newRide(owner, team.slug, unique('Sortie réglée'), {
    groups: [{ name: group, maxParticipants: 1, leaderId: leader.user.id }],
  })
  const template = await apiPost<RideTemplateDto>(owner, `/api/teams/${team.slug}/ride-templates`, {
    name: unique('Modèle réglé'),
    visibility: 'TEAM',
    status: 'PUBLISHED',
    markdown: '',
    groups: [{ name: group, maxParticipants: 7 }],
  } satisfies RideTemplateRequest)
  const ridePage = `/equipes/${team.slug}/sorties/${ride.slug}`
  await signIn(context, owner)

  await test.step('on by default: the ride names its capitaine, the editor offers both', async () => {
    await openRide(page, team.slug, ride)
    await expect(groupCard(page, group)).toContainText(leader.user.displayName)
    await openEditor(page, `${ridePage}/modifier`)
    await expect(sizeField(page)).toHaveValue('1')
    await expect(leaderLabel(page)).toBeVisible()
  })

  await test.step('switched off, they leave the page, the editor and the template', async () => {
    await setGroupSettings(page, team.slug, false)
    expect(await getTeam(owner, team.slug)).toMatchObject({
      enableGroupCapacity: false,
      enableGroupLeader: false,
    })
    await openRide(page, team.slug, ride)
    await expect(groupCard(page, group)).toBeVisible()
    await expect(groupCard(page, group)).not.toContainText(leader.user.displayName)
    await openEditor(page, `${ridePage}/modifier`)
    await expect(sizeField(page)).toHaveCount(0)
    await expect(leaderLabel(page)).toHaveCount(0)
    await openEditor(page, `/equipes/${team.slug}/admin/modeles-sortie/${template.slug}/modifier`)
    await expect(sizeField(page)).toHaveCount(0)
  })

  await test.step('a save made meanwhile erases nothing: both come back', async () => {
    await openEditor(page, `${ridePage}/modifier`)
    const renamed = unique('Sortie renommée')
    await main(page).getByRole('textbox', { name: 'Titre de la sortie' }).fill(renamed)
    await main(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page).toHaveURL(new RegExp(`${ridePage}$`))
    await setGroupSettings(page, team.slug, true)
    const back = await readRide(owner, team.slug, ride.slug)
    expect(back.name).toBe(renamed)
    expect(back.groups[0]).toMatchObject({
      maxParticipants: 1,
      leader: { id: leader.user.id },
    })
  })
})

test('the ride form refuses to overwrite a ride saved elsewhere, and offers to reload it', async ({
  context,
  page,
}) => {
  const owner = await newUser(unique('Propriétaire'))
  const team = await newTeam(owner, unique('Équipe à deux mains'))
  const name = unique('Sortie contestée')
  const ride = await newRide(owner, team.slug, name)
  const path = `/equipes/${team.slug}/sorties/${ride.slug}/modifier`
  await signIn(context, owner)
  await openEditor(page, path)
  const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
  await title.fill(`${name} ici`)

  // Another session saves the ride meanwhile.
  const elsewhere = `${name} ailleurs`
  const current = await readRide(owner, team.slug, ride.slug)
  await apiPut<RideDto>(
    owner,
    `/api/teams/${team.slug}/rides/${ride.slug}`,
    rideRequest(elsewhere, {
      expectedVersion: current.version,
      groups: current.groups.map((g) => ({ id: g.id, name: g.name })),
    })
  )

  const dialog = page.getByRole('dialog', { name: 'Sortie modifiée entre-temps' })
  const save = main(page).getByRole('button', { name: 'Enregistrer' })
  await save.click()
  await expect(dialog).toBeVisible()
  expect((await readRide(owner, team.slug, ride.slug)).name).toBe(elsewhere)

  // « Rester ici » keeps what was typed, and saving again is refused again.
  await dialog.getByRole('button', { name: 'Rester ici' }).click()
  await expect(dialog).toBeHidden()
  await expect(title).toHaveValue(`${name} ici`)
  await save.click()
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: /Recharger/ }).click()
  await expect(title).toHaveValue(elsewhere)
  await expect(dialog).toBeHidden()
})
