import type { Page } from '@playwright/test'
import type { AssetDto } from '../src/api/dto'
import { solidPng, newAd, uploadImage } from './support/ads'
import { apiDelete, apiGetOrNull, withApi, type AuthResponse } from './support/api'
import { addMember, newTeam, newTeamPage, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newPost, postPath } from './support/posts'
import { findRide, newRide, ridePath } from './support/rides'
import {
  fetchTrip,
  getRoute,
  newRoute,
  newTrip,
  routePath,
  tripPath,
  windingTrack,
} from './support/routes'
import { openActionsMenu, toasts } from './support/ui'

/**
 * « Supprimer définitivement »: an item already in the trash is erased for good from its page's
 * menu (a team page: from the administration list), after a confirmation. The API then answers
 * 404 even to the team admin, and the stored file is gone. A route still used by a ride, deleted
 * or not, is refused with the list of what uses it.
 */

const PURGE = 'Supprimer définitivement'

async function picture(by: AuthResponse, teamSlug: string): Promise<AssetDto> {
  return uploadImage(by, teamSlug, 'effacee.png', solidPng(64, 48, [20, 140, 90]))
}

/** The status the API answers for a stored file's URL, as `by` asks. */
const fileStatus = (by: AuthResponse, asset: AssetDto) =>
  withApi(by, async (api) => (await api.get(asset.url)).status())

/** Confirms the dialog that « Supprimer définitivement » opens. */
async function confirmPurge(page: Page) {
  const dialog = page.getByRole('dialog', { name: PURGE })
  await expect(dialog).toContainText('Cette action est irréversible')
  await dialog.getByRole('button', { name: PURGE, exact: true }).click()
}

async function scene() {
  const admin = await newUser(unique('Bureau'))
  const member = await newUser(unique('Membre'))
  const team = await newTeam(admin, unique('Effacement'))
  await addMember(team.slug, member)
  return { admin, member, team }
}

test.describe('permanent deletion', () => {
  test('a post: not offered before it is deleted, nor to a member; erased with its picture', async ({
    page,
    context,
  }) => {
    const { admin, member, team } = await scene()
    const image = await picture(admin, team.slug)
    const post = await newPost(admin, team.slug, unique('Article à effacer'), {
      media: {
        markdown: `Texte\n\n::asset{id="${image.id}"}`,
        assets: { images: [image], attachments: [] },
      },
    })
    expect(await fileStatus(admin, image)).toBe(200)

    await signIn(context, admin)
    await page.goto(postPath(team.slug, post.slug))
    await expect(page.getByRole('heading', { level: 1, name: post.name })).toBeVisible()
    const live = await openActionsMenu(page)
    await expect(live.getByRole('menuitem', { name: PURGE })).toHaveCount(0)
    await page.keyboard.press('Escape')

    await apiDelete(admin, `/api/teams/${team.slug}/posts/${post.slug}`)
    // A member does not even reach it
    expect(await apiGetOrNull(member, `/api/teams/${team.slug}/posts/${post.slug}`)).toBeNull()

    await page.goto(postPath(team.slug, post.slug))
    await expect(page.getByRole('heading', { level: 1, name: post.name })).toBeVisible()
    const trash = await openActionsMenu(page)
    await expect(trash.getByRole('menuitem', { name: 'Supprimer', exact: true })).toHaveCount(0)
    await trash.getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(
      toasts(page).filter({ hasText: 'Publication supprimée définitivement' })
    ).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/articles$`))

    expect(await apiGetOrNull(admin, `/api/teams/${team.slug}/posts/${post.slug}`)).toBeNull()
    expect([403, 404], 'the file is gone').toContain(await fileStatus(admin, image))
  })

  test('a ride and its groups', async ({ page, context }) => {
    const { admin, team } = await scene()
    const ride = await newRide(admin, team.slug, unique('Sortie à effacer'))
    await apiDelete(admin, `/api/teams/${team.slug}/rides/${ride.slug}`)

    await signIn(context, admin)
    await page.goto(ridePath(team.slug, ride.slug))
    await expect(page.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
    await (await openActionsMenu(page)).getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(toasts(page).filter({ hasText: 'Sortie supprimée définitivement' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/agenda`))
    expect(await findRide(admin, team.slug, ride.slug)).toBeNull()
  })

  test('a trip and its stages', async ({ page, context }) => {
    const { admin, team } = await scene()
    const trip = await newTrip(admin, team.slug, unique('Voyage à effacer'), [
      { name: unique('Étape') },
    ])
    await apiDelete(admin, `/api/teams/${team.slug}/trips/${trip.slug}`)

    await signIn(context, admin)
    await page.goto(tripPath(team.slug, trip.slug))
    await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
    await (await openActionsMenu(page)).getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(toasts(page).filter({ hasText: 'Voyage supprimé définitivement' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/agenda`))
    expect(await fetchTrip(admin, team.slug, trip.slug)).toBeNull()
  })

  test('a classified ad with its photo', async ({ page, context }) => {
    const { admin, team } = await scene()
    const photo = await picture(admin, team.slug)
    const ad = await newAd(admin, team.slug, { name: unique('Annonce à effacer'), images: [photo] })
    await apiDelete(admin, `/api/teams/${team.slug}/classifieds/${ad.slug}`)

    await signIn(context, admin)
    await page.goto(`/equipes/${team.slug}/annonces/${ad.slug}`)
    await expect(page.getByRole('heading', { level: 1, name: ad.name })).toBeVisible()
    await (await openActionsMenu(page)).getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(toasts(page).filter({ hasText: 'Annonce supprimée définitivement' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/annonces$`))
    expect(await apiGetOrNull(admin, `/api/teams/${team.slug}/classifieds/${ad.slug}`)).toBeNull()
    expect([403, 404], 'the file is gone').toContain(await fileStatus(admin, photo))
  })

  test('a team page, from the administration list', async ({ page, context }) => {
    const { admin, team } = await scene()
    const title = unique('Page à effacer')
    const created = await newTeamPage(admin, team.slug, title, 'Texte de la page')
    await apiDelete(admin, `/api/teams/${team.slug}/pages/${created.slug}`)

    await signIn(context, admin)
    await page.goto(`/equipes/${team.slug}/admin/pages`)
    const row = page.getByRole('main').locator('[draggable="true"]').filter({ hasText: title })
    await row.getByRole('button', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(page.getByText('Page supprimée définitivement', { exact: true })).toBeVisible()
    await expect(row).toHaveCount(0)
    expect(await apiGetOrNull(admin, `/api/teams/${team.slug}/pages/${created.slug}`)).toBeNull()
  })

  test('a route used by a deleted ride is refused with the list, then erased once the ride is', async ({
    page,
    context,
  }) => {
    const { admin, team } = await scene()
    const route = await newRoute(admin, team.slug, unique('Parcours utilisé'), windingTrack())
    const ride = await newRide(admin, team.slug, unique('Sortie du parcours'), {
      groups: [{ name: 'Groupe A', routeSlug: route.slug }],
    })
    await apiDelete(admin, `/api/teams/${team.slug}/rides/${ride.slug}`)
    await apiDelete(admin, `/api/teams/${team.slug}/routes/${route.slug}`)

    await signIn(context, admin)
    await page.goto(routePath(team.slug, route.slug))
    await expect(page.getByRole('heading', { level: 1, name: route.name })).toBeVisible()
    await (await openActionsMenu(page)).getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    const blocked = page.getByTestId('route-purge-blocked')
    await expect(blocked).toContainText('1 sortie')
    const link = blocked.getByRole('link', { name: new RegExp(ride.name) })
    await expect(link).toContainText('supprimé')
    await expect(link).toHaveAttribute('href', ridePath(team.slug, ride.slug))
    expect((await getRoute(admin, team.slug, route.slug)).deleted).toBe(true)

    await withApi(admin, async (api) => {
      const response = await api.delete(`/api/teams/${team.slug}/rides/${ride.slug}/permanent`)
      expect(response.status()).toBe(204)
    })

    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: route.name })).toBeVisible()
    await (await openActionsMenu(page)).getByRole('menuitem', { name: PURGE }).click()
    await confirmPurge(page)
    await expect(toasts(page).filter({ hasText: 'Parcours supprimé définitivement' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/parcours$`))
    expect(await apiGetOrNull(admin, `/api/teams/${team.slug}/routes/${route.slug}`)).toBeNull()
  })
})
