import type { Page } from '@playwright/test'
import type {
  PlaceDetailDto,
  PlaceListResponse,
  PlaceRequest,
  RideTemplateDto,
  RideTemplateRequest,
} from '../src/api/dto'
import { apiGet, apiPost, type AuthResponse } from './support/api'
import {
  addMember,
  getTeam,
  newTeam,
  newUser,
  roleSession,
  signIn,
  updateTeam,
} from './support/data'
import { expect, test, unique } from './support/fixtures'
import { nameNewRide, rideTitle, sheetReady } from './support/rideSheet'
import { newRide, openRide, readRide, readTemplates } from './support/rides'
import { stubBasemap } from './support/routes'
import { hydrated, toasts } from './support/ui'

/**
 * The start and end places a ride is proposed: those of its template (docs/LEDGER_*.md API-233),
 * or the team's default ones for a ride made without a template (docs/LEDGER_*.md API-234), until
 * one of them is deleted — and a place created from the field that picks one.
 *
 * Every test builds its own team.
 */

const main = (page: Page) => page.getByRole('main')

const newPlace = (
  by: AuthResponse,
  teamSlug: string,
  label: string,
  overrides: Partial<PlaceRequest> = {}
) =>
  apiPost<PlaceDetailDto>(by, `/api/teams/${teamSlug}/places`, {
    name: unique(label),
    startPlace: true,
    endPlace: true,
    ...overrides,
  } satisfies PlaceRequest)

const newTemplate = (
  by: AuthResponse,
  teamSlug: string,
  name: string,
  overrides: Partial<RideTemplateRequest> = {}
) =>
  apiPost<RideTemplateDto>(by, `/api/teams/${teamSlug}/ride-templates`, {
    name,
    markdown: '',
    visibility: 'TEAM',
    status: 'PUBLISHED',
    groups: [{ name: 'Groupe A' }],
    ...overrides,
  } satisfies RideTemplateRequest)

/** A team and one of its organizers, who is not an administrator. */
async function organizedTeam(label: string) {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique(label))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  return { owner, team, organizer }
}

/** The field under `label`: its innermost stack, the last of those that hold the label. */
const placeField = (page: Page, label: string) =>
  main(page)
    .locator('.mantine-Stack-root')
    .filter({ has: page.getByText(label, { exact: true }) })
    .last()

/** The button that shows the field's place and opens its list. */
const placeButton = (page: Page, label: string) =>
  placeField(page, label).getByRole('button').first()

const NO_PLACE = 'Choisir un lieu'

async function openPlaces(page: Page, label: string) {
  const button = placeButton(page, label)
  await hydrated(button)
  await button.click()
}

async function pickPlace(page: Page, label: string, place: PlaceDetailDto) {
  await openPlaces(page, label)
  await page.getByRole('option').filter({ hasText: place.name }).click()
  await expect(placeButton(page, label)).toContainText(place.name)
}

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

test.describe("a ride template's places", () => {
  test('an organizer sets them, and a ride made from the template takes them', async ({ page }) => {
    const { team, organizer } = await organizedTeam('Lieux du modèle')
    const start = await newPlace(organizer, team.slug, 'Parvis', { endPlace: false })
    const end = await newPlace(organizer, team.slug, 'Brasserie', { startPlace: false })
    const name = unique('Modèle aux lieux')
    await signIn(page.context(), organizer)

    await page.goto(`/equipes/${team.slug}/admin/modeles-sortie`)
    const create = main(page).getByRole('link', { name: 'Créer un modèle' }).first()
    await hydrated(create)
    await create.click()
    const nameInput = main(page).getByRole('textbox', { name: 'Nom du modèle' })
    await hydrated(nameInput)
    await nameInput.fill(name)
    await main(page).getByRole('textbox', { name: 'Nom du groupe' }).first().fill('Groupe A')

    // Each field offers only the places of its use.
    await openPlaces(page, 'Lieu de départ')
    const offered = (place: PlaceDetailDto) =>
      page.getByRole('option').filter({ hasText: place.name })
    await expect(offered(start)).toBeVisible()
    await expect(offered(end)).toHaveCount(0)
    await offered(start).click()
    await expect(placeButton(page, 'Lieu de départ')).toContainText(start.name)
    await pickPlace(page, "Lieu d'arrivée", end)
    await main(page).getByRole('button', { name: 'Créer le modèle' }).click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/modeles-sortie$`))

    const [template] = (await readTemplates(organizer, team.slug)).templates
    expect(template.startPlace?.id).toBe(start.id)
    expect(template.endPlace?.id).toBe(end.id)

    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?template=${template.slug}`)
    await sheetReady(page)
    await expect(rideTitle(page)).toHaveValue(name)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(start.name)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(end.name)
    const slug = await nameNewRide(page, team.slug, unique('Sortie du modèle'))
    const ride = await readRide(organizer, team.slug, slug)
    expect(ride.startPlace?.id).toBe(start.id)
    expect(ride.endPlace?.id).toBe(end.id)
  })

  test('taking one off a template erases it, the other stays', async ({ page }) => {
    const { team, organizer } = await organizedTeam('Lieu retiré')
    const start = await newPlace(organizer, team.slug, 'Parvis')
    const end = await newPlace(organizer, team.slug, 'Brasserie')
    await newTemplate(organizer, team.slug, unique('Modèle'), {
      startPlaceId: start.id,
      endPlaceId: end.id,
    })
    await signIn(page.context(), organizer)

    await page.goto(`/equipes/${team.slug}/admin/modeles-sortie`)
    const edit = main(page).getByRole('link', { name: 'Modifier' })
    await hydrated(edit)
    await edit.click()
    await expect(placeButton(page, 'Lieu de départ')).toContainText(start.name)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(end.name)
    const clear = placeField(page, "Lieu d'arrivée").getByRole('button', { name: 'Effacer' })
    await hydrated(clear)
    await clear.click()
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(NO_PLACE)
    await main(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/modeles-sortie$`))

    const [template] = (await readTemplates(organizer, team.slug)).templates
    expect(template.startPlace?.id).toBe(start.id)
    expect(template.endPlace ?? null).toBeNull()
  })
})

test.describe("the team's default places", () => {
  test('a team created with its meeting point proposes it to the first blank ride', async ({
    page,
  }) => {
    const owner = await newUser(unique('Admin lieu de rendez-vous'))
    const name = unique('Local du club')
    const rennes = {
      id: 'e2e-rennes',
      displayName: 'Rennes, Ille-et-Vilaine, Bretagne, France métropolitaine, France',
      lat: 48.1113387,
      lon: -1.6800198,
    }
    await page.route(
      (url) => url.pathname === '/api/geocode/search',
      (route) => route.fulfill({ json: [rennes] })
    )
    await signIn(page.context(), owner)
    await page.goto('/equipes/nouvelle')
    const form = main(page).locator('form')
    const nameInput = form.getByRole('textbox', { name: "Nom de l'équipe" })
    await hydrated(nameInput)
    await nameInput.fill(unique('Équipe au local'))
    await expect(
      form.getByRole('checkbox', { name: "C'est aussi le point de rendez-vous de nos sorties" })
    ).toHaveCount(0)
    await form.getByRole('textbox', { name: 'Localisation', exact: true }).fill('Rennes')
    await form.getByRole('button', { name: rennes.displayName }).first().click()
    await form
      .getByRole('checkbox', { name: "C'est aussi le point de rendez-vous de nos sorties" })
      .check()
    await form.getByRole('textbox', { name: /^Nom du lieu/ }).fill(name)
    await form.getByRole('button', { name: "Créer l'équipe" }).click()
    await expect(page.getByText('Équipe créée avec succès', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/equipes\/(?!nouvelle$)[^/]+$/)
    const slug = new URL(page.url()).pathname.split('/').at(-1)!

    const saved = await getTeam(owner, slug)
    expect(saved.defaultStartPlace?.name).toBe(name)
    expect(saved.defaultEndPlace?.name).toBe(name)

    await page.goto(`/equipes/${slug}/sorties/nouvelle`)
    await sheetReady(page)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(name)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(name)
  })

  test('an administrator sets them; moving the team to the start place is only proposed', async ({
    page,
  }) => {
    const owner = await newUser(unique('Admin lieux'))
    const team = await newTeam(owner, unique('Lieux par défaut'))
    const at = (lon: number, lat: number): Partial<PlaceRequest> => ({
      geometry: { type: 'Point', coordinates: [lon, lat] },
    })
    const first = await newPlace(owner, team.slug, 'Parvis', at(1.4875, 48.4469))
    const second = await newPlace(owner, team.slug, 'Local', at(1.5, 48.5))
    const end = await newPlace(owner, team.slug, 'Brasserie', at(1.6, 48.6))
    await signIn(page.context(), owner)

    const startLabel = 'Lieu de départ par défaut'
    const endLabel = "Lieu d'arrivée par défaut"
    const proposal = page.getByTestId('team-default-start-location-proposal')
    const save = async () => {
      await main(page).locator('form').getByRole('button', { name: 'Enregistrer' }).click()
      await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/parametres$`))
    }

    // Declined: the places are saved, the team does not move.
    await page.goto(`/equipes/${team.slug}/admin/parametres/departs`)
    await pickPlace(page, endLabel, end)
    await expect(proposal, 'only the start place moves the team').toHaveCount(0)
    await pickPlace(page, startLabel, first)
    await expect(proposal).toBeVisible()
    await proposal.getByRole('button', { name: 'Garder la localisation actuelle' }).click()
    await expect(proposal).toHaveCount(0)
    await save()
    let saved = await getTeam(owner, team.slug)
    expect(saved.defaultStartPlace?.id).toBe(first.id)
    expect(saved.defaultEndPlace?.id).toBe(end.id)
    expect(saved.geometry ?? null).toBeNull()

    // Accepted, on another start place: the team takes its position.
    await page.goto(`/equipes/${team.slug}/admin/parametres/departs`)
    await expect(placeButton(page, startLabel)).toContainText(first.name)
    await expect(placeButton(page, endLabel)).toContainText(end.name)
    await expect(proposal, 'nothing changed yet: nothing proposed').toHaveCount(0)
    await pickPlace(page, startLabel, second)
    await proposal
      .getByRole('button', { name: "Utiliser ce lieu comme localisation de l'équipe" })
      .click()
    await expect(proposal).toHaveCount(0)
    await save()
    saved = await getTeam(owner, team.slug)
    expect(saved.defaultStartPlace?.id).toBe(second.id)
    expect(saved.geometry).toMatchObject({ type: 'Point', coordinates: [1.5, 48.5] })

    // The end cleared: gone for good, the start stays.
    await page.goto(`/equipes/${team.slug}/admin/parametres/departs`)
    await expect(placeButton(page, endLabel)).toContainText(end.name)
    const clear = placeField(page, endLabel).getByRole('button', { name: 'Effacer' })
    await hydrated(clear)
    await clear.click()
    await expect(placeButton(page, endLabel)).toContainText(NO_PLACE)
    await save()
    saved = await getTeam(owner, team.slug)
    expect(saved.defaultStartPlace?.id).toBe(second.id)
    expect(saved.defaultEndPlace ?? null).toBeNull()
  })

  test('a ride made without a template takes them; one made from a template does not', async ({
    page,
  }) => {
    const { owner, team, organizer } = await organizedTeam('Lieux repris')
    const start = await newPlace(organizer, team.slug, 'Parvis')
    const end = await newPlace(organizer, team.slug, 'Brasserie')
    await updateTeam(owner, team, { defaultStartPlaceId: start.id, defaultEndPlaceId: end.id })
    await signIn(page.context(), organizer)

    // Nothing to start from yet: the sheet opens at once.
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    await sheetReady(page)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(start.name)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(end.name)
    const blankSlug = await nameNewRide(page, team.slug, unique('Sortie sans modèle'))
    const blank = await readRide(organizer, team.slug, blankSlug)
    expect(blank.startPlace?.id).toBe(start.id)
    expect(blank.endPlace?.id).toBe(end.id)

    const template = await newTemplate(organizer, team.slug, unique('Modèle sans lieu'))
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle?template=${template.slug}`)
    await sheetReady(page)
    await expect(rideTitle(page)).toHaveValue(template.name)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(NO_PLACE)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(NO_PLACE)
    const templateSlug = await nameNewRide(page, team.slug, unique('Sortie du modèle'))
    const fromTemplate = await readRide(organizer, team.slug, templateSlug)
    expect(fromTemplate.startPlace ?? null).toBeNull()
    expect(fromTemplate.endPlace ?? null).toBeNull()
  })

  test('a place created from the field is picked, and does not submit the form around it', async ({
    page,
  }) => {
    const { team, organizer } = await organizedTeam('Lieu créé')
    await signIn(page.context(), organizer)
    await page.goto(`/equipes/${team.slug}/sorties/nouvelle`)
    await sheetReady(page)

    const name = unique('Fontaine')
    await openPlaces(page, 'Lieu de départ')
    await page.getByPlaceholder('Rechercher un lieu de départ...').fill(name)
    await page.getByRole('button', { name: `Créer « ${name} »` }).click()
    const dialog = page.getByRole('dialog', { name: 'Créer un lieu' })
    await expect(dialog.getByRole('textbox', { name: 'Nom' })).toHaveValue(name)
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(name)
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/sorties/nouvelle$`))

    const slug = await nameNewRide(page, team.slug, unique('Sortie à la fontaine'))
    expect((await readRide(organizer, team.slug, slug)).startPlace?.name).toBe(name)
  })

  test('a place created from the settings is picked, and the team is only saved when asked', async ({
    page,
  }) => {
    const owner = await newUser(unique('Admin lieu créé'))
    const team = await newTeam(owner, unique('Lieu créé aux paramètres'))
    await signIn(page.context(), owner)
    // The place form sits inside the team's: its submit must stay its own (API-234).
    const teamSaves: string[] = []
    page.on('request', (request) => {
      if (
        request.method() === 'PUT' &&
        new URL(request.url()).pathname === `/api/teams/${team.slug}`
      )
        teamSaves.push(request.url())
    })

    const label = 'Lieu de départ par défaut'
    const name = unique('Place du marché')
    await page.goto(`/equipes/${team.slug}/admin/parametres/departs`)
    await openPlaces(page, label)
    await page.locator('.mantine-Combobox-dropdown:visible').getByRole('textbox').fill(name)
    await page.getByRole('button', { name: `Créer « ${name} »` }).click()
    const dialog = page.getByRole('dialog', { name: 'Créer un lieu' })
    await expect(dialog.getByRole('textbox', { name: 'Nom' })).toHaveValue(name)
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(placeButton(page, label)).toContainText(name)
    expect(teamSaves).toEqual([])
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/parametres/departs$`))

    await main(page).getByRole('button', { name: 'Enregistrer', exact: true }).first().click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/admin/parametres$`))
    expect(teamSaves).toHaveLength(1)
    expect((await getTeam(owner, team.slug)).defaultStartPlace?.name).toBe(name)
  })

  test('a default place deleted, the next ride is saved without it', async ({ page }) => {
    const owner = await newUser(unique('Admin lieu supprimé'))
    // Without trips, « Créer une sortie » is a plain link on the agenda.
    const team = await newTeam(owner, unique('Lieu supprimé'), { enableTrips: false })
    const gone = await newPlace(owner, team.slug, 'Départ condamné')
    const end = await newPlace(owner, team.slug, 'Arrivée du club')
    await updateTeam(owner, team, {
      enableTrips: false,
      defaultStartPlaceId: gone.id,
      defaultEndPlaceId: end.id,
    })
    await signIn(page.context(), owner)

    // One document from here to the ride: what the site holds of the team in memory is the subject.
    await page.goto(`/equipes/${team.slug}/agenda`)
    const create = main(page).locator(`a[href="/equipes/${team.slug}/sorties/nouvelle"]`).first()
    const manage = page.getByRole('link', { name: 'Gérer', exact: true })
    await hydrated(manage)
    await manage.click()
    await page
      .getByRole('navigation', { name: "Navigation de la gestion de l'équipe" })
      .getByRole('link', { name: 'Lieux', exact: true })
      .click()
    await expect(page).toHaveURL(/\/admin\/lieux$/)
    await page.evaluate(() => Object.assign(window, { __sameDocument: true }))

    // The list is sorted by name: « Arrivée » comes first, « Départ » second.
    await expect(main(page).getByText(gone.name)).toBeVisible()
    await main(page).getByRole('button', { name: 'Supprimer le lieu' }).nth(1).click()
    await page
      .getByRole('dialog', { name: 'Supprimer le lieu' })
      .getByRole('button', { name: 'Supprimer', exact: true })
      .click()
    await expect(toasts(page).filter({ hasText: 'Lieu supprimé avec succès' })).toBeVisible()
    const { places } = await apiGet<PlaceListResponse>(owner, `/api/teams/${team.slug}/places`)
    expect(places.map((p) => p.id)).toEqual([end.id])

    // Back to the agenda, then « Créer une sortie », the team still in the cache.
    // One step at a time: a second step back before the first has landed would go past the agenda.
    for (let step = 0; step < 3 && !/\/agenda$/.test(new URL(page.url()).pathname); step++) {
      const here = page.url()
      await page.goBack()
      await expect(page).not.toHaveURL(here)
    }
    await expect(page).toHaveURL(/\/agenda$/)
    await create.click()
    await sheetReady(page)
    expect(
      await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument),
      'precondition: no reload on the way'
    ).toBe(true)
    await expect(placeButton(page, "Lieu d'arrivée")).toContainText(end.name)
    await expect(placeButton(page, 'Lieu de départ')).toContainText(NO_PLACE)
    const slug = await nameNewRide(page, team.slug, unique('Sortie après suppression'))
    const ride = await readRide(owner, team.slug, slug)
    expect(ride.startPlace ?? null).toBeNull()
    expect(ride.endPlace?.id).toBe(end.id)
  })
})

test.describe("a place's internal notes", () => {
  test('an administrator types them, sees them in the list, and the API keeps them', async ({
    page,
  }) => {
    const owner = await newUser(unique('Admin notes'))
    const team = await newTeam(owner, unique('Notes de lieu'))
    const place = await newPlace(owner, team.slug, 'Local')
    await signIn(page.context(), owner)

    await page.goto(`/equipes/${team.slug}/admin/lieux`)
    const row = main(page).getByText(place.name)
    await hydrated(row)
    await main(page).getByRole('button', { name: 'Modifier' }).click()
    const dialog = page.getByRole('dialog', { name: 'Modifier le lieu' })
    await dialog
      .getByRole('textbox', { name: /Notes internes/ })
      .fill('Code 1234\nSonner deux fois')
    await dialog.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(toasts(page).filter({ hasText: 'Lieu mis à jour avec succès' })).toBeVisible()

    await expect(main(page).getByText('Code 1234')).toBeVisible()
    await expect(main(page).getByText('Sonner deux fois')).toBeVisible()
    const { places } = await apiGet<PlaceListResponse>(owner, `/api/teams/${team.slug}/places`)
    expect(places.find((p) => p.id === place.id)?.notes).toBe('Code 1234\nSonner deux fois')
  })

  test('an organizer reads them from an info icon on the ride page and in the sheet; a member has none', async ({
    page,
  }) => {
    const owner = await newUser(unique('Admin info'))
    const team = await newTeam(owner, unique('Info de lieu'))
    const place = await newPlace(owner, team.slug, 'Local', {
      notes: 'Code 1234\nSonner deux fois',
    })
    const ride = await newRide(owner, team.slug, unique('Sortie notes'), {
      startPlaceId: place.id,
    })
    const member = await newUser(unique('Membre info'))
    await addMember(team.slug, member)
    await stubBasemap(page)

    // The organizer: the icon opens the notes.
    await signIn(page.context(), owner)
    await openRide(page, team.slug, ride)
    const info = page.getByRole('button', { name: `Notes internes sur ${place.name}` })
    await hydrated(info)
    await info.click()
    const dialog = page.getByRole('dialog', { name: `Notes internes · ${place.name}` })
    await expect(dialog.getByTestId('place-notes-text')).toContainText('Code 1234')
    await expect(dialog.getByTestId('place-notes-text')).toContainText('Sonner deux fois')

    // The same icon beside the start place of the ride sheet.
    await page.goto(`/equipes/${team.slug}/sorties/${ride.slug}/modifier`)
    await expect(
      placeField(page, 'Lieu de départ').getByRole('button', {
        name: `Notes internes sur ${place.name}`,
      })
    ).toBeVisible()

    // A member: no icon, and no request for the place at all.
    await page.context().clearCookies()
    await signIn(page.context(), member)
    const placeRequests: string[] = []
    page.on('request', (r) => {
      if (r.url().includes(`/api/teams/${team.slug}/places/`)) placeRequests.push(r.url())
    })
    await openRide(page, team.slug, ride)
    await expect(page.getByText(place.name).first()).toBeVisible()
    await expect(page.getByTestId('place-notes-info')).toHaveCount(0)
    expect(placeRequests).toEqual([])
  })
})
