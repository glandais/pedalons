import type { Page } from '@playwright/test'
import { addMember, newTeam, newUser, signIn, updateTeam } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, ridePath } from './support/rides'
import { newRoute, routePath, stubBasemap, windingTrack } from './support/routes'

/**
 * What the site still shows of a module a team switched off (docs/LEDGER_*.md WEB-332). The trips'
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
