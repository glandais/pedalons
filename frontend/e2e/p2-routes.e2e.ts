import { writeFileSync } from 'node:fs'
import type { Page, Response } from '@playwright/test'
import type { GpxPreviewDto, UserPreferencesRequest } from '../src/api/dto'
import { apiPatch, expectOk, withApi, type AuthResponse } from './support/api'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { wallTimeOf } from './support/dates'
import { expectQuery, queryOf } from './support/list-pages'
import { newRide } from './support/rides'
import { getRoute, gpxOf, newRoute, routePath, stubBasemap, windingTrack } from './support/routes'
import { hydrated, pageAs, toasts } from './support/ui'

/**
 * docs/LEDGER_*.md WEB-7, « Parcours » of the P2 ideas that were not retained: the routes' dead end,
 * the imperial units in the route filters, the teams « Enregistrer comme parcours » offers, the
 * team map's tiles (the heat map's too, API-216), and the GPX hub facing a file it cannot read. The full-screen map and its
 * return are `routes-render`'s (`fullscreenMap`), the button's visibility `flow-gpx-tools`'s.
 *
 * Each test works with a user and a team of its own.
 */

const main = (page: Page) => page.getByRole('main')

/** A user, ADMIN of a team of its own. */
async function ownTeam(label: string, overrides: Parameters<typeof newTeam>[2] = {}) {
  const owner = await newUser(unique(label))
  const team = await newTeam(owner, unique(label), overrides)
  return { owner, team }
}

test.describe('the routes dead end (RouteDeadEnd)', () => {
  test('names the filters, offers the one lift that brings routes back, and previews them', async ({
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Cul-de-sac')
    const tag = unique('cul')
    const gravelA = await newRoute(owner, team.slug, `Gravel A ${tag}`, windingTrack(60), {
      surfaceType: 'GRAVEL',
    })
    const gravelB = await newRoute(owner, team.slug, `Gravel B ${tag}`, windingTrack(80), {
      surfaceType: 'GRAVEL',
    })
    await newRoute(owner, team.slug, `Route C ${tag}`, windingTrack(70), { surfaceType: 'ROAD' })
    await signIn(context, owner)

    // Gravel beyond 900 km: nothing. Lifting the distance brings both gravel routes back; lifting
    // the surface brings back none (nothing is that long).
    await page.goto(`/equipes/${team.slug}/parcours?surf=GRAVEL&dmin=900000`)
    const content = main(page)
    await expect(
      content.getByRole('heading', { name: 'Aucun parcours pour ces filtres' })
    ).toBeVisible()
    await expect(content.getByText(/Rien ne correspond à :.*Distance/)).toBeVisible()
    await expect(content.getByText(/Rien ne correspond à :.*revêtement/i)).toBeVisible()

    const lift = content.getByRole('button', { name: 'Retirer le filtre Distance' })
    await expect(lift, 'the lift that brings the most routes back is the distance').toBeVisible()
    await expect(
      content.getByText('Sans le filtre Distance, 2 parcours reviennent', { exact: true })
    ).toBeVisible()
    // The preview: the routes that come back, none of the road routes.
    await expect(content.getByText(gravelA.name)).toBeVisible()
    await expect(content.getByText(gravelB.name)).toBeVisible()
    await expect(content.getByText(`Route C ${tag}`)).toHaveCount(0)

    await hydrated(lift)
    await lift.click()
    await expectQuery(page, { surf: 'GRAVEL' })
    await expect(
      content.getByRole('heading', { name: 'Aucun parcours pour ces filtres' })
    ).toHaveCount(0)
    await expect(content.getByRole('link', { name: new RegExp(gravelA.name) })).toBeVisible()
    await expect(content.getByRole('link', { name: new RegExp(gravelB.name) })).toBeVisible()
    await expect(content.getByRole('link', { name: /Route C/ })).toHaveCount(0)
  })

  test('offers no lift when no single filter brings a route back, only « Effacer les filtres »', async ({
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Cul-de-sac sans issue')
    const route = await newRoute(owner, team.slug, unique('Parcours caché'), windingTrack(60))
    await signIn(context, owner)

    // Two impossible filters: lifting either leaves the other, which keeps the list empty.
    await page.goto(`/equipes/${team.slug}/parcours?dmin=900000&q=introuvable-${Date.now()}`)
    const content = main(page)
    await expect(
      content.getByRole('heading', { name: 'Aucun parcours pour ces filtres' })
    ).toBeVisible()
    await expect(content.getByRole('button', { name: /^Retirer le filtre/ })).toHaveCount(0)
    await expect(content.getByText(/^Sans le filtre .*(revient|reviennent)$/)).toHaveCount(0)

    const clear = content.getByRole('button', { name: 'Effacer les filtres' }).last()
    await hydrated(clear)
    await clear.click()
    await expectQuery(page, {})
    await expect(content.getByRole('link', { name: new RegExp(route.name) })).toBeVisible()
  })
})

test.describe('imperial units in the route filters', () => {
  const METRES_PER_MILE = 1609.344
  const FEET_PER_METRE = 3.28084

  test('the bounds of the URL read in miles and feet, and typed values go back to the URL in metres', async ({
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Unités impériales')
    const route = await newRoute(owner, team.slug, unique('Boucle impériale'), windingTrack(300))
    await apiPatch(owner, '/api/users/me/preferences', {
      unitSystem: 'IMPERIAL',
    } satisfies UserPreferencesRequest)
    await signIn(context, owner)

    // 10 mi and ~1 000 ft, in whole metres (what the URL and the API always speak): 305 m is 1 000.66 ft.
    const tenMiles = Math.round(10 * METRES_PER_MILE)
    const climb = 305
    await page.goto(`/equipes/${team.slug}/parcours?dmin=${tenMiles}&emin=${climb}&view=row`)
    const content = main(page)
    const toggle = content.getByRole('button', { name: 'Filtres, 2 actifs', exact: true })
    await hydrated(toggle)
    await toggle.click()

    // The labels carry the unit, the inputs the converted bounds.
    await expect(content.getByText('(mi)', { exact: true })).toBeVisible()
    await expect(content.getByText('(ft)', { exact: true })).toBeVisible()
    await expect(content.getByText('(km)', { exact: true })).toHaveCount(0)
    const mins = content.getByRole('textbox', { name: 'Min' })
    const maxs = content.getByRole('textbox', { name: 'Max' })
    await expect(mins.nth(0), 'distance minimum, in miles').toHaveValue('10')
    await expect(mins.nth(1), 'elevation minimum, in feet').toHaveValue(
      String(Math.round(climb * FEET_PER_METRE * 100) / 100)
    )

    // A bound typed in miles lands in the URL in metres.
    await maxs.nth(0).fill('25')
    await expect
      .poll(() => Number(queryOf(page).dmax), { message: '25 mi, in metres, in the URL' })
      .toBeCloseTo(25 * METRES_PER_MILE, -1)
    expect(Number(queryOf(page).dmin), 'the other bounds are left alone').toBe(tenMiles)

    // The list itself speaks miles: dropping the bounds, the route's row reads its length in mi.
    await page.goto(`/equipes/${team.slug}/parcours?view=row`)
    const miles = (route.distance / METRES_PER_MILE).toFixed(1).replace('.', ',')
    await expect(content.getByRole('link', { name: new RegExp(route.name) })).toContainText(
      new RegExp(`${miles}\\smi`)
    )
  })

  test('the same URL, for a metric user, reads in kilometres and metres', async ({
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Unités métriques')
    await signIn(context, owner)
    await page.goto(`/equipes/${team.slug}/parcours?dmin=16093&emin=305`)
    const content = main(page)
    const toggle = content.getByRole('button', { name: 'Filtres, 2 actifs', exact: true })
    await hydrated(toggle)
    await toggle.click()
    await expect(content.getByText('(km)', { exact: true })).toBeVisible()
    await expect(content.getByText('(m)', { exact: true })).toBeVisible()
    await expect(content.getByRole('textbox', { name: 'Min' }).nth(0)).toHaveValue('16.09')
    await expect(content.getByRole('textbox', { name: 'Min' }).nth(1)).toHaveValue('305')
  })
})

test.describe('« Enregistrer comme parcours »: the teams it offers', () => {
  /** A preview of a few km, owned by `owner`. */
  const uploadPreview = (owner: AuthResponse, name: string) =>
    withApi(owner, async (api) =>
      expectOk<GpxPreviewDto>(
        await api.post('/api/gpx-previews', {
          multipart: {
            gpxFile: {
              name: 'trace.gpx',
              mimeType: 'application/gpx+xml',
              buffer: Buffer.from(gpxOf(name, windingTrack(60))),
            },
          },
        })
      )
    )

  test('only the teams where the user may create a route: admin and organizer, routes module on', async ({
    page,
    context,
  }) => {
    const user = await newUser(unique('Cycliste équipes'))
    const other = await newUser(unique('Autre propriétaire'))
    const asAdmin = await newTeam(user, unique('Équipe admin'))
    const asOrganizer = await newTeam(other, unique('Équipe organisation'))
    await addMember(asOrganizer.slug, user, 'ORGANIZER')
    const asMember = await newTeam(other, unique('Équipe simple membre'))
    await addMember(asMember.slug, user, 'MEMBER')
    const noRoutes = await newTeam(user, unique('Équipe sans parcours'), { enableRoutes: false })
    const name = unique('Boucle à ranger')
    const preview = await uploadPreview(user, name)
    await stubBasemap(page)
    await signIn(context, user)

    await page.goto(`/outils-gpx/${preview.id}`)
    const save = main(page).getByRole('button', { name: 'Enregistrer comme parcours' })
    await hydrated(save)
    await save.click()
    const dialog = page.getByRole('dialog', { name: 'Enregistrer comme parcours' })
    const select = dialog.getByRole('combobox', { name: 'Équipe' })
    await select.click()
    // The select's own list: the page holds other, closed ones (the language's).
    const options = page
      .locator(`[id="${await select.getAttribute('aria-controls')}"]`)
      .getByRole('option')
    await expect(options.filter({ hasText: asAdmin.name })).toHaveCount(1)
    await expect(options.filter({ hasText: asOrganizer.name })).toHaveCount(1)
    await expect(
      options.filter({ hasText: asMember.name }),
      'a plain member may not create'
    ).toHaveCount(0)
    await expect(options.filter({ hasText: noRoutes.name }), 'routes module off').toHaveCount(0)
    await expect(options).toHaveCount(2)

    // The organizer's team takes the route like the admin's.
    await options.filter({ hasText: asOrganizer.name }).click()
    const saved = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith(`/routes/${asOrganizer.slug}`)
    )
    await dialog.getByRole('button', { name: 'Enregistrer', exact: true }).click()
    expect((await saved).ok(), 'the route was created').toBe(true)
    await expect(page).toHaveURL(new RegExp(`/equipes/${asOrganizer.slug}/parcours/[^/?]+$`))
    const routeSlug = new URL(page.url()).pathname.split('/').pop()!
    await expect(page).toHaveURL(routePath(asOrganizer.slug, routeSlug))
    expect((await getRoute(user, asOrganizer.slug, routeSlug)).name).toBe(name)
  })

  test('a user with no team to create a route in is told so', async ({ page, context }) => {
    const user = await newUser(unique('Cycliste sans équipe'))
    const other = await newUser(unique('Propriétaire'))
    const asMember = await newTeam(other, unique('Équipe où je ne fais que rouler'))
    await addMember(asMember.slug, user, 'MEMBER')
    const preview = await uploadPreview(user, unique('Boucle sans équipe'))
    await stubBasemap(page)
    await signIn(context, user)

    await page.goto(`/outils-gpx/${preview.id}`)
    const save = main(page).getByRole('button', { name: 'Enregistrer comme parcours' })
    await hydrated(save)
    await save.click()
    const dialog = page.getByRole('dialog', { name: 'Enregistrer comme parcours' })
    const select = dialog.getByRole('combobox', { name: 'Équipe' })
    await select.click()
    await expect(page.getByText('Aucune équipe où créer un parcours')).toBeVisible()
    await expect(
      page.locator(`[id="${await select.getAttribute('aria-controls')}"]`).getByRole('option')
    ).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'Enregistrer', exact: true })).toBeDisabled()
  })
})

test.describe("the team map's tiles", () => {
  /**
   * Every vector tile of the team's routes the page receives, as latin1 text (the slugs are ASCII);
   * `kind` `heat/` for the heat map's alone.
   */
  function watchTiles(page: Page, teamSlug: string, kind = '') {
    const bodies: Promise<string>[] = []
    page.on('response', (response: Response) => {
      const url = new URL(response.url())
      if (url.pathname.startsWith(`/api/teams/${teamSlug}/routes/tiles/${kind}`) && response.ok())
        bodies.push(response.body().then((buffer) => buffer.toString('latin1')))
    })
    return {
      count: () => bodies.length,
      all: async () => (await Promise.all(bodies)).join('\n'),
    }
  }

  test('a visitor of a public team gets the public routes in the tiles, never the team-only ones', async ({
    browser,
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Carte publique', { visibility: 'PUBLIC' })
    const tag = unique('tuile')
    const open = await newRoute(owner, team.slug, `Ouvert ${tag}`, windingTrack(80), {
      visibility: 'PUBLIC',
    })
    const closed = await newRoute(owner, team.slug, `Fermé ${tag}`, windingTrack(90), {
      visibility: 'TEAM',
    })
    expect(open.slug).not.toContain(closed.slug)

    // A member sees both (positive control: the tiles do carry the slugs).
    await stubBasemap(page)
    await signIn(context, owner)
    const memberTiles = watchTiles(page, team.slug)
    await page.goto(`/equipes/${team.slug}/parcours/carte`)
    await expect.poll(memberTiles.count, { timeout: 20_000 }).toBeGreaterThan(0)
    await expect.poll(async () => (await memberTiles.all()).includes(closed.slug)).toBe(true)
    expect(await memberTiles.all()).toContain(open.slug)

    // An anonymous visitor gets the public one alone.
    const { context: visitorContext, page: visitor } = await pageAs(browser, undefined)
    try {
      await stubBasemap(visitor)
      const tiles = watchTiles(visitor, team.slug)
      await visitor.goto(`/equipes/${team.slug}/parcours/carte`)
      await expect.poll(tiles.count, { timeout: 20_000 }).toBeGreaterThan(0)
      await expect.poll(async () => (await tiles.all()).includes(open.slug)).toBe(true)
      expect(await tiles.all(), 'a team-only route never reaches the tiles').not.toContain(
        closed.slug
      )
    } finally {
      await visitorContext.close()
    }
  })

  test('a member switches to the heat map, which holds the ridden routes alone; a visitor is never offered it', async ({
    browser,
    page,
    context,
  }) => {
    const { owner, team } = await ownTeam('Carte de chaleur', { visibility: 'PUBLIC' })
    const tag = unique('chaleur')
    const ridden = await newRoute(owner, team.slug, `Roule ${tag}`, windingTrack(80), {
      visibility: 'PUBLIC',
    })
    const idle = await newRoute(owner, team.slug, `Jamais ${tag}`, windingTrack(90), {
      visibility: 'PUBLIC',
    })
    await newRide(owner, team.slug, unique('Sortie d’hier'), {
      dateTime: wallTimeOf(Date.now() - 24 * 3600 * 1000),
      groups: [{ name: 'Groupe A', routeSlug: ridden.slug }],
    })

    await stubBasemap(page)
    await signIn(context, owner)
    const heatTiles = watchTiles(page, team.slug, 'heat/')
    await page.goto(`/equipes/${team.slug}/parcours/carte`)
    const modes = main(page).getByRole('radiogroup', { name: 'Affichage de la carte' })
    await hydrated(modes.getByRole('radio', { name: 'Chaleur' }))
    await expect(modes.getByRole('radio', { name: 'Tracés' })).toBeChecked()
    expect(heatTiles.count(), 'no heat tile before it is asked for').toBe(0)

    await modes.getByText('Chaleur', { exact: true }).click()
    await expect(page).toHaveURL(/[?&]color=heat(&|$)/)
    const legend = main(page).getByRole('group', { name: 'Sorties et voyages par parcours' })
    await expect(legend).toBeVisible()
    await expect.poll(async () => (await heatTiles.all()).includes(ridden.slug)).toBe(true)
    expect(await heatTiles.all(), 'a route nothing rode is left out').not.toContain(idle.slug)

    // The mode is the URL's: a reload, or the link sent to another member, opens on it.
    await page.reload()
    await expect(modes.getByRole('radio', { name: 'Chaleur' })).toBeChecked()
    await expect(legend).toBeVisible()

    // The same link in the hands of someone who is no member: the traces, and no refused request.
    const { context: visitorContext, page: visitor } = await pageAs(browser, undefined)
    try {
      await stubBasemap(visitor)
      const heatRequests: string[] = []
      visitor.on('request', (request) => {
        if (request.url().includes('/routes/tiles/heat/')) heatRequests.push(request.url())
      })
      const tiles = watchTiles(visitor, team.slug)
      await visitor.goto(`/equipes/${team.slug}/parcours/carte?color=heat`)
      await expect.poll(async () => (await tiles.all()).includes(idle.slug)).toBe(true)
      await expect(
        main(visitor).getByRole('radiogroup', { name: 'Affichage de la carte' })
      ).toHaveCount(0)
      expect(heatRequests).toEqual([])
    } finally {
      await visitorContext.close()
    }
  })
})

test.describe('the GPX hub facing a file it cannot read', () => {
  test('stays on the hub, says no file was made, and the hub still works', async ({
    page,
    context,
  }, testInfo) => {
    const user = await newUser(unique('Cycliste fichier cassé'))
    const broken = testInfo.outputPath('cassé.gpx')
    writeFileSync(broken, 'ceci n’est pas un fichier GPX <gpx')
    await signIn(context, user)

    await page.goto('/outils-gpx')
    const content = main(page)
    await expect(content.getByRole('heading', { level: 1, name: 'Outils GPX' })).toBeVisible()
    const choose = content.getByRole('button', { name: 'Choisir un fichier' })
    await hydrated(choose)
    const chooser = page.waitForEvent('filechooser')
    await choose.click()
    const answered = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/api/gpx-previews')
    )
    await (await chooser).setFiles(broken)
    expect((await answered).ok(), 'the server refuses the file').toBe(false)

    // Still on the hub, the button ready again, an error said, and no file created.
    await expect(toasts(page).first()).toBeVisible()
    await expect(page).toHaveURL(/\/outils-gpx$/)
    await expect(content.getByRole('heading', { level: 1, name: 'Outils GPX' })).toBeVisible()
    await expect(choose).toBeEnabled()
    await page.goto('/outils-gpx/mes-fichiers')
    await expect(
      main(page).getByText("Vous n'avez aucun fichier disponible pour le moment.")
    ).toBeVisible()
  })
})
