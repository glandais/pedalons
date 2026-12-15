import type { BrowserContext, Page } from '@playwright/test'
import type { RideDto, RouteDto, WindDirection } from '../src/api/dto'
import { apiGet, expectOk, withApi } from './support/api'
import { markdownMedia, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide } from './support/rides'
import {
  editRidePath,
  menuRide,
  menuTeam,
  pickerRoutes,
  startPlaceOf,
  stubDepartureWeather,
} from './support/rideRouteMenu'
import { stubBasemap } from './support/routes'
import { hydrated } from './support/ui'

/**
 * The route choice panel of the ride sheet, its one list (ledger WEB-261): always near the ride's
 * start, filtered by distance, practice, wind, sorted by reuse or by modification date, searched
 * by name. The forecast is stubbed (the stack has none); the lists are the backend's own.
 */

test.setTimeout(120_000)

type Auth = Parameters<typeof signIn>[1]

const SECTORS: Array<[WindDirection, number, 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW']> = [
  ['NORTH', 0, 'N'],
  ['NORTH_EAST', 45, 'NE'],
  ['EAST', 90, 'E'],
  ['SOUTH_EAST', 135, 'SE'],
  ['SOUTH', 180, 'S'],
  ['SOUTH_WEST', 225, 'SW'],
  ['WEST', 270, 'W'],
  ['NORTH_WEST', 315, 'NW'],
]

const panel = (page: Page) => page.getByTestId('sheet-route-panel')
const rowOf = (page: Page, route: Pick<RouteDto, 'slug'>) =>
  page.getByTestId(`sheet-panel-row-${route.slug}`)

/** A Mantine chip: its radio is hidden, the label beside it takes the click. */
const chip = (page: Page, testId: string) =>
  page.getByTestId(testId).locator('xpath=following-sibling::label')

/** The slugs of the listed rows, in the order shown. */
const listed = async (page: Page) =>
  (
    await page
      .getByTestId('sheet-panel-list')
      .locator('[data-testid^="sheet-panel-row-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!))
  ).map((id) => id.replace('sheet-panel-row-', ''))

async function openPanel(
  page: Page,
  context: BrowserContext,
  organizer: Auth,
  teamSlug: string,
  ride: Pick<RideDto, 'slug'>
) {
  await signIn(context, organizer)
  await stubBasemap(page)
  await page.goto(editRidePath(teamSlug, ride.slug))
  const answer = page.getByTestId('sheet-answer-0-other')
  await expect(answer).toBeVisible()
  await hydrated(answer)
  await answer.click()
  await expect(panel(page)).toContainText('Parcours de')
}

async function windOf(organizer: Auth, teamSlug: string, slug: string): Promise<WindDirection> {
  const res = await apiGet<{ routes: RouteDto[] }>(
    organizer,
    `/api/teams/${teamSlug}/routes?size=50`
  )
  const wind = res.routes.find((r) => r.slug === slug)?.windDirection
  expect(wind, 'the route has a wind sector').toBeTruthy()
  return wind as WindDirection
}

test.describe('the route panel: one list', () => {
  test('practice preselected from the group, a far route never listed, search by name', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('liste pratique')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      first: { practice: 'GRAVEL' },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openPanel(page, context, organizer, team.slug, ride)

    // The group's practice is preselected: gravel and mixed, not the road route
    await expect(page.getByTestId('sheet-panel-practice-GRAVEL')).toBeChecked()
    await expect(page.getByTestId('sheet-panel-practice-ROAD')).not.toBeChecked()
    await expect(rowOf(page, routes.gravel)).toBeVisible()
    await expect(rowOf(page, routes.mixed)).toBeVisible()
    await expect(rowOf(page, routes.road)).toHaveCount(0)
    // Far from the start: never listed
    await expect(rowOf(page, routes.far)).toHaveCount(0)

    // Selecting the road practice adds the road route
    await chip(page, 'sheet-panel-practice-ROAD').click()
    await expect(rowOf(page, routes.road)).toBeVisible()
    await expect(rowOf(page, routes.gravel)).toBeVisible()

    // No practice selected: no filter, still not the far route
    await chip(page, 'sheet-panel-practice-ROAD').click()
    await chip(page, 'sheet-panel-practice-GRAVEL').click()
    await expect(rowOf(page, routes.road)).toBeVisible()
    await expect(rowOf(page, routes.mixed)).toBeVisible()
    await expect(rowOf(page, routes.far)).toHaveCount(0)

    // By name, within the same list
    await panel(page).getByPlaceholder('Rechercher un parcours…').fill(routes.mixed.name)
    await expect(rowOf(page, routes.mixed)).toBeVisible()
    await expect(rowOf(page, routes.road)).toHaveCount(0)
    await expect(rowOf(page, routes.gravel)).toHaveCount(0)
    // Even by name, the far route stays out
    await panel(page).getByPlaceholder('Rechercher un parcours…').fill(routes.far.name)
    await expect(page.getByTestId('sheet-panel-empty')).toBeVisible()
    await expect(rowOf(page, routes.far)).toHaveCount(0)
  })

  test('the forecast wind is preselected, « Tous les vents » widens the list', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('liste vent')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    const routeWind = await windOf(organizer, team.slug, routes.road.slug)
    const idx = SECTORS.findIndex(([w]) => w === routeWind)
    const same = SECTORS[idx]
    const opposite = SECTORS[(idx + 4) % 8]
    const { ride } = await menuRide(organizer, team.slug, { ride: { startPlaceId: place.id } })

    // The forecast wind is the opposite of the routes' sector: preselected, nothing matches
    await stubDepartureWeather(page, 'OK', { direction: opposite[1], compass: opposite[2] })
    await openPanel(page, context, organizer, team.slug, ride)
    await expect(page.getByTestId('sheet-panel-wind')).toHaveValue(opposite[0])
    await expect(page.getByTestId('sheet-panel-empty')).toBeVisible()
    await expect(rowOf(page, routes.road)).toHaveCount(0)

    // « Tous les vents » widens the list
    await page.getByTestId('sheet-panel-wind').selectOption('')
    await expect(rowOf(page, routes.road)).toBeVisible()
    await expect(rowOf(page, routes.gravel)).toBeVisible()

    // The routes' own sector brings them back, the others stay out
    await page.getByTestId('sheet-panel-wind').selectOption(same[0])
    await expect(rowOf(page, routes.road)).toBeVisible()
    await page.getByTestId('sheet-panel-wind').selectOption(opposite[0])
    await expect(rowOf(page, routes.road)).toHaveCount(0)
  })

  test('« Réutiliser » by default puts never-used routes last, « Plus récents » the last modified first', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('liste tri')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    // road ridden 10 days ago, gravel 40 days ago; mixed never; the offset one starts beyond the radius
    const past = (days: number) => wallTimeOf(Date.now() - days * 24 * 3600 * 1000)
    await newRide(organizer, team.slug, unique('Sortie récente'), {
      dateTime: past(10),
      groups: [{ name: unique('G'), routeSlug: routes.road.slug }],
    })
    await newRide(organizer, team.slug, unique('Sortie ancienne'), {
      dateTime: past(40),
      groups: [{ name: unique('G'), routeSlug: routes.gravel.slug }],
    })
    // The gravel route, created first, is edited last: « Plus récents » puts it first
    await withApi(organizer, async (api) =>
      expectOk<RouteDto>(
        await api.put(`/api/teams/${team.slug}/routes/${routes.gravel.slug}`, {
          multipart: {
            route: {
              name: 'route.json',
              mimeType: 'application/json',
              buffer: Buffer.from(
                JSON.stringify({
                  name: `${routes.gravel.name} modifié`,
                  media: markdownMedia(),
                  surfaceType: 'GRAVEL',
                  visibility: 'TEAM',
                })
              ),
            },
          },
        })
      )
    )
    const { ride } = await menuRide(organizer, team.slug, { ride: { startPlaceId: place.id } })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    await openPanel(page, context, organizer, team.slug, ride)

    await expect(page.getByTestId('sheet-panel-sort')).toHaveValue('reuse')
    await expect(rowOf(page, routes.mixed)).toBeVisible()
    const reuse = await listed(page)
    const at = (r: Pick<RouteDto, 'slug'>) => reuse.indexOf(r.slug)
    // Oldest use first, then the more recent, the never-used at the end
    expect(at(routes.gravel)).toBeGreaterThanOrEqual(0)
    expect(at(routes.gravel)).toBeLessThan(at(routes.road))
    expect(at(routes.road)).toBeLessThan(at(routes.mixed))
    expect(at(routes.offset)).toBe(-1)

    // « Plus récents »: the last modified first (gravel, edited after the others), then the last created
    await page.getByTestId('sheet-panel-sort').selectOption('recent')
    await expect(async () => {
      const recent = await listed(page)
      expect(recent.indexOf(routes.gravel.slug)).toBe(0)
      expect(recent.indexOf(routes.road.slug)).toBeLessThan(recent.indexOf(routes.mixed.slug))
    }).toPass()
  })

  test('the ride being filled in is not a last use: a route it already holds says when it was last ridden, not « Prévu le » the ride’s own day (WEB-260)', async ({
    context,
    page,
  }) => {
    const { admin, team, organizer } = await menuTeam('liste dernier usage')
    const place = await startPlaceOf(admin, team.slug)
    const routes = await pickerRoutes(organizer, team.slug)
    await newRide(organizer, team.slug, unique('Sortie passée'), {
      dateTime: wallTimeOf(Date.now() - 10 * 24 * 3600 * 1000),
      groups: [{ name: unique('G'), routeSlug: routes.road.slug }],
    })
    // The ride being edited, in the future, already gives the road route to its second group
    const { ride } = await menuRide(organizer, team.slug, {
      ride: { startPlaceId: place.id },
      second: { routeSlug: routes.road.slug },
    })
    await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
    const asked = page.waitForRequest(
      (r) =>
        new URL(r.url()).pathname === `/api/teams/${team.slug}/routes` &&
        new URL(r.url()).searchParams.get('lastUsedExceptRide') === ride.slug
    )
    await openPanel(page, context, organizer, team.slug, ride)
    await asked

    const road = rowOf(page, routes.road)
    await expect(road).toContainText(/Roulé il y a/)
    await expect(road).not.toContainText('Prévu le')
  })
})
