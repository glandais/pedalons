import type { Page } from '@playwright/test'
import type {
  CreateJoinRequestRequest,
  JoinRequestListResponse,
  UserPreferencesRequest,
} from '../src/api/dto'
import { apiGet, apiPatch, apiPost, withApi, type AuthResponse } from './support/api'
import { addMember, getTeam, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { refusal } from './support/free-tier'
import { waitForNotification } from './support/notifications'
import { hydrated, pageAs } from './support/ui'

/**
 * Asking to join a visible team closed to free joining, docs/LEDGER_*.md API-341: the person asks,
 * the administrators answer at the head of « Membres », the answer comes back.
 */

/** A public team closed to free joining, owned by a fresh account. */
async function closedTeam(label: string) {
  const owner = await newUser(`${label} admin`)
  const team = await newTeam(owner, unique(label), { visibility: 'PUBLIC', joinable: false })
  return { owner, team }
}

const requestsPath = (slug: string) => `/api/teams/${slug}/join-requests`

const askByApi = (who: AuthResponse, slug: string, message?: string) =>
  apiPost(who, requestsPath(slug), { message } satisfies CreateJoinRequestRequest)

const pendingOf = (admin: AuthResponse, slug: string) =>
  apiGet<JoinRequestListResponse>(admin, requestsPath(slug))

const pendingText = (page: Page) =>
  page.getByRole('main').getByText('Demande envoyée, en attente de réponse')

/** From the team page: the button, the dialog, the message, « Envoyer la demande ». */
async function ask(page: Page, teamSlug: string, message: string) {
  await page.goto(`/equipes/${teamSlug}`)
  const open = page.getByRole('button', { name: 'Demander à rejoindre', exact: true })
  await hydrated(open)
  await open.click()
  const dialog = page.getByRole('dialog', { name: 'Demander à rejoindre' })
  await dialog.getByRole('textbox', { name: 'Votre message (facultatif)' }).fill(message)
  await dialog.getByRole('button', { name: 'Envoyer la demande' }).click()
  await expect(dialog).toBeHidden()
  await expect(pendingText(page)).toBeVisible()
}

/** The requests section at the head of the members page. */
async function requestsSection(page: Page, teamSlug: string, title = '1 demande') {
  await page.goto(`/equipes/${teamSlug}/admin/membres`)
  const section = page.getByRole('main').getByRole('region', { name: title })
  await expect(section).toBeVisible()
  return section
}

test('a request with a message is accepted from the members page, and the person is told', async ({
  browser,
  context,
  page,
}) => {
  const { owner, team } = await closedTeam('Demande acceptée')
  const candidate = await newUser('Candidature acceptée')
  await signIn(context, candidate)
  await ask(page, team.slug, 'Je roule le dimanche matin')

  await waitForNotification(
    owner,
    (n) => n.teamSlug === team.slug && n.changes.includes('JOIN_REQUESTED'),
    'the request reaches the administrator'
  )

  const admin = await pageAs(browser, owner)
  try {
    const section = await requestsSection(admin.page, team.slug)
    await expect(section.getByText(candidate.user.displayName)).toBeVisible()
    await expect(section.getByText('Je roule le dimanche matin')).toBeVisible()
    const accept = section.getByRole('button', { name: 'Accepter' })
    await hydrated(accept)
    await accept.click()
    await expect(
      admin.page.getByText(`${candidate.user.displayName} fait maintenant partie de l'équipe.`)
    ).toBeVisible()
    await expect(section).toHaveCount(0)
  } finally {
    await admin.context.close()
  }

  expect((await getTeam(candidate, team.slug)).role).toBe('MEMBER')
  await waitForNotification(
    candidate,
    (n) => n.teamSlug === team.slug && n.changes.includes('JOIN_ACCEPTED'),
    'the answer reaches the person'
  )
  await page.goto('/notifications')
  await expect(
    page.getByRole('main').getByText(`Votre demande est acceptée : bienvenue dans ${team.name}`)
  ).toBeVisible()
})

test('after a refusal the person reads the date, with no button, and the API refuses another', async ({
  browser,
  context,
  page,
}) => {
  const { owner, team } = await closedTeam('Demande refusée')
  const candidate = await newUser('Candidature refusée')
  await askByApi(candidate, team.slug, 'Bonjour')

  const admin = await pageAs(browser, owner)
  try {
    const section = await requestsSection(admin.page, team.slug)
    const decline = section.getByRole('button', { name: 'Refuser' })
    await hydrated(decline)
    await decline.click()
    const dialog = admin.page.getByRole('dialog', { name: 'Refuser' })
    await dialog.getByRole('button', { name: 'Refuser' }).click()
    await expect(admin.page.getByText('Demande refusée.', { exact: true })).toBeVisible()
    await expect(section).toHaveCount(0)
  } finally {
    await admin.context.close()
  }

  await signIn(context, candidate)
  await page.goto(`/equipes/${team.slug}`)
  const main = page.getByRole('main')
  await expect(
    main.getByText(
      /Votre demande n'a pas été acceptée\. Vous pourrez en envoyer une autre à partir du \d{1,2}(er)? \p{L}+\.? \d{4}\./u
    )
  ).toBeVisible()
  await expect(main.getByRole('button', { name: 'Demander à rejoindre' })).toHaveCount(0)
  expect(await refusal(candidate, requestsPath(team.slug), {})).toMatchObject({
    status: 409,
    code: 'TEAM_JOIN_REQUEST_TOO_SOON',
  })
})

test('a request is withdrawn, then sent again', async ({ context, page }) => {
  const { owner, team } = await closedTeam('Demande retirée')
  const candidate = await newUser('Candidature retirée')
  await signIn(context, candidate)
  await ask(page, team.slug, 'Première demande')

  const withdraw = page.getByRole('button', { name: 'Retirer ma demande' })
  await hydrated(withdraw)
  await withdraw.click()
  const dialog = page.getByRole('dialog', { name: 'Retirer ma demande' })
  await dialog.getByRole('button', { name: 'Retirer ma demande' }).click()
  await expect(page.getByText('Demande retirée.', { exact: true })).toBeVisible()
  await expect(pendingText(page)).toHaveCount(0)
  expect((await pendingOf(owner, team.slug)).total).toBe(0)

  await ask(page, team.slug, 'Deuxième demande')
  const pending = await pendingOf(owner, team.slug)
  expect(pending.requests.map((r) => r.message)).toEqual(['Deuxième demande'])
})

test('the organizer role sees no request', async ({ context, page }) => {
  const { team } = await closedTeam('Demande et organisation')
  const organizer = await newUser('Organisation sans demandes')
  const candidate = await newUser('Candidature discrète')
  await addMember(team.slug, organizer, 'ORGANIZER')
  await askByApi(candidate, team.slug, 'Message réservé')

  expect(
    await withApi(organizer, async (api) => (await api.get(requestsPath(team.slug))).status())
  ).toBe(403)

  await signIn(context, organizer)
  await page.goto(`/equipes/${team.slug}/admin/membres`)
  await expect(page).not.toHaveURL(/\/admin\/membres/)
  await expect(page.getByText(candidate.user.displayName)).toHaveCount(0)
  await expect(page.getByText('Message réservé')).toHaveCount(0)
})

test('a private team answers a request exactly like a team that does not exist', async () => {
  const owner = await newUser('Demande équipe privée')
  const team = await newTeam(owner, unique('Équipe cachée'), { visibility: 'TEAM' })
  const outsider = await newUser('Candidature à l’aveugle')
  const absent = `${team.slug}-absente`

  const answer = (slug: string, method: 'post' | 'delete') =>
    withApi(outsider, async (api) => {
      const response =
        method === 'post'
          ? await api.post(requestsPath(slug), { data: {} })
          : await api.delete(`${requestsPath(slug)}/mine`)
      return { status: response.status(), body: (await response.text()).replaceAll(slug, '{slug}') }
    })

  for (const method of ['post', 'delete'] as const) {
    const hidden = await answer(team.slug, method)
    expect(hidden.status).toBe(404)
    expect(hidden).toEqual(await answer(absent, method))
  }
})

test.describe('on a phone, in the dark, in English', () => {
  test.use({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' })

  const english: UserPreferencesRequest = { language: 'en' }

  const fits = (page: Page) =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390)

  test('the dialog and the requests section', async ({ context, page }) => {
    const { owner, team } = await closedTeam('Demande sur téléphone')
    const candidate = await newUser('Candidature anglophone')
    await apiPatch(candidate, '/api/users/me/preferences', english)
    await signIn(context, candidate)

    await page.goto(`/equipes/${team.slug}`)
    const open = page.getByRole('button', { name: 'Ask to join', exact: true })
    await hydrated(open)
    await open.click()
    const dialog = page.getByRole('dialog', { name: 'Ask to join' })
    await dialog
      .getByRole('textbox', { name: 'Your message (optional)' })
      .fill('A rather long message, to see that it wraps on a narrow screen. '.repeat(3))
    await fits(page)
    await dialog.getByRole('button', { name: 'Send the request' }).click()
    await expect(page.getByText('Request sent, awaiting an answer')).toBeVisible()
    await fits(page)

    await apiPatch(owner, '/api/users/me/preferences', english)
    await context.clearCookies()
    await signIn(context, owner)
    const section = await requestsSection(page, team.slug, '1 request')
    await expect(section.getByRole('button', { name: 'Accept' })).toBeVisible()
    await expect(section.getByRole('button', { name: 'Decline' })).toBeVisible()
    await fits(page)
  })
})
