import type { RideTemplateDto, RideTemplateRequest } from '../src/api/dto'
import { newAd } from './support/ads'
import { apiPost, type AuthResponse } from './support/api'
import { addMember, newTeam, newTeamPage, newUser, updateTeam } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newPost, postPath } from './support/posts'
import { groupId, newRide, ridePath } from './support/rides'
import {
  newRoute,
  newTrip,
  routePath,
  stageMapPath,
  stagePath,
  tripPath,
  windingTrack,
} from './support/routes'
import { rawDocument, sessionCookie } from './support/ssr'

/**
 * The pages that send the visitor elsewhere — a module switched off, a role, a map without a route —
 * as the server answers them, before any JavaScript (docs/LEDGER_*.md WEB-378): a real 302, where
 * the page's `<Navigate>` alone answered 200 with an empty page. The sections of a team are in
 * team-modules-off.e2e.ts, where each (route, role) pair lands in routes-render.e2e.ts.
 */

/** The server's own answer for `path`: its status, and where it sends to. */
async function answer(path: string, auth?: AuthResponse) {
  const { status, headers } = await rawDocument(path, {
    cookie: auth ? sessionCookie(auth) : undefined,
  })
  if (status === 302) {
    expect(headers['cache-control'], `${path}: cache-control`).toContain('no-store')
    expect(headers['vary']?.toLowerCase(), `${path}: vary`).toContain('cookie')
  }
  return `${status} ${headers['location'] ?? ''}`.trim()
}

test('the forms and the management pages: a plain member, then the modules off', async () => {
  const owner = await newUser(unique('Direction gardes'))
  const member = await newUser(unique('Membre gardes'))
  const team = await newTeam(owner, unique('Gardes en 302'))
  await addMember(team.slug, member)
  const [ride, trip, post, route, ad, page, template] = await Promise.all([
    newRide(owner, team.slug, unique('Sortie gardée')),
    newTrip(owner, team.slug, unique('Voyage gardé'), [{ name: 'Étape 1' }]),
    newPost(owner, team.slug, unique('Article gardé')),
    newRoute(owner, team.slug, unique('Parcours gardé'), windingTrack()),
    newAd(owner, team.slug, { name: unique('Annonce gardée') }),
    newTeamPage(owner, team.slug, unique('Page gardée'), 'Page.'),
    apiPost<RideTemplateDto>(owner, `/api/teams/${team.slug}/ride-templates`, {
      name: unique('Modèle gardé'),
      markdown: '',
      visibility: 'TEAM',
      status: 'PUBLISHED',
      groups: [{ name: 'Groupe A' }],
    } satisfies RideTemplateRequest),
  ])

  const base = `/equipes/${team.slug}`
  const routes = `${base}/parcours`
  const ads = `${base}/annonces`
  /** Each page, and where a plain member goes; the last field, whether a module governs it. */
  const pages: [path: string, member: string | undefined, module: boolean][] = [
    [`${base}/sorties/nouvelle`, base, true],
    [`${ridePath(team.slug, ride.slug)}/modifier`, ridePath(team.slug, ride.slug), true],
    [`${base}/voyages/nouveau`, base, true],
    [`${tripPath(team.slug, trip.slug)}/modifier`, tripPath(team.slug, trip.slug), true],
    [`${base}/articles/nouveau`, base, true],
    [`${postPath(team.slug, post.slug)}/modifier`, postPath(team.slug, post.slug), true],
    [`${routes}/nouveau`, routes, true],
    [`${routes}/generer`, routes, true],
    [`${routePath(team.slug, route.slug)}/modifier`, routes, true],
    // Any member writes an ad; only its author or an administrator edits it.
    [`${ads}/nouvelle`, undefined, true],
    [`${ads}/${ad.slug}/modifier`, ads, true],
    [`${base}/admin/modeles-sortie/nouveau`, base, false],
    // Without rides the API serves no template: its form is a 404 then.
    [`${base}/admin/modeles-sortie/${template.slug}/modifier`, base, true],
    [`${base}/admin/modeles-sortie`, base, false],
    [`${base}/admin/programme-sorties`, base, false],
    [`${base}/admin/lieux`, base, false],
    [`${base}/admin/signalements`, base, false],
    [`${base}/admin/parametres`, base, false],
    [`${base}/admin/parametres/identite`, base, false],
    [`${base}/admin/parametres/departs`, base, false],
    [`${base}/admin/parametres/visibilite`, base, false],
    [`${base}/admin/parametres/fonctions`, base, false],
    [`${base}/admin/parametres/offre`, base, false],
    [`${base}/admin/parametres/webhooks`, base, false],
    [`${base}/admin/parametres/suppression`, base, false],
    [`${base}/admin/membres`, base, false],
    [`${base}/admin/tags`, base, false],
    [`${base}/admin/pages`, base, false],
    [`${base}/admin/pages/nouvelle`, base, false],
    [`${base}/admin/pages/${page.slug}/modifier`, base, false],
  ]

  for (const [path, to] of pages) {
    expect.soft(await answer(path, owner), `${path}, administrator`).toBe('200')
    expect.soft(await answer(path, member), `${path}, member`).toBe(to ? `302 ${to}` : '200')
    // The login comes before the role.
    expect
      .soft(await answer(path), `${path}, anonymous`)
      .toBe(`302 /connexion?next=${encodeURIComponent(path)}`)
  }

  // The administration's own address has no page: its first tab, or the team.
  expect.soft(await answer(`${base}/admin`, owner)).toBe(`302 ${base}/admin/parametres`)
  expect.soft(await answer(`${base}/admin`, member)).toBe(`302 ${base}`)
  // The platform's administration, for a person who does not administer it.
  for (const path of ['/plateforme', '/plateforme/equipes'])
    expect.soft(await answer(path, member), path).toBe('302 /')
  // What does not exist is a 404 in its edit form, as on its page.
  for (const path of [`${ads}/inconnue/modifier`, `${base}/admin/modeles-sortie/inconnu/modifier`])
    expect.soft(await answer(path, owner), path).toBe('404')

  await updateTeam(owner, team, { enableRoutes: false, enablePosts: false, enableAds: false })
  for (const [path, , module] of pages) {
    const status = await answer(path, owner)
    if (!module) expect.soft(status, `${path}, modules off`).toBe('200')
    // A content the API no longer serves is a 404, and stays one.
    else expect.soft([`302 ${base}`, '404'], `${path}, modules off`).toContain(status)
  }
  for (const path of [`${base}/sorties/nouvelle`, `${base}/articles/nouveau`, `${routes}/nouveau`])
    expect.soft(await answer(path, owner), `${path}, module off`).toBe(`302 ${base}`)
})

test('the fullscreen maps that have no route to draw', async () => {
  const owner = await newUser(unique('Direction cartes'))
  const team = await newTeam(owner, unique('Cartes en 302'), { visibility: 'PUBLIC' })
  const route = await newRoute(owner, team.slug, unique('Boucle'), windingTrack(), {
    visibility: 'PUBLIC',
  })
  const open = { visibility: 'PUBLIC' } as const
  const [bare, drawn, several, trip] = await Promise.all([
    newRide(owner, team.slug, unique('Sans parcours'), open),
    newRide(owner, team.slug, unique('Avec parcours'), {
      ...open,
      groups: [{ name: 'Groupe A', routeSlug: route.slug }],
    }),
    newRide(owner, team.slug, unique('Deux groupes'), {
      ...open,
      groups: [{ name: 'Groupe A' }, { name: 'Groupe B', routeSlug: route.slug }],
    }),
    newTrip(
      owner,
      team.slug,
      unique('Voyage à cartes'),
      [{ name: 'Étape nue' }, { name: 'Étape tracée', routeSlug: route.slug }],
      open
    ),
  ])

  const ride = (slug: string) => ridePath(team.slug, slug)
  expect(await answer(`${ride(bare.slug)}/carte`)).toBe(`302 ${ride(bare.slug)}`)
  expect(await answer(`${ride(drawn.slug)}/carte`)).toBe('200')

  const group = (name: string) => `${ride(several.slug)}/groupes/${groupId(several, name)}`
  expect(await answer(`${group('Groupe A')}/carte`)).toBe(`302 ${group('Groupe A')}`)
  expect(await answer(`${group('Groupe B')}/carte`)).toBe('200')

  const [nue, tracee] = trip.stages.map((stage) => stage.slug)
  expect(await answer(stageMapPath(team.slug, trip.slug, nue))).toBe(
    `302 ${stagePath(team.slug, trip.slug, nue)}`
  )
  expect(await answer(stageMapPath(team.slug, trip.slug, tracee))).toBe('200')
})

test('the central sign-in screen hands a dead reset link over to the forgotten-password form', async () => {
  const context = new URLSearchParams({
    client_id: `alias:${'0'.repeat(13)}`,
    state: 's'.repeat(43),
    code_challenge: 'c'.repeat(43),
    code_challenge_method: 'S256',
    next: '/',
  }).toString()
  const member = await newUser(unique('Déjà là'))
  const path = `/connexion/site?${context}&mode=forgot`
  expect(await answer(path)).toBe(`302 /mot-de-passe-oublie?${context}`)
  // That form is closed to a member, who continues from this page.
  expect(await answer(path, member)).toBe('200')
})
