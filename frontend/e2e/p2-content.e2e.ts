import type { Page } from '@playwright/test'
import { ApiError, apiDelete, apiGet, apiPost, apiPut } from './support/api'
import { addMember, newTeam, newUser, roleSession, signIn, teamRequest } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { commentOnPost, newPost, postPath } from './support/posts'
import { newTrip, stagePath, tripPath } from './support/routes'
import { hydrated } from './support/ui'

/**
 * What the P2 audit left out for posts and trips (docs/LEDGER_*.md WEB-7): the comment of a
 * deleted account, the participants of a trip, and a stage whose team switched trips off.
 *
 * Every test owns its team: a fresh user creates it, the platform admin adds the members.
 */

const main = (page: Page) => page.getByRole('main')

test.describe('a comment of a deleted account', () => {
  test('stays as a blank « Commentaire supprimé » that carries the replies, with neither name nor text', async ({
    page,
  }) => {
    const owner = await newUser(unique('Direction'))
    const team = await newTeam(owner, unique('P2 compte supprimé'))
    const leaver = await newUser(unique('Partie'))
    const replier = await newUser(unique('Répondeur'))
    const reader = await newUser(unique('Lectrice'))
    for (const member of [leaver, replier, reader]) await addMember(team.slug, member)
    const post = await newPost(owner, team.slug, unique('Article à commenter'))
    const said = `Texte de ${unique('Partie').replace(/\s/g, '-')}`
    const root = await commentOnPost(leaver, team.slug, post.slug, said)
    const answer = `Réponse ${unique('r').replace(/\s/g, '-')}`
    await commentOnPost(replier, team.slug, post.slug, answer, root.id)

    await signIn(page.context(), reader)
    await page.goto(postPath(team.slug, post.slug))
    await expect(main(page).getByText(said, { exact: true })).toBeVisible()
    await expect(main(page).getByText(leaver.user.displayName).first()).toBeVisible()

    await apiDelete(leaver, '/api/users/me')

    await page.reload()
    await expect(main(page).getByText(answer, { exact: true })).toBeVisible()
    await expect(main(page).getByText('Commentaire supprimé', { exact: true })).toBeVisible()
    await expect(main(page).getByText(said)).toHaveCount(0)
    await expect(main(page).getByText(leaver.user.displayName)).toHaveCount(0)
    await expect(main(page).getByText(replier.user.displayName).first()).toBeVisible()
  })
})

test.describe('the participants of a trip', () => {
  test('are listed on the trip page, searched on the server and counted', async ({ page }) => {
    const owner = await newUser(unique('Direction voyage'))
    const team = await newTeam(owner, unique('P2 voyage personnes'))
    const trip = await newTrip(owner, team.slug, unique('Voyage collectif'), [
      { name: unique('Étape') },
    ])
    const riders = await Promise.all(
      Array.from({ length: 3 }, (_, i) => newUser(unique(`Voyageur ${i}`)))
    )
    const reader = await newUser(unique('Lecteur voyage'))
    await addMember(team.slug, reader)
    for (const rider of riders) {
      await addMember(team.slug, rider)
      await apiPost(rider, `/api/teams/${team.slug}/trips/${trip.slug}/join`)
    }

    await signIn(page.context(), reader)
    await page.goto(tripPath(team.slug, trip.slug))
    const section = main(page).getByRole('region', { name: 'Personnes inscrites' })
    await expect(section.getByRole('listitem')).toHaveCount(3)
    await expect(section.getByText('3 personnes', { exact: true })).toBeVisible()
    await expect(section.getByTestId('participants-shown-of')).toHaveText('1–3 sur 3')
    for (const rider of riders)
      await expect(section.getByText(rider.user.displayName, { exact: true })).toBeVisible()

    const search = section.getByPlaceholder('Rechercher une personne…')
    await hydrated(search)
    await search.fill(riders[1].user.displayName)
    await expect(section.getByRole('listitem')).toHaveCount(1)
    await expect(section.getByRole('listitem')).toContainText(riders[1].user.displayName)
    await expect(section.getByTestId('participants-shown-of')).toHaveText('1–1 sur 1')
    await expect(page).toHaveURL(/[?&]q=/)
    // The count of the trip itself does not follow the search.
    await expect(section.getByText('3 personnes', { exact: true })).toBeVisible()
  })
})

test.describe('a stage of a team that switched its trips off', () => {
  for (const off of ['enableTrips', 'enableRoutes'] as const) {
    test(`its URL and its trip's send the member back to the team when ${off} is false`, async ({
      page,
    }) => {
      const owner = await newUser(unique('Direction étape'))
      const member = await newUser(unique('Membre étape'))
      const team = await newTeam(owner, unique(`P2 étape ${off}`))
      await addMember(team.slug, member)
      const stageName = unique('Étape coupée')
      const trip = await newTrip(owner, team.slug, unique('Voyage coupé'), [{ name: stageName }])
      const stage = trip.stages[0]
      await signIn(page.context(), member)

      // Before: the stage is there.
      await page.goto(stagePath(team.slug, trip.slug, stage.slug))
      // The lone stage's view, at its own address, without a redirect (WEB-329).
      await expect(page).toHaveURL(new RegExp(`${stagePath(team.slug, trip.slug, stage.slug)}$`))
      await expect(
        main(page).getByTestId('stage-panel').getByRole('heading', { level: 2, name: stageName })
      ).toBeVisible()

      await apiPut(
        await roleSession('admin'),
        `/api/teams/${team.slug}`,
        teamRequest(team.name, { [off]: false })
      )
      // The API refuses the trip to everyone; the page reads the team instead and sends the member
      // back to it, as the ad pages do (flow-ads.e2e.ts, docs/LEDGER_*.md WEB-230).
      const refused = await apiGet(member, `/api/teams/${team.slug}/trips/${trip.slug}`).catch(
        (error: unknown) => error
      )
      expect(refused).toBeInstanceOf(ApiError)
      expect([403, 404]).toContain((refused as ApiError).status)
      for (const path of [
        stagePath(team.slug, trip.slug, stage.slug),
        tripPath(team.slug, trip.slug),
      ]) {
        await page.goto(path)
        await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}$`))
        await expect(main(page).getByRole('heading', { level: 1, name: team.name })).toBeVisible()
        await expect(page.getByText(stageName)).toHaveCount(0)
      }
    })
  }
})
