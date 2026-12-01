import type { Page } from '@playwright/test'
import type { RideDto, RideRequest, RouteRequest } from '../src/api/dto'
import { expectOk, withApi, type AuthResponse } from './support/api'
import { addMember, markdownMedia, newTeam, newUser, roleSession, signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide, readRide } from './support/rides'
import { newRoute, windingTrack } from './support/routes'

/**
 * The change stream (`GET /api/me/changes`, ledgers `API-243` and `WEB-248`): a page that is open
 * learns by itself that what it shows changed, with no reload and no timer. The change is made by
 * someone else, through the API, while the member's page stays on the ride's detail.
 */

test.setTimeout(120_000)

const main = (page: Page) => page.getByRole('main')

async function setup(label: string) {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique(`Flux ${label}`))
  const organizer = await newUser(unique('Organisatrice'))
  const member = await newUser(unique('Membre'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  await addMember(team.slug, member)
  const routeName = unique('Boucle du flux')
  const route = await newRoute(organizer, team.slug, routeName, windingTrack(120))
  const ride = await newRide(organizer, team.slug, unique('Sortie du flux'), {
    routeSlug: route.slug,
  })
  return { team, organizer, member, route, routeName, ride }
}

/** Opens the ride's detail as `member` and waits until the page and its change stream are up. */
async function openRide(page: Page, member: AuthResponse, teamSlug: string, ride: RideDto) {
  await signIn(page.context(), member)
  const stream = page.waitForResponse((r) => r.url().endsWith('/api/me/changes'))
  await page.goto(`/equipes/${teamSlug}/sorties/${ride.slug}`)
  await expect(main(page).getByRole('heading', { name: ride.name, level: 1 })).toBeVisible()
  expect((await stream).status(), 'the page opened its change stream').toBe(200)
}

const rideRequest = (ride: RideDto, changes: Partial<RideRequest>): RideRequest => ({
  name: ride.name,
  media: ride.media,
  dateTime: wallTimeOf(ride.dateTime, ride.timezone),
  status: ride.status,
  visibility: ride.visibility,
  routeSlug: ride.routeSlug,
  groups: ride.groups.map((g) => ({ id: g.id, name: g.name })),
  ...changes,
})

test.describe('change stream', () => {
  test('a ride edited by someone else updates the open page, with no reload', async ({ page }) => {
    const { team, organizer, member, ride } = await setup('sortie')
    await openRide(page, member, team.slug, ride)

    const renamed = unique('Sortie renommée')
    await withApi(organizer, async (api) =>
      expectOk(
        await api.put(`/api/teams/${team.slug}/rides/${ride.slug}`, {
          data: rideRequest(await readRide(organizer, team.slug, ride.slug), { name: renamed }),
        })
      )
    )

    await expect(main(page).getByRole('heading', { name: renamed, level: 1 })).toBeVisible({
      timeout: 15_000,
    })
  })

  test('a route renamed by someone else updates the route shown on the open ride page', async ({
    page,
  }) => {
    const { team, organizer, member, route, routeName, ride } = await setup('parcours')
    await openRide(page, member, team.slug, ride)
    await expect(main(page).getByText(routeName, { exact: true }).first()).toBeVisible()

    const renamed = unique('Boucle rebaptisée')
    const request: RouteRequest = {
      name: renamed,
      media: markdownMedia(),
      surfaceType: 'ROAD',
      visibility: 'TEAM',
    }
    await withApi(organizer, async (api) =>
      expectOk(
        await api.put(`/api/teams/${team.slug}/routes/${route.slug}`, {
          multipart: {
            route: {
              name: 'route.json',
              mimeType: 'application/json',
              buffer: Buffer.from(JSON.stringify(request)),
            },
          },
        })
      )
    )

    await expect(main(page).getByText(renamed, { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    })
    await expect(main(page).getByText(routeName, { exact: true })).toHaveCount(0)
  })
})
