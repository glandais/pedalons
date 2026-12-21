import type { Page } from '@playwright/test'
import type { RideTemplateDto, RideTemplateRequest } from '../src/api/dto'
import { apiPost } from './support/api'
import { wallTimeOf } from './support/dates'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { expectQuery, nextPage, queryOf } from './support/list-pages'
import { groupCard, newRide, openRide, readRide, readTemplates } from './support/rides'
import { stubBasemap } from './support/routes'
import { stubDepartureWeather } from './support/rideRouteMenu'
import { publishSheet, rideTitle, sheetReady } from './support/rideSheet'
import { hydrated, openActionsMenu, toasts } from './support/ui'

/**
 * « Créer une sortie » starts on the « Sur quelle base / Quel jour » screen (docs/LEDGER_*.md
 * WEB-252): from a template, from a recent ride to redo, or blank. These tests cover redoing a
 * ride, with the numbering of the template it came from, and « Enregistrer comme modèle » from a
 * ride's page and from the screen.
 *
 * Every test builds its own team (owned by the platform admin: only it adds members directly).
 */

const main = (page: Page) => page.getByRole('main')

const DAY = 24 * 3600 * 1000

async function ridingTeam(label: string) {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique(`Base ${label}`))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  return { team, organizer }
}

test.describe('the « Sur quelle base » screen', () => {
  test('redoes a recent ride that came from a numbered template', async ({ page }) => {
    const { team, organizer } = await ridingTeam('refaire')
    const templateName = unique('Sortie du dimanche')
    const first = unique('Groupe rapide')
    const second = unique('Groupe tranquille')
    const template = await apiPost<RideTemplateDto>(
      organizer,
      `/api/teams/${team.slug}/ride-templates`,
      {
        name: templateName,
        markdown: '',
        visibility: 'TEAM',
        status: 'PUBLISHED',
        nextNumber: 47,
        groups: [{ name: first }, { name: second }],
      } satisfies RideTemplateRequest
    )
    // A ride born from the template, yesterday: the backend raises the template's counter to 48.
    const original = await newRide(organizer, team.slug, `${templateName} #47`, {
      dateTime: wallTimeOf(Date.now() - DAY),
      templateId: template.id,
      groups: [
        { name: first, maxParticipants: 9 },
        { name: second, maxParticipants: 12 },
      ],
    })
    expect(
      (await readTemplates(organizer, team.slug)).templates.find((t) => t.id === template.id)
        ?.nextNumber
    ).toBe(48)

    await signIn(page.context(), organizer)
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    await expect(
      main(page).getByRole('heading', { name: 'Créer une sortie', level: 1 })
    ).toBeVisible()
    // The template comes first and says what number the next ride takes.
    const templateCard = main(page).getByRole('radio').filter({ hasText: 'Ce sera la sortie #48' })
    await expect(templateCard).toContainText(templateName)
    await expect(templateCard).toBeChecked()

    const recent = main(page).getByRole('radio', { name: `${original.name} ·` })
    await hydrated(recent)
    await recent.click()
    await expect(recent).toBeChecked()
    await main(page).getByRole('button', { name: 'Continuer' }).click()

    // The editor opens filled from the ride, named with the template's next number.
    await expect(page).toHaveURL(
      new RegExp(`/equipes/${team.slug}/sorties/nouvelle\\?from=${original.slug}`)
    )
    await sheetReady(page)
    await expect(rideTitle(page)).toHaveValue(`${templateName} #48`)
    await expect(page.getByTestId(/^sheet-group-\d+$/)).toHaveCount(2)
    await expect(page.getByTestId('sheet-group-0')).toContainText(first)
    await expect(page.getByTestId('sheet-group-1')).toContainText(second)
    await expect(page.getByTestId('sheet-group-1')).toContainText('12')

    await publishSheet(page, team.slug)
    await expect(
      main(page).getByRole('heading', { name: `${templateName} #48`, level: 1 })
    ).toBeVisible()
    await expect(groupCard(page, first).getByText('0/9 personnes')).toBeVisible()

    const slug = new URL(page.url()).pathname.split('/').pop()!
    const copy = await readRide(organizer, team.slug, slug)
    expect(copy.name).toBe(`${templateName} #48`)
    expect(copy.templateId).toBe(template.id)
    expect(copy.groups.map((g) => [g.name, g.maxParticipants])).toEqual([
      [first, 9],
      [second, 12],
    ])
    // The copy is a new ride, in the future, and the template's counter moved on.
    expect(copy.id).not.toBe(original.id)
    expect(new Date(copy.dateTime).getTime()).toBeGreaterThan(Date.now())
    const after = (await readTemplates(organizer, team.slug)).templates.find(
      (t) => t.id === template.id
    )
    expect(after?.nextNumber).toBe(49)
  })

  test('redoes a ride from the menu of its own page (WEB-376)', async ({ page }) => {
    const { team, organizer } = await ridingTeam('refaire depuis la page')
    const group = unique('Groupe')
    const original = await newRide(organizer, team.slug, unique('Sortie à refaire'), {
      groups: [{ name: group, maxParticipants: 9 }],
    })

    await signIn(page.context(), organizer)
    await openRide(page, team.slug, original)
    const menu = await openActionsMenu(page)
    await menu.getByRole('menuitem', { name: 'Refaire cette sortie' }).click()

    await expect(page).toHaveURL(
      new RegExp(`/equipes/${team.slug}/sorties/nouvelle\\?from=${original.slug}`)
    )
    await sheetReady(page)
    await expect(rideTitle(page)).toHaveValue(original.name)
    await expect(page.getByTestId('sheet-group-0')).toContainText(group)
  })

  test('finds the base picked again after « Changer de base », the back button or a reload (WEB-270)', async ({
    page,
  }) => {
    const { team, organizer } = await ridingTeam('base gardée')
    const template = await apiPost<RideTemplateDto>(
      organizer,
      `/api/teams/${team.slug}/ride-templates`,
      {
        name: unique('Sortie du soir'),
        markdown: '',
        visibility: 'TEAM',
        status: 'PUBLISHED',
        groups: [{ name: 'Groupe A' }],
      } satisfies RideTemplateRequest
    )
    // Five more recent rides fill the first page: the template's only ride is alone on the second
    const old = await newRide(organizer, team.slug, unique(template.name), {
      dateTime: `${wallTimeOf(Date.now() - 8 * DAY).slice(0, 10)}T18:30:00`,
      templateId: template.id,
    })
    for (let i = 1; i <= 5; i++) {
      await newRide(organizer, team.slug, unique(`Récente ${i}`), {
        dateTime: wallTimeOf(Date.now() - i * DAY),
      })
    }

    await signIn(page.context(), organizer)
    const screenPath = `/equipes/${team.slug}/sorties/nouvelle`
    await page.goto(screenPath)
    const templateCard = main(page)
      .getByTestId('ride-base-templates')
      .getByRole('radio', { name: template.name })
    const card = main(page)
      .getByTestId('ride-base-recent')
      .getByRole('radio', { name: `${old.name} ·` })
    const proceed = main(page).getByRole('button', { name: 'Continuer' })

    // The day proposed for the template is its last ride's, though the page shown does not have it
    await hydrated(templateCard)
    await expect(templateCard).toBeChecked()
    await expect(card).toHaveCount(0)
    await expect(main(page).getByText('Départ à 18:30, modifiable ensuite.')).toBeVisible()

    const picked = { base: `ride:${old.slug}`, p: '1' }
    const expectPicked = async () => {
      await expectQuery(page, picked)
      await hydrated(card)
      await expect(card).toBeChecked()
      await expect(proceed).toBeEnabled()
    }

    await nextPage(page)
    await card.click()
    await expectPicked()

    await proceed.click()
    await sheetReady(page)
    expect(queryOf(page)).toMatchObject({ from: old.slug, p: '1' })
    await main(page).getByRole('link', { name: 'Changer de base' }).click()
    await expectPicked()

    await proceed.click()
    await sheetReady(page)
    await page.goBack()
    await expectPicked()

    await page.reload()
    await expectPicked()
  })
})

test.describe('« Enregistrer comme modèle »', () => {
  test('from the ride page: the name loses its number, which becomes the next one', async ({
    page,
  }) => {
    const { team, organizer } = await ridingTeam('modèle depuis la page')
    const base = unique('Sortie du mardi')
    const ride = await newRide(organizer, team.slug, `${base} #47`, {
      groups: [{ name: 'Groupe A', maxParticipants: 7 }],
    })

    await signIn(page.context(), organizer)
    await openRide(page, team.slug, ride)
    await (
      await openActionsMenu(page)
    )
      .getByRole('menuitem', { name: 'Enregistrer comme modèle' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Enregistrer comme modèle' })
    await expect(dialog.getByRole('textbox', { name: 'Nom du modèle' })).toHaveValue(base)
    await expect(
      dialog.getByRole('textbox', { name: 'Numéro de la prochaine sortie' })
    ).toHaveValue('48')
    await dialog.getByRole('button', { name: 'Enregistrer le modèle' }).click()
    await expect(dialog).toBeHidden()
    await expect(
      toasts(page).filter({ hasText: `Le modèle « ${base} » est enregistré.` })
    ).toBeVisible()

    const saved = (await readTemplates(organizer, team.slug)).templates.find((t) => t.name === base)
    expect(saved?.nextNumber).toBe(48)
    expect(saved?.groups.map((g) => [g.name, g.maxParticipants])).toEqual([['Groupe A', 7]])

    // The templates page lists it, with the number of the next ride.
    await page.goto(`/equipes/${team.slug}/admin/modeles-sortie`)
    const card = main(page)
      .locator('.mantine-Paper-root')
      .filter({ has: page.getByText(base, { exact: true }) })
    await expect(card).toContainText('prochaine sortie #48')
  })

  test('from the screen: a recent ride, the template appears as a base', async ({ page }) => {
    const { team, organizer } = await ridingTeam('modèle depuis écran')
    const base = unique('Sortie du jeudi')
    const ride = await newRide(organizer, team.slug, `${base} #9`, {
      dateTime: wallTimeOf(Date.now() - DAY),
    })

    await signIn(page.context(), organizer)
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    const save = main(page).getByRole('button', {
      name: `Enregistrer la sortie « ${ride.name} » comme modèle`,
    })
    await hydrated(save)
    await save.click()
    const dialog = page.getByRole('dialog', { name: 'Enregistrer comme modèle' })
    await expect(dialog.getByRole('textbox', { name: 'Nom du modèle' })).toHaveValue(base)
    await expect(
      dialog.getByRole('textbox', { name: 'Numéro de la prochaine sortie' })
    ).toHaveValue('10')
    await dialog.getByRole('button', { name: 'Enregistrer le modèle' }).click()
    await expect(dialog).toBeHidden()

    // The screen lists the new template and the number its next ride takes.
    await expect(
      main(page).getByRole('radio').filter({ hasText: 'Ce sera la sortie #10' })
    ).toContainText(base)
    const saved = (await readTemplates(organizer, team.slug)).templates.find((t) => t.name === base)
    expect(saved?.nextNumber).toBe(10)

    await page.goto(`/equipes/${team.slug}/admin/modeles-sortie`)
    await expect(main(page).getByText(base, { exact: true })).toBeVisible()
  })
})

/**
 * The same screen, with the ride sheet behind its flag (docs/LEDGER_*.md WEB-277): the sheet
 * saves a draft as it goes, so the template's counter and the groups' ids are met in another order.
 */

test.describe('with the ride sheet', () => {
  test('a ride made from a template takes the next number; an edit made while the draft is being created is saved too (WEB-263)', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await ridingTeam('feuille depuis modèle')
    const templateName = unique('Sortie du samedi')
    const first = unique('Groupe un')
    const second = unique('Groupe deux')
    const template = await apiPost<RideTemplateDto>(
      organizer,
      `/api/teams/${team.slug}/ride-templates`,
      {
        name: templateName,
        markdown: '',
        visibility: 'TEAM',
        status: 'PUBLISHED',
        nextNumber: 12,
        groups: [{ name: first }, { name: second }],
      } satisfies RideTemplateRequest
    )
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    // The creation answers late, so that an edit is made while it is in flight
    let postSeen = false
    await page.route(
      (url) => url.pathname === `/api/teams/${team.slug}/rides`,
      async (route) => {
        if (route.request().method() !== 'POST') return route.continue()
        postSeen = true
        await new Promise((resolve) => setTimeout(resolve, 1_500))
        await route.continue()
      }
    )

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    const card = main(page).getByRole('radio').filter({ hasText: 'Ce sera la sortie #12' })
    await expect(card).toContainText(templateName)
    await hydrated(card)
    await expect(card).toBeChecked()
    await main(page).getByRole('button', { name: 'Continuer' }).click()

    const add = page.getByTestId('sheet-add-group')
    await expect(add).toBeVisible()
    await hydrated(add)
    const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
    await expect(title).toHaveValue(`${templateName} #12`)
    await expect(main(page).getByRole('textbox', { name: 'Nom du groupe' })).toHaveCount(0)

    // Leaving a changed name creates the draft (an untouched one waits for « Publier »); the next
    // edit is made while the POST is held back
    const renamed = `${templateName} #12 bis`
    const edited = `${templateName} #12 ter`
    await title.fill(renamed)
    await title.blur()
    await expect.poll(() => postSeen).toBe(true)
    await title.fill(edited)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/[^/]+/modifier$`))
    await expect(page.getByTestId('sheet-footer-state')).toContainText(/^Enregistré à \d{2}:\d{2}$/)
    const slug = new URL(page.url()).pathname.split('/').at(-2) as string
    await expect.poll(async () => (await readRide(organizer, team.slug, slug)).name).toBe(edited)
    const draft = await readRide(organizer, team.slug, slug)
    expect(draft.status).toBe('DRAFT')
    expect(draft.templateId).toBe(template.id)
    expect(draft.groups.map((g) => g.name)).toEqual([first, second])

    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/${slug}$`))
    expect((await readRide(organizer, team.slug, slug)).status).toBe('PUBLISHED')
    // The template's counter moved on once, whatever the number of saves
    expect(
      (await readTemplates(organizer, team.slug)).templates.find((t) => t.id === template.id)
        ?.nextNumber
    ).toBe(13)
  })

  test('redoing a ride through the sheet names the copy with the template’s next number', async ({
    context,
    page,
  }) => {
    const { team, organizer } = await ridingTeam('feuille refaire')
    const templateName = unique('Sortie du dimanche')
    const groupName = unique('Groupe rapide')
    const template = await apiPost<RideTemplateDto>(
      organizer,
      `/api/teams/${team.slug}/ride-templates`,
      {
        name: templateName,
        markdown: '',
        visibility: 'TEAM',
        status: 'PUBLISHED',
        nextNumber: 47,
        groups: [{ name: groupName }],
      } satisfies RideTemplateRequest
    )
    const original = await newRide(organizer, team.slug, `${templateName} #47`, {
      dateTime: wallTimeOf(Date.now() - DAY),
      templateId: template.id,
      groups: [{ name: groupName, maxParticipants: 9 }],
    })
    await signIn(context, organizer)
    await stubBasemap(page)
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    const recent = main(page).getByRole('radio', { name: `${original.name} ·` })
    await hydrated(recent)
    await recent.click()
    await main(page).getByRole('button', { name: 'Continuer' }).click()
    const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
    await expect(title).toHaveValue(`${templateName} #48`)
    await hydrated(page.getByTestId('sheet-add-group'))

    await page.getByTestId('sheet-publish').click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/(?!nouvelle)[^/]+$`))
    const slug = new URL(page.url()).pathname.split('/').at(-1) as string
    const copy = await readRide(organizer, team.slug, slug)
    expect(copy.name).toBe(`${templateName} #48`)
    expect(copy.templateId).toBe(template.id)
    expect(copy.groups.map((g) => [g.name, g.maxParticipants])).toEqual([[groupName, 9]])
    expect(
      (await readTemplates(organizer, team.slug)).templates.find((t) => t.id === template.id)
        ?.nextNumber
    ).toBe(49)
  })
})
