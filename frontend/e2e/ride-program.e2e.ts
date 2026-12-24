import type { Page } from '@playwright/test'
import type {
  GeneratedRouteDto,
  PublicationListResponse,
  RideDto,
  RouteDetailDto,
  RouteGeneratorCatalogResponse,
  RideSeriesRequest,
  RideSeriesResponse,
  RideTemplateDto,
  RideTemplateRequest,
} from '../src/api/dto'
import { encode2 } from '../src/lib/polyline'
import { apiDelete, apiGet, apiPost } from './support/api'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide, readTemplates } from './support/rides'
import { START_LAT, START_LON, startPlaceOf } from './support/rideRouteMenu'
import { rideTitle, sheetReady } from './support/rideSheet'
import { newRoute, stubBasemap, windingTrack } from './support/routes'
import { hydrated, toasts } from './support/ui'

/**
 * A programme of rides from a template (docs/LEDGER_*.md WEB-254): an organizer schedules four
 * dates in one go, reads them in the table « dates × groupes » with their routes to come, and opens
 * the first one's sheet; then gives a group its route from the table, the one ridden the longest ago
 * being offered first. The team is built by the platform admin, who alone adds members directly.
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

test('an organizer schedules the publication of each ride (WEB-410)', async ({ page }) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme publication'))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  const template = await apiPost<RideTemplateDto>(
    organizer,
    `/api/teams/${team.slug}/ride-templates`,
    {
      name: unique('Sortie du dimanche'),
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      nextNumber: 1,
      groups: [{ name: 'Rapide' }],
    } satisfies RideTemplateRequest
  )

  await signIn(page.context(), organizer)
  await page.goto(`/equipes/${team.slug}/admin/programme-sorties?template=${template.slug}`)
  const first = main(page).getByLabel('Première date et heure')
  await hydrated(first)
  const count = main(page).getByLabel('Nombre de dates')
  await count.fill('4')
  // The first date proposed is at least a day ahead: 0 days at 00:01 is then still to come.
  await main(page)
    .getByRole('checkbox', { name: 'Programmer la publication de chaque sortie' })
    .check()
  await main(page).getByLabel('Jours avant la sortie').fill('0')
  await main(page).getByLabel('Heure de publication').fill('00:01')
  await expect(page.getByTestId('ride-program-publication')).toHaveCount(4)
  await expect(page.getByTestId('ride-program-unscheduled')).toBeHidden()
  await page.getByTestId('ride-program-submit').click()

  await expect(toasts(page).filter({ hasText: 'Publication programmée : 4 sur 4.' })).toBeVisible()
  const rows = page.getByTestId('ride-program-row')
  await expect(rows).toHaveCount(4)
  await expect(rows.getByText('Publication programmée pour le')).toHaveCount(4)

  const list = await apiGet<PublicationListResponse>(
    organizer,
    `/api/teams/${team.slug}/publications?type=RIDE&template=${template.id}&size=10`
  )
  const rides = list.publications as RideDto[]
  expect(rides.map((r) => r.status)).toEqual(['DRAFT', 'DRAFT', 'DRAFT', 'DRAFT'])
  expect(new Set(rides.map((r) => r.publishAt)).size).toBe(4)
})

test('an organizer chooses a route from the table, the one ridden the longest ago first', async ({
  page,
}) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme parcours'))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  const day = 24 * 3600 * 1000
  const recent = await newRoute(organizer, team.slug, unique('Les monts'), windingTrack(120))
  const old = await newRoute(organizer, team.slug, unique('Le lac'), windingTrack(120))
  for (const [route, weeks] of [
    [recent, 1],
    [old, 3],
  ] as const) {
    await newRide(organizer, team.slug, unique('Sortie passée'), {
      dateTime: wallTimeOf(Date.now() - weeks * 7 * day),
      groups: [{ name: 'Rapide', routeSlug: route.slug }],
    })
  }
  // No start place: the whole library is offered, wherever the routes leave from.
  const template = await apiPost<RideTemplateDto>(
    organizer,
    `/api/teams/${team.slug}/ride-templates`,
    {
      name: unique('Sortie du dimanche'),
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      nextNumber: 1,
      groups: [{ name: 'Rapide' }, { name: 'Tranquille' }],
    } satisfies RideTemplateRequest
  )
  const { rides } = await apiPost<RideSeriesResponse>(
    organizer,
    `/api/teams/${team.slug}/ride-templates/${template.slug}/rides`,
    { dateTimes: [wallTimeOf(Date.now() + 7 * day)] } satisfies RideSeriesRequest
  )

  await signIn(page.context(), organizer)
  await page.goto(`/equipes/${team.slug}/admin/programme-sorties?template=${template.slug}`)
  const row = page.getByTestId('ride-program-row')
  const choose = row.getByRole('button', { name: /^Choisir un parcours pour Tranquille/ })
  await hydrated(choose)
  await choose.click()

  const panel = page.getByTestId('programme-route-panel')
  const offered = panel.locator('[data-testid^="sheet-panel-row-"]')
  await expect(offered).toHaveCount(2)
  await expect(offered.first()).toContainText(old.name)
  await expect(offered.first()).toContainText('Roulé il y a 3 semaines')
  await expect(offered.last()).toContainText(recent.name)
  await page.getByTestId(`sheet-panel-use-${old.slug}`).click()

  await expect(panel).toBeHidden()
  await expect(row.getByRole('link', { name: old.name })).toBeVisible()
  // The other group still waits for its own.
  await expect(row.getByText('Parcours à venir')).toHaveCount(1)
  await expect(row.getByRole('button', { name: /^Choisir un parcours pour Rapide/ })).toBeVisible()

  const saved = await readRide(organizer, team.slug, rides[0].slug)
  expect(saved.status).toBe('DRAFT')
  expect(saved.publishAt ?? null).toBeNull()
  expect(saved.groups.map((g) => [g.name, g.routeSlug ?? null])).toEqual([
    ['Rapide', null],
    ['Tranquille', old.slug],
  ])
})

test('an organizer puts a proposal of the night into the programme', async ({ page }) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme à étudier'))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  const place = await startPlaceOf(owner, team.slug)
  const day = 24 * 3600 * 1000
  const template = await apiPost<RideTemplateDto>(
    organizer,
    `/api/teams/${team.slug}/ride-templates`,
    {
      name: unique('Sortie du samedi'),
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      nextNumber: 1,
      startPlaceId: place.id,
      groups: [{ name: 'Rapide', practice: 'ROAD' }],
    } satisfies RideTemplateRequest
  )
  const { rides } = await apiPost<RideSeriesResponse>(
    organizer,
    `/api/teams/${team.slug}/ride-templates/${template.slug}/rides`,
    { dateTimes: [wallTimeOf(Date.now() + 7 * day)] } satisfies RideSeriesRequest
  )

  // The night's catalog ships off: the e2e stack serves nothing, it is answered here, from the
  // ride's start (the usual one), with two loops towards N and E.
  const loops: GeneratedRouteDto[] = [0, 0.003].map((shift) => {
    const line = windingTrack(120).map(([lat, lon]) => [lon, lat + shift])
    const lons = line.map((c) => c[0])
    const lats = line.map((c) => c[1])
    return {
      polyline: encode2(line),
      fingerprint: encode2(line).slice(0, 16),
      distanceM: 6000,
      ascentM: 40,
      descentM: 40,
      teamShare: 0.5,
      unpavedShare: 0,
      sharedM: 0,
      crossings: 0,
      bounds: {
        minLon: Math.min(...lons),
        maxLon: Math.max(...lons),
        minLat: Math.min(...lats),
        maxLat: Math.max(...lats),
      },
    }
  })
  const queries: URLSearchParams[] = []
  await page.route('**/api/teams/*/route-generator/catalog?*', async (route) => {
    queries.push(new URL(route.request().url()).searchParams)
    await route.fulfill({
      json: {
        type: 'ROAD',
        distanceKm: 50,
        start: { lat: START_LAT, lng: START_LON },
        preparedAt: '2026-12-17T03:10:00Z',
        routes: [
          { bearing: 'N', route: loops[0] },
          { bearing: 'E', route: loops[1] },
        ],
      } satisfies RouteGeneratorCatalogResponse,
    })
  })
  await stubBasemap(page)

  await signIn(page.context(), organizer)
  await page.goto(`/equipes/${team.slug}/admin/programme-sorties?template=${template.slug}`)
  const row = page.getByTestId('ride-program-row')
  const choose = row.getByRole('button', { name: /^Choisir un parcours pour Rapide/ })
  await hydrated(choose)
  await choose.click()

  const panel = page.getByTestId('programme-route-panel')
  // The label: the segmented control hides its radio inputs.
  await panel.getByText('À étudier', { exact: true }).click()
  await expect(panel.getByText('Boucles préparées cette nuit')).toBeVisible()
  expect(queries.at(-1)?.get('type')).toBe('ROAD')
  await panel.getByRole('button', { name: /^Est/ }).click()
  await panel.getByRole('button', { name: 'Mettre au programme' }).click()

  await expect(panel).toBeHidden()
  await expect(row.getByText('Parcours à venir')).toHaveCount(0)

  const saved = await readRide(organizer, team.slug, rides[0].slug)
  expect(saved.status).toBe('DRAFT')
  const routeSlug = saved.groups[0].routeSlug
  expect(routeSlug).toBeTruthy()
  const made = await apiGet<RouteDetailDto>(
    organizer,
    `/api/teams/${team.slug}/routes/${routeSlug}`
  )
  // Made for the ride, as the sheet's own creations (API-246), and never public
  expect(made.createdForRideId).toBe(saved.id)
  expect(made.visibility).toBe('TEAM')
  expect(made.name).toContain('Rapide')
})

test('the drafts take the route and the captain the template keeps (API-339)', async ({ page }) => {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Programme copies'))
  const organizer = await newUser(unique('Organisatrice'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  const captain = await newUser(unique('Capitaine'))
  await addMember(team.slug, captain, 'MEMBER')
  const route = await newRoute(organizer, team.slug, unique('Les monts'), windingTrack(120))
  const template = await apiPost<RideTemplateDto>(
    organizer,
    `/api/teams/${team.slug}/ride-templates`,
    {
      name: unique('Sortie du dimanche'),
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      groups: [
        { name: 'Rapide', routeSlug: route.slug, leaderId: captain.user.id },
        { name: 'Tranquille' },
      ],
    } satisfies RideTemplateRequest
  )

  await signIn(page.context(), organizer)
  const programme = `/equipes/${team.slug}/admin/programme-sorties?template=${template.slug}`
  await page.goto(programme)
  const count = main(page).getByLabel('Nombre de dates')
  await hydrated(count)
  await count.fill('4')
  await page.getByTestId('ride-program-submit').click()

  const rows = page.getByTestId('ride-program-row')
  await expect(rows).toHaveCount(4)
  await expect(rows.getByRole('link', { name: route.name })).toHaveCount(4)
  await expect(rows.getByText('Parcours à venir')).toHaveCount(4)
  await rows.first().getByRole('link', { name: 'Ouvrir la feuille' }).click()
  await sheetReady(page)
  await expect(main(page).getByText(captain.user.displayName).first()).toBeVisible()

  // The route deleted since: the drafts are still created, and the page says what is left out.
  await apiDelete(organizer, `/api/teams/${team.slug}/routes/${route.slug}`)
  await page.goto(programme)
  await expect(page.getByTestId('ride-program-losses')).toContainText('Parcours non repris : 1')
  await hydrated(count)
  await count.fill('2')
  await page.getByTestId('ride-program-submit').click()
  await expect(toasts(page).filter({ hasText: '2 brouillons créés' })).toBeVisible()
  await expect(rows).toHaveCount(6)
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
