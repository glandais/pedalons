import type { Page } from '@playwright/test'
import type { AdDto } from '../src/api/dto'
import { apiGet, apiGetOrNull } from './support/api'
import { newAd } from './support/ads'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { entityCard, hydrated, pageAs } from './support/ui'

/**
 * What the P2 audit left out for ads (docs/LEDGER_*.md WEB-7): someone else's draft is not
 * reachable by its URL, the creation form's defaults and its « Annuler », and a report that sends
 * the reporter back to the list.
 *
 * Every test owns its team: a fresh user creates it, the platform admin adds the members.
 */

const listPath = (teamSlug: string) => `/equipes/${teamSlug}/annonces`
const adPath = (teamSlug: string, slug: string) => `${listPath(teamSlug)}/${slug}`
const main = (page: Page) => page.getByRole('main')

async function scene(label: string) {
  const owner = await newUser(unique('Bureau annonces'))
  const team = await newTeam(owner, unique(`P2 annonces ${label}`))
  const author = await newUser(unique('Autrice annonce'))
  const other = await newUser(unique('Autre membre'))
  await addMember(team.slug, author)
  await addMember(team.slug, other)
  return { owner, team, author, other }
}

const listedNames = async (who: Awaited<ReturnType<typeof newUser>>, teamSlug: string) =>
  (
    await apiGet<{ ads: AdDto[] }>(who, `/api/teams/${teamSlug}/classifieds`, { size: 100 })
  ).ads.map((ad) => ad.name)

test.describe('an ad draft', () => {
  test('is not found by its URL for another member, and stays the author’s', async ({
    browser,
    page,
  }) => {
    const { team, author, other } = await scene('brouillon')
    const draft = await newAd(author, team.slug, {
      name: unique('Brouillon discret'),
      status: 'DRAFT',
      price: 20,
    })
    expect(
      await apiGetOrNull(other, `/api/teams/${team.slug}/classifieds/${draft.slug}`)
    ).toBeNull()
    expect(await listedNames(other, team.slug)).not.toContain(draft.name)

    // The author reads it.
    const own = await pageAs(browser, author)
    try {
      await own.page.goto(adPath(team.slug, draft.slug))
      await expect(own.page.getByRole('heading', { level: 1, name: draft.name })).toBeVisible()
      await expect(main(own.page).getByText('Brouillon', { exact: true })).toBeVisible()
    } finally {
      await own.context.close()
    }

    // Another member gets the not-found state, with nothing of the ad.
    await signIn(page.context(), other)
    await page.goto(adPath(team.slug, draft.slug))
    await expect(main(page).getByRole('heading', { name: 'Annonce introuvable' })).toBeVisible()
    await expect(page.getByText(draft.name)).toHaveCount(0)
    await expect(
      main(page).locator('a.mantine-Button-root', { hasText: 'Annonces' })
    ).toHaveAttribute('href', listPath(team.slug))
  })
})

test.describe('the ad creation form', () => {
  test('starts as a sale and a draft, which « Créer l’annonce » keeps hidden from the team', async ({
    page,
  }) => {
    const { team, author, other } = await scene('défauts')
    const name = unique('Annonce par défaut')
    await signIn(page.context(), author)
    await page.goto(`${listPath(team.slug)}/nouvelle`)
    await expect(page.getByRole('heading', { level: 1, name: 'Créer une annonce' })).toBeVisible()
    await expect(main(page).getByRole('radio', { name: 'Vente' })).toBeChecked()
    await expect(main(page).getByRole('radio', { name: 'Brouillon' })).toBeChecked()
    await expect(main(page).getByRole('radio', { name: 'Publié' })).not.toBeChecked()
    const title = main(page).getByRole('textbox', { name: /^Titre/ })
    await hydrated(title)
    await title.fill(name)
    await main(page).getByRole('button', { name: "Créer l'annonce" }).click()

    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(main(page).getByText('Brouillon', { exact: true })).toBeVisible()
    const slug = new URL(page.url()).pathname.split('/').at(-1)!
    const saved = await apiGet<AdDto>(author, `/api/teams/${team.slug}/classifieds/${slug}`)
    expect(saved).toMatchObject({ name, status: 'DRAFT', adType: 'SALE' })
    expect(await listedNames(other, team.slug)).not.toContain(name)
  })

  test('« Annuler » goes back to the list and creates nothing', async ({ page }) => {
    const { team, author } = await scene('annuler')
    const name = unique('Annonce abandonnée')
    await signIn(page.context(), author)
    await page.goto(`${listPath(team.slug)}/nouvelle`)
    const title = main(page).getByRole('textbox', { name: /^Titre/ })
    await hydrated(title)
    await title.fill(name)
    await main(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/annonces$`))
    await expect(page.getByRole('heading', { level: 2, name: 'Annonces' })).toBeVisible()
    expect(await listedNames(author, team.slug)).not.toContain(name)
    await expect(page.getByText(name)).toHaveCount(0)
  })
})

test.describe('reporting an ad', () => {
  test('hides it from the reporter, who lands on the list; the rest of the team still sees it', async ({
    page,
  }) => {
    const { team, author, other } = await scene('signalement')
    const ad = await newAd(author, team.slug, { name: unique('Annonce douteuse'), price: 5 })
    const control = await newAd(author, team.slug, { name: unique('Annonce témoin'), price: 5 })
    await signIn(page.context(), other)
    await page.goto(adPath(team.slug, ad.slug))
    await expect(page.getByRole('heading', { level: 1, name: ad.name })).toBeVisible()
    const menu = main(page).getByRole('button', { name: "Plus d'actions" })
    await hydrated(menu)
    await menu.click()
    await page.getByRole('menuitem', { name: 'Signaler' }).click()
    const dialog = page.getByRole('dialog', { name: 'Signaler cette annonce' })
    await expect(dialog).toBeVisible()
    const send = dialog.getByRole('button', { name: 'Envoyer' })
    await expect(send).toBeDisabled()
    await dialog.getByRole('radio', { name: 'Harcèlement' }).check()
    await send.click()

    await expect(page.getByText('Merci. Ce contenu est masqué pour vous.')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/annonces$`))
    await expect(entityCard(main(page), control.name)).toBeVisible()
    await expect(entityCard(main(page), ad.name)).toHaveCount(0)
    expect(await listedNames(other, team.slug)).not.toContain(ad.name)
    // One report hides nothing for the others (ReportService.AUTO_HIDE_REPORTERS is three).
    expect(await listedNames(author, team.slug)).toContain(ad.name)
  })
})
