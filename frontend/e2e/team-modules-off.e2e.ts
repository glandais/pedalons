import type { Page } from '@playwright/test'
import { addMember, newTeam, newUser, signIn, updateTeam } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, ridePath } from './support/rides'
import { globalCalendarPath } from './support/calendar'
import { newRoute, routePath, stubBasemap, windingTrack } from './support/routes'

/**
 * What the site still shows of a module a team switched off (docs/LEDGER_*.md WEB-331, WEB-332, WEB-333). The trips'
 * and the stages' own addresses are in p2-content.e2e.ts, the ads' in flow-ads.e2e.ts.
 *
 * Every test owns its team: a fresh user creates it, the platform admin adds the member.
 */

const main = (page: Page) => page.getByRole('main')

test.describe('the address of a section the team switched off', () => {
  test('leads to the team when the routes are off, and the posts stay', async ({ page }) => {
    const owner = await newUser(unique('Direction modules'))
    const member = await newUser(unique('Membre modules'))
    const team = await newTeam(owner, unique('Modules coupés'))
    await addMember(team.slug, member)
    const ride = await newRide(owner, team.slug, unique('Sortie coupée'))
    const route = await newRoute(owner, team.slug, unique('Parcours coupé'), windingTrack())
    await stubBasemap(page)
    await signIn(page.context(), member)

    const base = `/equipes/${team.slug}`
    const closed = [
      `${base}/agenda`,
      `${base}/calendrier`,
      `${base}/parcours`,
      `${base}/parcours/carte`,
      ridePath(team.slug, ride.slug),
      routePath(team.slug, route.slug),
    ]

    // Before: every address is its own page.
    for (const path of closed) {
      await page.goto(path)
      await expect(main(page).getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    }

    await updateTeam(owner, team, { enableRoutes: false })

    // A ride needs the routes: the agenda, its calendar and the ride go with them.
    for (const path of closed) {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(`${base}$`))
      await expect(main(page).getByRole('heading', { level: 1, name: team.name })).toBeVisible()
    }
    await page.goto(`${base}/articles`)
    await expect(main(page).getByRole('heading', { level: 2, name: 'Publications' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${base}/articles$`))
  })

  test('leads to the team when the posts are off, from the former address too', async ({
    page,
  }) => {
    const owner = await newUser(unique('Direction articles'))
    const team = await newTeam(owner, unique('Articles coupés'), { enablePosts: false })
    await signIn(page.context(), owner)

    const base = `/equipes/${team.slug}`
    for (const path of [`${base}/articles`, `${base}?tab=publications&type=post`]) {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(`${base}$`))
      await expect(main(page).getByRole('heading', { level: 1, name: team.name })).toBeVisible()
    }
  })
})

test.describe('a page that stays, without what the team switched off', () => {
  test('« À propos » counts neither rides nor routes once the routes are off', async ({ page }) => {
    const owner = await newUser(unique('Direction à propos'))
    const team = await newTeam(owner, unique('À propos coupé'))
    await signIn(page.context(), owner)
    const about = `/equipes/${team.slug}/a-propos`
    const rides = main(page).getByText('Sorties à venir', { exact: true })
    const routes = main(page)
      .getByRole('link', { name: /^Parcours/ })
      .filter({ hasText: '0' })

    await page.goto(about)
    await expect(rides).toBeVisible()
    await expect(routes).toBeVisible()

    await updateTeam(owner, team, { enableRoutes: false })
    await page.goto(about)
    await expect(main(page).getByRole('heading', { name: "À propos de l'équipe" })).toBeVisible()
    await expect(rides).toHaveCount(0)
    await expect(routes).toHaveCount(0)
  })

  test('the personal calendar offers the kinds of the chosen team only', async ({ page }) => {
    const owner = await newUser(unique('Direction calendrier'))
    const ridesOnly = await newTeam(owner, unique('Sorties seules'), { enableTrips: false })
    const everything = await newTeam(owner, unique('Tout allumé'))
    await signIn(page.context(), owner)
    const kind = (name: string) => main(page).getByRole('radio', { name, exact: true })

    await page.goto(`${globalCalendarPath}?team=${everything.slug}`)
    await expect(kind('Sorties')).toBeAttached()
    await expect(kind('Voyages')).toBeAttached()

    await page.goto(`${globalCalendarPath}?team=${ridesOnly.slug}&type=trip`)
    await expect(kind('Sorties')).toBeAttached()
    await expect(kind('Voyages')).toHaveCount(0)
    await expect(kind('Tout')).toBeChecked()
  })
})

test.describe('the home feed', () => {
  test('offers no kind that none of my teams has, until it lists every team', async ({ page }) => {
    const owner = await newUser(unique('Direction accueil'))
    const first = await newTeam(owner, unique('Accueil un'), { enablePosts: false })
    await newTeam(owner, unique('Accueil deux'), { enablePosts: false, enableTrips: false })
    await signIn(page.context(), owner)
    const kinds = main(page).getByRole('radiogroup').filter({ hasText: 'Sorties' })
    const kind = (name: string) => kinds.getByRole('radio', { name, exact: true })

    await page.goto('/')
    await expect(kind('Sorties')).toBeAttached()
    await expect(kind('Voyages')).toBeAttached()
    await expect(kind('Publications')).toHaveCount(0)

    // Every team: the public ones I am not in may have posts.
    await page.goto('/?role=all')
    await expect(kind('Publications')).toBeAttached()

    // A trip needs the routes: switched off in the only team with trips, they leave with them.
    await updateTeam(owner, first, { enablePosts: true, enableRoutes: false })
    await page.goto('/')
    await expect(kind('Publications')).toBeAttached()
    await expect(kind('Sorties')).toBeAttached()
    await expect(kind('Voyages')).toHaveCount(0)
  })
})
