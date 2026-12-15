import type { Page } from '@playwright/test'
import type { RideTemplateDto, RideTemplateRequest } from '../src/api/dto'
import { apiPost } from './support/api'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { readTemplates } from './support/rides'
import { rideTitle, sheetReady } from './support/rideSheet'
import { hydrated, toasts } from './support/ui'

/**
 * A programme of rides from a template (docs/LEDGER_*.md WEB-254): an organizer schedules four
 * dates in one go, reads them in the table « dates × groupes » with their routes to come, and opens
 * the first one's sheet. The team is built by the platform admin, who alone adds members directly.
 */

const main = (page: Page) => page.getByRole('main')

test('an organizer programmes four dates from a template', async ({ page }) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme'))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  const templateName = unique('Sortie du dimanche')
  const template = await apiPost<RideTemplateDto>(
    organizer,
    `/api/teams/${team.slug}/ride-templates`,
    {
      name: templateName,
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      nextNumber: 12,
      groups: [{ name: 'Rapide' }, { name: 'Tranquille' }],
    } satisfies RideTemplateRequest
  )

  await signIn(page.context(), organizer)
  await page.goto(`/equipes/${team.slug}/admin/programme-sorties?template=${template.slug}`)
  await expect(main(page).getByRole('heading', { name: 'Programme de sorties' })).toBeVisible()
  await expect(main(page).getByText('Aucune sortie à venir pour ce modèle')).toBeVisible()

  const count = main(page).getByLabel('Nombre de dates')
  await hydrated(count)
  await count.fill('4')
  const dates = page.getByTestId('ride-program-dates').getByRole('checkbox')
  await expect(dates).toHaveCount(4)
  await page.getByTestId('ride-program-submit').click()

  await expect(toasts(page).filter({ hasText: '4 brouillons créés' })).toBeVisible()
  const rows = page.getByTestId('ride-program-row')
  await expect(rows).toHaveCount(4)
  await expect(rows.first()).toContainText(`${templateName} #12`)
  await expect(rows.last()).toContainText(`${templateName} #15`)
  await expect(rows.first()).toContainText('Brouillon')
  await expect(rows.first().getByText('Parcours à venir')).toHaveCount(2)
  expect(
    (await readTemplates(organizer, team.slug)).templates.find((t) => t.id === template.id)
      ?.nextNumber
  ).toBe(16)

  // The same dates proposed again are now in the programme, and come unchecked.
  await expect(page.getByTestId('ride-program-already')).toHaveCount(4)
  await expect(page.getByTestId('ride-program-submit')).toHaveText('Aucune date cochée')

  await rows.first().getByRole('link', { name: 'Ouvrir la feuille' }).click()
  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier`))
  await sheetReady(page)
  await expect(rideTitle(page)).toHaveValue(`${templateName} #12`)
})

test('a plain member has no programme', async ({ page }) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme membre'))
  const member = await newUser(unique('Membre'))
  await addMember(team.slug, member, 'MEMBER')

  await signIn(page.context(), member)
  await page.goto(`/equipes/${team.slug}/admin/programme-sorties`)
  // TeamAdminLayout sends whoever does not organize back to the team.
  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}$`))
})
