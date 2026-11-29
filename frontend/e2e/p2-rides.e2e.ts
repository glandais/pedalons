import type { Page } from '@playwright/test'
import type { RideTemplateDto, RideTemplateRequest } from '../src/api/dto'
import { apiPost } from './support/api'
import { calendarEvent, openCalendar } from './support/calendar'
import { parisDaysAhead, parisWallClock, pickDateTime, wallTime } from './support/dates'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { pickIntoEmptyPickerEitherWay } from './support/p2-rides'
import { groupCard, joinGroup, newRide, openRide } from './support/rides'
import { hydrated } from './support/ui'

/**
 * What the P2 audit left out for rides (docs/LEDGER_*.md WEB-7): the leader marked in the
 * participants' modal, a scheduled publication in the past refused by the editor, the calendar
 * paged beyond its preloaded window, and the search of the ride templates.
 *
 * Every test builds its own team (owned by the platform admin: only it adds members directly).
 */

async function ridingTeam(label: string) {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique(`P2 sorties ${label}`))
  const organizer = await newUser(unique('Organisatrice'))
  const member = await newUser(unique('Membre'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  await addMember(team.slug, member)
  return { team, organizer, member }
}

const main = (page: Page) => page.getByRole('main')

test.describe('the participants modal', () => {
  test('marks the group leader among the people, and no one else', async ({ page }) => {
    const { team, organizer, member } = await ridingTeam('meneur')
    const leader = await newUser(unique('Meneuse'))
    const rider = await newUser(unique('Coureur'))
    await addMember(team.slug, leader)
    await addMember(team.slug, rider)
    const led = unique('Groupe mené')
    // A second group: a solo ride lists its people inline (WEB-79), not in a modal.
    const ride = await newRide(organizer, team.slug, unique('Sortie menée'), {
      groups: [{ name: led, leaderId: leader.user.id }, { name: unique('Groupe libre') }],
    })
    await joinGroup(leader, team.slug, ride, led)
    await joinGroup(rider, team.slug, ride, led)

    await signIn(page.context(), member)
    await openRide(page, team.slug, ride)
    const open = groupCard(page, led).getByRole('button', {
      name: 'Voir toutes les personnes inscrites',
    })
    await hydrated(open)
    await open.click()

    const modal = page.getByRole('dialog', { name: led })
    await expect(modal.getByRole('listitem')).toHaveCount(2)
    const leaderRow = modal.getByRole('listitem').filter({ hasText: leader.user.displayName })
    await expect(leaderRow.getByText('Capitaine', { exact: true })).toBeVisible()
    const riderRow = modal.getByRole('listitem').filter({ hasText: rider.user.displayName })
    await expect(riderRow).toBeVisible()
    await expect(riderRow.getByText('Capitaine', { exact: true })).toHaveCount(0)
    // One mark in the whole modal, never on the ride's creator.
    await expect(modal.getByText('Capitaine', { exact: true })).toHaveCount(1)
    await expect(modal.getByText(organizer.user.displayName)).toHaveCount(0)
  })
})

test.describe('a scheduled publication in the past', () => {
  test('is refused by the editor: the error shows and « Créer la sortie » stays disabled', async ({
    page,
  }) => {
    const { team, organizer } = await ridingTeam('programmée passée')
    const rideName = unique('Sortie programmée trop tôt')

    await signIn(page.context(), organizer)
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    await expect(
      main(page).getByRole('heading', { name: 'Créer une sortie', level: 1 })
    ).toBeVisible()
    const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
    await hydrated(title)
    await title.fill(rideName)
    await pickDateTime(
      page,
      main(page).getByRole('button', { name: 'Départ' }),
      parisDaysAhead(4, 9, 0)
    )
    await main(page).getByRole('textbox', { name: 'Nom du groupe' }).fill(unique('Groupe'))
    await expect(main(page).getByRole('radio', { name: 'Brouillon' })).toBeChecked()
    // The form is complete: only the date below may shut its submit (RideEditor disables it on
    // !form.isValid()), otherwise the assertion at the end would hold whatever the date.
    const create = main(page).getByRole('button', { name: 'Créer la sortie' })
    await expect(create).toBeEnabled()
    // Yesterday: the picker offers past days, the form is what refuses them.
    await pickIntoEmptyPickerEitherWay(
      page,
      main(page).getByRole('button', { name: 'Publication programmée' }),
      parisDaysAhead(-1, 9, 0)
    )

    // The form says so under the field and keeps its submit shut: nothing can be sent.
    await expect(
      main(page).getByText('La date de publication doit être dans le futur', { exact: true })
    ).toBeVisible()
    await expect(create).toBeDisabled()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/nouvelle$`))
  })
})

test.describe('the team calendar', () => {
  test('shows a ride far beyond the window it preloads', async ({ page }, testInfo) => {
    // openCalendar's phone path only knows the year button of the current year; nine months out
    // is next year most of the time. The window logic is the same on both layouts.
    test.skip(!!testInfo.project.use.isMobile, 'the phone year view helper pages within one year')
    const { team, organizer, member } = await ridingTeam('calendrier lointain')
    // The window runs to the first of the month seven months ahead: nine months out is past it.
    const day = parisDaysAhead(270, 9, 0)
    const today = parisWallClock(new Date())
    expect(day.year * 12 + day.month - (today.year * 12 + today.month)).toBeGreaterThanOrEqual(8)
    const ride = await newRide(organizer, team.slug, unique('Sortie lointaine'), {
      dateTime: wallTime(day),
    })

    await signIn(page.context(), member)
    await openCalendar(page, team.slug, day)
    await expect(calendarEvent(page, ride.name)).toBeVisible()
  })
})

test.describe('ride templates, searched', () => {
  const template = (name: string): RideTemplateRequest => ({
    name,
    markdown: '',
    visibility: 'TEAM',
    status: 'PUBLISHED',
    groups: [{ name: unique('Groupe') }],
  })

  test('the admin list and the picker of the ride form filter on the name', async ({ page }) => {
    const { team, organizer } = await ridingTeam('modèles recherche')
    const word = unique('Zéphyr').replace(/\s/g, '')
    const wanted = `${word} côtier`
    const others = [unique('Modèle plaine'), unique('Modèle colline')]
    for (const name of [wanted, ...others])
      await apiPost<RideTemplateDto>(
        organizer,
        `/api/teams/${team.slug}/ride-templates`,
        template(name)
      )

    await signIn(page.context(), organizer)
    await page.goto(`/equipes/${team.slug}/admin/modeles-sortie`)
    for (const name of [wanted, ...others])
      await expect(main(page).getByText(name, { exact: true })).toBeVisible()
    await hydrated(main(page).getByRole('link', { name: 'Créer un modèle' }))
    const search = main(page).getByPlaceholder('Rechercher un modèle…')
    await search.fill(word)
    await expect(main(page).getByText(others[0], { exact: true })).toHaveCount(0)
    await expect(main(page).getByText(others[1], { exact: true })).toHaveCount(0)
    await expect(main(page).getByText(wanted, { exact: true })).toBeVisible()

    await search.fill(`${word}-introuvable`)
    await expect(
      main(page).getByRole('heading', { name: 'Aucun modèle pour ces filtres' })
    ).toBeVisible()
    await main(page).getByRole('button', { name: 'Effacer les filtres' }).click()
    for (const name of [wanted, ...others])
      await expect(main(page).getByText(name, { exact: true })).toBeVisible()

    // The picker of the ride form searches the same way.
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    const load = main(page).getByRole('button', { name: 'Charger un modèle' })
    await hydrated(load)
    await load.click()
    const picker = page.getByRole('dialog', { name: 'Choisir un modèle' })
    await expect(picker.getByRole('button').filter({ hasText: others[0] })).toBeVisible()
    await picker.getByPlaceholder('Rechercher un modèle…').fill(word)
    await expect(picker.getByRole('button').filter({ hasText: wanted })).toBeVisible()
    await expect(picker.getByRole('button').filter({ hasText: others[0] })).toHaveCount(0)
    await picker.getByPlaceholder('Rechercher un modèle…').fill(`${word}-introuvable`)
    await expect(picker.getByText('Aucun modèle trouvé')).toBeVisible()
  })
})
