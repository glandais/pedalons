import type {
  AdminTeamDto,
  GeoPoint,
  GpxPreviewDto,
  GpxPreviewFromPointsRequest,
  JoinRequestListResponse,
  RouteDto,
  RouteRequest,
  TeamDetailDto,
  UserDto,
} from '../src/api/dto'
import { apiGet, apiPost, expectOk, withApi, type AuthResponse } from './support/api'
import {
  addMember,
  freshAddress,
  getTeam,
  markdownMedia,
  newTeam,
  newUser,
  roleSession,
  signIn,
} from './support/data'
import {
  PLANNER_HOST,
  PLANNER_PIN_HOST,
  hostGet,
  hostPost,
  originOf,
  registerOn,
  signInOn,
} from './support/domains'
import { expect, test, unique } from './support/fixtures'
import {
  FREE_MEMBER_LIMIT,
  refusal,
  teamWithMembers,
  wholeTestInOneMonth,
} from './support/free-tier'
import { inviteByApi, membershipsOf } from './support/invitations'
import { ADMIN_TEAMS_PATH, adminTeam, adminTeamRow } from './support/platform-admin'
import { stubBasemap, stubRouter } from './support/routes'
import { hydrated, pageAs, watchToasts } from './support/ui'

/**
 * The free plan's limits, docs/LEDGER_*.md WEB-228 (plan docs/plans/archive/2026-11-11-limites-offre-gratuite.md
 * §6): the 26th member refused on every path (join, invitation, acceptance by link), the dialog of
 * a refused save — of a team's route and of the personal quota of the GPX tools — and the unlocking
 * of a team from the platform administration screens. What a spent quota does to the entry points
 * stays planner-quota.e2e.ts's.
 *
 * A full team is made of real accounts added by the platform admin (exempt from the cap) and a
 * quota is filled through the API: only the refusals and what the screens say about them go through
 * the browser. Each test has its own team or user.
 */

const DRAWN: GeoPoint[] = [
  { lng: 6.1294, lat: 45.8992 },
  { lng: 6.1354, lat: 45.9012 },
]

const membersPath = (slug: string) => `/equipes/${slug}/admin/membres`

test.describe('the 26th member', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })

  let owner: AuthResponse
  let team: TeamDetailDto

  test.beforeAll(async () => {
    owner = await newUser('Limite membres')
    team = await teamWithMembers(owner, unique('Équipe pleine'), FREE_MEMBER_LIMIT, {
      visibility: 'PUBLIC',
      joinable: true,
    })
  })

  test('a full team shows no join button, refuses the join with TEAM_MEMBER_LIMIT_REACHED, and its card says it is full', async ({
    context,
    page,
  }) => {
    const outsider = await newUser('Candidat')
    const read = await getTeam(outsider, team.slug)
    expect(read).toMatchObject({
      tier: 'FREE',
      memberLimit: FREE_MEMBER_LIMIT,
      memberCount: FREE_MEMBER_LIMIT,
    })

    await signIn(context, outsider)
    await page.goto(`/equipes/${team.slug}`)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1, name: team.name })).toBeVisible()
    await expect(
      main.getByText(
        `Équipe complète : ${FREE_MEMBER_LIMIT} membres, la limite de l'offre Essentielle.`,
        {
          exact: false,
        }
      )
    ).toBeVisible()
    await expect(main.getByRole('button', { name: "Rejoindre l'équipe" })).toHaveCount(0)

    // The list's card: a disabled button in place of the join
    await page.goto(`/equipes?q=${encodeURIComponent(team.name)}&role=all`)
    // The search names this team only: its card is the one on the page
    await expect(
      page.getByRole('main').getByRole('link', { name: new RegExp(team.name) })
    ).toBeVisible()
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Équipe complète' })
    ).toBeDisabled()

    // The server is the authority, whatever the screen shows
    const joined = await refusal(outsider, `/api/teams/${team.slug}/members/join`)
    expect(joined).toMatchObject({ status: 409, code: 'TEAM_MEMBER_LIMIT_REACHED' })
    expect(joined.details).toMatchObject({ limit: FREE_MEMBER_LIMIT })
    expect(await membershipsOf(owner, team.slug, outsider.user.id)).toHaveLength(0)
  })

  test('its administrators cannot invite: the button is closed with the reason, and the API refuses', async ({
    context,
    page,
  }) => {
    await signIn(context, owner)
    await page.goto(membersPath(team.slug))
    const main = page.getByRole('main')
    await expect(
      main.getByText(`${FREE_MEMBER_LIMIT} / ${FREE_MEMBER_LIMIT} membres`)
    ).toBeVisible()
    const invite = main.getByRole('button', { name: 'Inviter par e-mail' })
    await hydrated(invite)
    await expect(invite).toBeDisabled()
    await expect(
      main.getByText(`Équipe complète : ${FREE_MEMBER_LIMIT} membres`, { exact: false })
    ).toBeVisible()
    await expect(
      main.getByRole('link', { name: 'Pour aller au-delà, contactez-nous.' })
    ).toBeVisible()

    const invited = await refusal(owner, `/api/teams/${team.slug}/invitations`, {
      email: freshAddress('trop-tard'),
      role: 'MEMBER',
    })
    expect(invited).toMatchObject({ status: 409, code: 'TEAM_MEMBER_LIMIT_REACHED' })
  })

  test('the platform admin unlocks the team from the administration screens: the cap goes and the join works', async ({
    browser,
    context,
    page,
  }) => {
    const outsider = await newUser('Candidat débloqué')
    const admin = await roleSession('admin')
    await signIn(context, admin)

    // The list tells the tier…
    await page.goto(`${ADMIN_TEAMS_PATH}?q=${encodeURIComponent(team.name)}`)
    const row = adminTeamRow(page, team)
    await expect(row.getByText('Essentielle', { exact: true })).toBeVisible()

    // …and the team's settings change it
    await page.goto(`/equipes/${team.slug}/admin/parametres/offre`)
    const main = page.getByRole('main')
    const tier = main.getByTestId('team-tier')
    await hydrated(tier)
    await expect(tier).toHaveValue('Essentielle')
    await tier.click()
    await page.getByRole('option', { name: 'Illimitée', exact: true }).click()
    await expect(tier).toHaveValue('Illimitée')
    await main.getByTestId('team-tier-note').fill('e2e : limite de membres')
    await main.locator('form').getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText('Équipe mise à jour avec succès', { exact: true })).toBeVisible()

    const stored: AdminTeamDto = await adminTeam(team)
    expect(stored).toMatchObject({ tier: 'UNLOCKED', tierNote: 'e2e : limite de membres' })
    await page.goto(`${ADMIN_TEAMS_PATH}?q=${encodeURIComponent(team.name)}`)
    await expect(adminTeamRow(page, team).getByText('Illimitée', { exact: true })).toBeVisible()

    // The 26th member now comes in, by the screen they were refused on
    const read = await getTeam(outsider, team.slug)
    expect(read).toMatchObject({ tier: 'UNLOCKED', memberCount: FREE_MEMBER_LIMIT })
    expect(read.memberLimit ?? null).toBeNull()
    const { context: outsiderContext, page: outsiderPage } = await pageAs(browser, outsider)
    try {
      await outsiderPage.goto(`/equipes/${team.slug}`)
      const join = outsiderPage
        .getByRole('main')
        .getByRole('button', { name: "Rejoindre l'équipe" })
      await hydrated(join)
      await join.click()
      await expect(
        outsiderPage.getByRole('main').getByRole('button', { name: 'Quitter' })
      ).toBeVisible()
    } finally {
      await outsiderContext.close()
    }
    expect(await membershipsOf(owner, team.slug, outsider.user.id)).toHaveLength(1)
  })
})

test('an invitation sent under the cap is refused at its acceptance when the team filled up meanwhile; pending invitations count', async ({
  context,
  page,
}) => {
  test.setTimeout(180_000)
  const owner = await newUser('Limite invitation')
  // 24 members and the invitation make 25
  const team = await teamWithMembers(owner, unique('Presque pleine'), FREE_MEMBER_LIMIT - 1)
  const invitee = await newUser('Invité tardif')
  const { token } = await inviteByApi(owner, team.slug, invitee.user.email)

  // The pending invitation takes the last place: the owner cannot invite a second person
  await signIn(context, owner)
  await page.goto(membersPath(team.slug))
  const main = page.getByRole('main')
  await expect(
    main.getByText(`${FREE_MEMBER_LIMIT - 1} / ${FREE_MEMBER_LIMIT} membres, 1 invitation en cours`)
  ).toBeVisible()
  const invite = main.getByRole('button', { name: 'Inviter par e-mail' })
  await hydrated(invite)
  await expect(invite).toBeDisabled()
  await expect(
    main.getByText('les membres et les invitations en cours atteignent', { exact: false })
  ).toBeVisible()
  expect(
    await refusal(owner, `/api/teams/${team.slug}/invitations`, {
      email: freshAddress('second'),
      role: 'MEMBER',
    })
  ).toMatchObject({ status: 409, code: 'TEAM_MEMBER_LIMIT_REACHED' })

  // Somebody else takes the place meanwhile (the platform admin is exempt, this is the setup)
  await addMember(team.slug, await newUser('Arrivé avant'))
  expect((await getTeam(owner, team.slug)).memberCount).toBe(FREE_MEMBER_LIMIT)

  // The invitee follows the link in their own browser
  await context.clearCookies()
  await signIn(context, invitee)
  await page.goto(`/invitation?token=${encodeURIComponent(token)}`)
  const join = page.getByRole('main').getByRole('button', { name: "Rejoindre l'équipe" })
  await hydrated(join)
  const shown = await watchToasts(page)
  const refused = page.waitForResponse(
    (r) => r.url().endsWith('/api/invitations/accept') && r.request().method() === 'POST'
  )
  await join.click()
  expect((await refused).status()).toBe(409)
  await expect(page.getByRole('heading', { name: 'Équipe complète' })).toBeVisible()
  await expect(
    page.getByText(
      `${team.name} a atteint ${FREE_MEMBER_LIMIT} membres, la limite de l'offre Essentielle`,
      {
        exact: false,
      }
    )
  ).toBeVisible()
  // The dedicated card says it: no toast on top
  expect(await shown()).toEqual([])
  expect(await membershipsOf(owner, team.slug, invitee.user.id)).toHaveLength(0)
})

test.describe('a refused save opens the dialog', () => {
  test.setTimeout(240_000)

  test('a team route saved at a quota spent meanwhile: the dialog names the team, nothing is counted', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'drawn on the inline map of a mouse')
    await wholeTestInOneMonth()
    const owner = await newUser('Quota enregistrement')
    const team = await newTeam(owner, unique('Quota refusé'))
    const saveDrawn = (name: string) => {
      const request: RouteRequest = {
        name,
        media: markdownMedia(),
        surfaceType: 'ROAD',
        visibility: 'TEAM',
        points: DRAWN,
      }
      return withApi(owner, async (api) =>
        expectOk<RouteDto>(
          await api.post(`/api/teams/${team.slug}/routes`, {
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
    }
    for (let i = 1; i <= 19; i++) await saveDrawn(`Tracé ${i}`)

    await signIn(context, owner)
    await stubBasemap(page)
    const routed = await stubRouter(page)
    await page.goto(`/equipes/${team.slug}/parcours/nouveau`)
    const main = page.getByRole('main')
    const draw = main.getByRole('button', { name: 'Tracer sur la carte' })
    await hydrated(draw)
    await expect(draw).toBeEnabled()
    await draw.click()

    const canvas = main.locator('canvas.maplibregl-canvas').first()
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    await canvas.click({ position: { x: box.width / 2 - 80, y: box.height / 2 } })
    await expect(main.getByText('1 point', { exact: true })).toBeVisible()
    await canvas.click({ position: { x: box.width / 2 + 80, y: box.height / 2 } })
    await expect(main.getByText('2 points', { exact: true })).toBeVisible()
    expect(routed).toHaveLength(1)
    await main.getByRole('textbox', { name: 'Nom du parcours' }).fill(unique('Le refusé'))

    // Another member takes the 20th save meanwhile
    await saveDrawn('Le vingtième')

    const shown = await watchToasts(page)
    const refused = page.waitForResponse(
      (r) => r.url().endsWith(`/api/teams/${team.slug}/routes`) && r.request().method() === 'POST'
    )
    await main.getByRole('button', { name: 'Créer le parcours' }).click()
    const response = await refused
    expect(response.status()).toBe(403)
    expect(((await response.json()) as { code: string }).code).toBe('PLANNER_QUOTA_REACHED')

    const dialog = page.getByRole('dialog', { name: 'Enregistrements du mois tous utilisés' })
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByText(`${team.name} est en offre Essentielle`, { exact: false })
    ).toBeVisible()
    await expect(dialog.getByText(/repart le 1er/)).toBeVisible()
    expect(await shown()).toEqual([])
    await dialog.getByRole('button', { name: 'Fermer', exact: true }).click()
    await expect(dialog).toHaveCount(0)

    // The refused save counted for nothing: 20 saves, the 20th being the other member's
    const quota = (await getTeam(owner, team.slug)).plannerQuota
    expect(quota).toMatchObject({ used: 20, limit: 20 })
  })

  test('a GPX-tools preview saved at a personal quota spent meanwhile: the dialog says no team is on the Unlimited plan', async ({
    context,
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'drawn on the inline map of a mouse')
    await wholeTestInOneMonth()
    const user = await registerOn(PLANNER_HOST, {
      email: freshAddress('quota-perso-refus'),
      displayName: 'Quota perso refusé',
      password: 'e2e-password',
    })
    const savePreview = (name: string) =>
      hostPost<GpxPreviewDto>(PLANNER_HOST, user, '/api/gpx-previews/from-points', {
        name,
        points: DRAWN,
      } satisfies GpxPreviewFromPointsRequest)
    for (let i = 1; i <= 9; i++) await savePreview(`Tracé ${i}`)
    expect(
      (await hostGet<UserDto>(PLANNER_HOST, user, '/api/users/me')).plannerQuota
    ).toMatchObject({
      used: 9,
      limit: 10,
    })

    await signInOn(context, PLANNER_PIN_HOST, user)
    await stubBasemap(page)
    const routed = await stubRouter(page)
    await page.goto(`${originOf(PLANNER_PIN_HOST)}/outils-gpx/nouveau`)
    const main = page.getByRole('main')
    const canvas = main.locator('canvas.maplibregl-canvas').first()
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    if (!box) throw new Error('the planner map has no box')
    await canvas.click({ position: { x: box.width / 2 - 40, y: box.height / 2 } })
    await expect(main.getByText('1 point', { exact: true })).toBeVisible()
    await canvas.click({ position: { x: box.width / 2 + 40, y: box.height / 2 + 20 } })
    await expect(main.getByText('2 points', { exact: true })).toBeVisible()
    expect(routed).toHaveLength(1)
    await main.getByRole('textbox', { name: 'Nom du parcours' }).fill(unique('Le refusé'))

    // A second tab takes the 10th save
    await savePreview('Le dixième')

    const shown = await watchToasts(page)
    const refused = page.waitForResponse(
      (r) => r.url().endsWith('/api/gpx-previews/from-points') && r.request().method() === 'POST'
    )
    await main.getByRole('button', { name: 'Enregistrer' }).click()
    const response = await refused
    expect(response.status()).toBe(403)
    expect(
      ((await response.json()) as { errorDetails?: { scope?: string } }).errorDetails?.scope
    ).toBe('PERSONAL')

    const dialog = page.getByRole('dialog', { name: 'Enregistrements du mois tous utilisés' })
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByText("Vous n'organisez ni n'administrez aucune équipe en offre Illimitée", {
        exact: false,
      })
    ).toBeVisible()
    await expect(
      dialog.getByText('Organiser ou administrer une équipe en offre Illimitée lève cette limite', {
        exact: false,
      })
    ).toBeVisible()
    await expect(dialog.getByText(/repart le 1er/)).toBeVisible()
    // Someone in no team cannot ask an administrator to lift it: no contact link
    await expect(dialog.getByRole('link', { name: 'Nous contacter' })).toHaveCount(0)
    expect(await shown()).toEqual([])
    await dialog.getByRole('button', { name: 'Fermer', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    expect(
      (await hostGet<UserDto>(PLANNER_HOST, user, '/api/users/me')).plannerQuota
    ).toMatchObject({
      used: 10,
      limit: 10,
    })
  })
})

test.describe('a request to join a full team', () => {
  test.describe.configure({ timeout: 180_000 })

  test('is taken, but « Accepter » is closed with the reason (docs/LEDGER_*.md API-341)', async ({
    context,
    page,
  }) => {
    const owner = await newUser('Limite demandes')
    const team = await teamWithMembers(
      owner,
      unique('Équipe pleine sur demande'),
      FREE_MEMBER_LIMIT,
      {
        visibility: 'PUBLIC',
        joinable: false,
      }
    )
    const candidate = await newUser('Candidature en trop')
    const path = `/api/teams/${team.slug}/join-requests`
    await apiPost(candidate, path, {})

    await signIn(context, owner)
    await page.goto(membersPath(team.slug))
    const section = page.getByRole('main').getByRole('region', { name: '1 demande' })
    await expect(
      section.getByText("Il ne reste aucune place dans l'offre Essentielle.")
    ).toBeVisible()
    await expect(section.getByRole('button', { name: 'Accepter' })).toBeDisabled()
    await expect(section.getByRole('button', { name: 'Refuser' })).toBeEnabled()

    // The server is the authority: it refuses too, and the request stays.
    const { requests } = await apiGet<JoinRequestListResponse>(owner, path)
    expect(await refusal(owner, `${path}/${requests[0].id}/accept`)).toMatchObject({
      status: 409,
      code: 'TEAM_MEMBER_LIMIT_REACHED',
    })
    expect((await apiGet<JoinRequestListResponse>(owner, path)).total).toBe(1)
  })
})
