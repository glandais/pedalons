import type { Page } from '@playwright/test'
import type { TeamPageSummaryDto } from '../src/api/dto'
import { ApiError, apiGetOrNull, apiPost, type AuthResponse } from './support/api'
import { addMember, getTeam, newTeam, newTeamPage, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { pagesOf, rosterOf } from './support/flow-team'
import { expectQuery } from './support/list-pages'
import { hydrated, pageAs } from './support/ui'

/**
 * docs/LEDGER_*.md WEB-7, « Équipe » of the P2 ideas that were not retained: promoting a member to
 * ADMIN and filtering the roster by role, a custom page that is public, deleted and restored, and
 * the cap of 3 pages. Each test builds its own owner (never a platform admin) and its own team.
 */

const main = (page: Page) => page.getByRole('main')
const adminNav = (page: Page) =>
  page.getByRole('navigation', { name: "Navigation de la gestion de l'équipe" })

/** The row of the admin member list holding `displayName` (the rows have no role of their own). */
const memberRow = (page: Page, displayName: string) =>
  main(page)
    .getByText(displayName, { exact: true })
    .locator('xpath=ancestor::div[contains(@class, "mantine-Group-root")][last()]')

/** The row of the admin page list holding `title`. */
const pageRow = (page: Page, title: string) =>
  main(page).locator('[draggable="true"]').filter({ hasText: title })

test.describe('members: promotion to administrator and the role filter', () => {
  test('the owner makes a member an administrator, who then manages the team; the roster filters by role', async ({
    browser,
    context,
    page,
  }) => {
    const owner = await newUser(unique('Roles propriétaire'))
    const member = await newUser(unique('Roles membre promu'))
    const organizer = await newUser(unique('Roles organisateur'))
    const plain = await newUser(unique('Roles membre simple'))
    const team = await newTeam(owner, unique('Rôles'))
    await addMember(team.slug, member)
    await addMember(team.slug, organizer, 'ORGANIZER')
    await addMember(team.slug, plain)

    // Before: a plain member is sent back from the administration.
    const before = await pageAs(browser, member)
    try {
      await before.page.goto(`/equipes/${team.slug}/admin/membres`)
      await expect(before.page).toHaveURL(new RegExp(`/equipes/${team.slug}$`))
    } finally {
      await before.context.close()
    }

    await signIn(context, owner)
    await page.goto(`/equipes/${team.slug}/admin/membres`)
    await expect(
      main(page).getByRole('heading', { level: 2, name: 'Membres', exact: true })
    ).toBeVisible()

    // Promote to « Administrateur ».
    const row = memberRow(page, member.user.displayName)
    await hydrated(row.getByRole('button', { name: 'Modifier' }))
    await row.getByRole('button', { name: 'Modifier' }).click()
    await row.getByRole('combobox', { name: `Rôle de ${member.user.displayName}` }).click()
    await page.getByRole('option', { name: 'Administrateur' }).click()
    await row.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(row.getByText('Administrateur', { exact: true })).toBeVisible()
    await expect.poll(async () => (await getTeam(member, team.slug)).role).toBe('ADMIN')
    const roster = await rosterOf(owner, team.slug)
    expect(roster.members.filter((m) => m.role === 'ADMIN').map((m) => m.user.id)).toEqual(
      expect.arrayContaining([owner.user.id, member.user.id])
    )

    // The filter: administrators first.
    const filter = main(page).getByRole('combobox', { name: 'Rôle', exact: true })
    await filter.click()
    await page.getByRole('option', { name: 'Administrateur' }).click()
    await expectQuery(page, { role: 'ADMIN' })
    await expect(main(page).getByText(owner.user.displayName, { exact: true })).toBeVisible()
    await expect(main(page).getByText(member.user.displayName, { exact: true })).toBeVisible()
    await expect(main(page).getByText(organizer.user.displayName, { exact: true })).toHaveCount(0)
    await expect(main(page).getByText(plain.user.displayName, { exact: true })).toHaveCount(0)

    // Then organizers.
    await filter.click()
    await page.getByRole('option', { name: 'Organisateur' }).click()
    await expectQuery(page, { role: 'ORGANIZER' })
    await expect(main(page).getByText(organizer.user.displayName, { exact: true })).toBeVisible()
    await expect(main(page).getByText(member.user.displayName, { exact: true })).toHaveCount(0)
    await expect(main(page).getByText(owner.user.displayName, { exact: true })).toHaveCount(0)

    // The URL carries it: a reload keeps the filter.
    await page.reload()
    await expect(main(page).getByText(organizer.user.displayName, { exact: true })).toBeVisible()
    await expect(main(page).getByText(plain.user.displayName, { exact: true })).toHaveCount(0)

    // Plain members, last: the organizer and the administrators are filtered out. After the
    // reload the select only opens once the page has hydrated.
    await hydrated(main(page).getByRole('combobox', { name: 'Rôle', exact: true }))
    await main(page).getByRole('combobox', { name: 'Rôle', exact: true }).click()
    await page.getByRole('option', { name: 'Membre', exact: true }).click()
    await expectQuery(page, { role: 'MEMBER' })
    await expect(main(page).getByText(plain.user.displayName, { exact: true })).toBeVisible()
    await expect(main(page).getByText(organizer.user.displayName, { exact: true })).toHaveCount(0)

    // After: the promoted member reaches the administration they were sent back from.
    const after = await pageAs(browser, member)
    try {
      await after.page.goto(`/equipes/${team.slug}/admin/membres`)
      await expect(after.page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/membres$`))
      await expect(adminNav(after.page)).toBeVisible()
      await expect(
        main(after.page).getByText(owner.user.displayName, { exact: true })
      ).toBeVisible()
    } finally {
      await after.context.close()
    }
  })

  test('a role that nobody holds shows the filtered dead end, with « Effacer les filtres »', async ({
    context,
    page,
  }) => {
    const owner = await newUser(unique('Roles vides'))
    const member = await newUser(unique('Roles vides membre'))
    const team = await newTeam(owner, unique('Rôles vides'))
    await addMember(team.slug, member)
    await signIn(context, owner)

    await page.goto(`/equipes/${team.slug}/admin/membres?role=ORGANIZER`)
    await expect(
      main(page).getByRole('heading', { name: 'Aucun membre pour ces filtres' })
    ).toBeVisible()
    await expect(main(page).getByText('Rien ne correspond à : Organisateur.')).toBeVisible()
    const clear = main(page).getByRole('button', { name: 'Effacer les filtres' })
    await hydrated(clear)
    await clear.click()
    await expectQuery(page, {})
    await expect(main(page).getByText(member.user.displayName, { exact: true })).toBeVisible()
  })
})

test.describe('a public custom page: deleted, then restored', () => {
  test('anyone reads it; the deletion closes it, the restoration opens it again', async ({
    browser,
    context,
    page,
  }) => {
    const owner = await newUser(unique('Page publique propriétaire'))
    const team = await newTeam(owner, unique('Pages publiques'), { visibility: 'PUBLIC' })
    const title = unique('Charte publique')
    const text = `Bienvenue à toutes et à tous ${Date.now().toString(36)}`
    const created = await newTeamPage(owner, team.slug, title, text, { visibility: 'PUBLIC' })
    const pagePath = `/equipes/${team.slug}/pages/${created.slug}`

    // An anonymous visitor reads it, from the API and in the page.
    const visitor = await pageAs(browser, undefined)
    try {
      expect(
        await apiGetOrNull(undefined, `/api/teams/${team.slug}/pages/${created.slug}`)
      ).not.toBeNull()
      await visitor.page.goto(pagePath)
      await expect(main(visitor.page).getByRole('heading', { level: 2, name: title })).toBeVisible()
      await expect(main(visitor.page).getByText(text)).toBeVisible()

      // The owner deletes it from the administration.
      await signIn(context, owner)
      await page.goto(`/equipes/${team.slug}/admin/pages`)
      const remove = pageRow(page, title).getByRole('button', { name: 'Supprimer' })
      await hydrated(remove)
      await remove.click()
      const dialog = page.getByRole('dialog', { name: 'Supprimer la page' })
      await dialog.getByRole('button', { name: 'Supprimer', exact: true }).click()
      await expect(page.getByText('Page supprimée avec succès', { exact: true })).toBeVisible()
      // It stays in the list, as a deleted page that may be restored.
      await expect(pageRow(page, title).getByRole('button', { name: 'Restaurer' })).toBeVisible()
      await expect(main(page).getByText('0 page sur 3 maximum')).toBeVisible()
      expect((await pagesOf(owner, team.slug)).find((p) => p.slug === created.slug)?.deleted).toBe(
        true
      )

      // Closed for the visitor: the API does not know it, the page shows nothing of it.
      expect(
        await apiGetOrNull(undefined, `/api/teams/${team.slug}/pages/${created.slug}`)
      ).toBeNull()
      await visitor.page.goto(pagePath)
      await expect(
        main(visitor.page).getByRole('heading', { level: 1, name: team.name })
      ).toBeVisible()
      expect(await visitor.page.locator('body').innerText()).not.toContain(text)

      // Restored.
      const restore = pageRow(page, title).getByRole('button', { name: 'Restaurer' })
      await hydrated(restore)
      await restore.click()
      await expect(page.getByText('Page restaurée avec succès', { exact: true })).toBeVisible()
      await expect(main(page).getByText('1 page sur 3 maximum')).toBeVisible()
      await expect(pageRow(page, title).getByRole('button', { name: 'Restaurer' })).toHaveCount(0)
      expect(
        await apiGetOrNull(undefined, `/api/teams/${team.slug}/pages/${created.slug}`)
      ).not.toBeNull()
      await visitor.page.goto(pagePath)
      await expect(main(visitor.page).getByRole('heading', { level: 2, name: title })).toBeVisible()
      await expect(main(visitor.page).getByText(text)).toBeVisible()
    } finally {
      await visitor.context.close()
    }
  })
})

test.describe('the cap of 3 custom pages', () => {
  /** What the API answers to a page creation, the error code when it refuses. */
  async function createStatus(by: AuthResponse, teamSlug: string, title: string) {
    try {
      await newTeamPage(by, teamSlug, title, 'Texte')
      return 'created'
    } catch (e) {
      if (e instanceof ApiError) return e.code ?? e.status
      throw e
    }
  }

  const undelete = (by: AuthResponse, teamSlug: string, pageSlug: string) =>
    apiPost<TeamPageSummaryDto>(by, `/api/teams/${teamSlug}/pages/${pageSlug}/undelete`)

  test('deleted pages do not count: a deletion makes room, and a restoration waits for room', async ({
    context,
    page,
  }) => {
    const owner = await newUser(unique('Plafond propriétaire'))
    const team = await newTeam(owner, unique('Plafond'))
    const first = await newTeamPage(owner, team.slug, unique('Page un'), 'Texte')
    const second = await newTeamPage(owner, team.slug, unique('Page deux'), 'Texte')
    const third = await newTeamPage(owner, team.slug, unique('Page trois'), 'Texte')
    await signIn(context, owner)

    // Three pages: full. No « Créer une page », and the API refuses a fourth.
    await page.goto(`/equipes/${team.slug}/admin/pages`)
    await expect(main(page).getByText('3 pages sur 3 maximum')).toBeVisible()
    await expect(pageRow(page, third.title)).toBeVisible()
    await expect(main(page).getByRole('link', { name: 'Créer une page' })).toHaveCount(0)
    expect(await createStatus(owner, team.slug, unique('Page en trop'))).toBe('TOO_MANY_TEAM_PAGES')

    // Deleting one makes room: the count drops, the button is back, a fourth page is accepted.
    const remove = pageRow(page, first.title).getByRole('button', { name: 'Supprimer' })
    await hydrated(remove)
    await remove.click()
    await page
      .getByRole('dialog', { name: 'Supprimer la page' })
      .getByRole('button', { name: 'Supprimer', exact: true })
      .click()
    await expect(main(page).getByText('2 pages sur 3 maximum')).toBeVisible()
    await expect(main(page).getByRole('link', { name: 'Créer une page' }).first()).toBeVisible()
    const fourth = await newTeamPage(owner, team.slug, unique('Page quatre'), 'Texte')

    // Three live pages and one in the bin: the bin's page cannot come back, and says why.
    await page.reload()
    await expect(main(page).getByText('3 pages sur 3 maximum')).toBeVisible()
    const restore = pageRow(page, first.title).getByRole('button', { name: 'Restaurer' })
    await expect(restore).toBeDisabled()
    await expect(
      main(page).getByText(
        "L'équipe a déjà ses 3 pages : supprimez-en une pour restaurer celle-ci."
      )
    ).toBeVisible()
    await expect(main(page).getByRole('link', { name: 'Créer une page' })).toHaveCount(0)
    await expect(undelete(owner, team.slug, first.slug)).rejects.toMatchObject({
      code: 'TOO_MANY_TEAM_PAGES',
    })

    // Another deletion makes room for the restoration.
    const removeSecond = pageRow(page, second.title).getByRole('button', { name: 'Supprimer' })
    await hydrated(removeSecond)
    await removeSecond.click()
    await page
      .getByRole('dialog', { name: 'Supprimer la page' })
      .getByRole('button', { name: 'Supprimer', exact: true })
      .click()
    await expect(main(page).getByText('2 pages sur 3 maximum')).toBeVisible()
    await expect(restore).toBeEnabled()
    await restore.click()
    await expect(page.getByText('Page restaurée avec succès', { exact: true })).toBeVisible()
    await expect(main(page).getByText('3 pages sur 3 maximum')).toBeVisible()
    const live = (await pagesOf(owner, team.slug)).filter((p) => !p.deleted).map((p) => p.slug)
    expect(live.sort()).toEqual([first.slug, third.slug, fourth.slug].sort())
  })
})
