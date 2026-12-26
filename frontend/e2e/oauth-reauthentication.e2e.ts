import type { Page } from '@playwright/test'
import { newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  authorizeAs,
  authorizeQuery,
  declareClient,
  exchange,
  jwtPayload,
  pkce,
} from './support/oauth'
import { hydrated, pageAs } from './support/ui'

/**
 * The new sign-in an application may ask for (docs/LEDGER_*.md API-275): `prompt=login` and
 * `max_age` show a form on the consent page, without closing the session first, and the `id_token`
 * says when the member signed in. The application is played from Node.
 */

/** Takes what the browser sends to the application's address before it leaves. */
async function interceptApp(page: Page) {
  const seen: string[] = []
  await page.route('https://app.example.org/**', (route) => {
    seen.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>app</p>' })
  })
  return seen
}

/** A member who already consented to an application: only the sign-in is left to ask. */
async function consented() {
  const owner = await newUser(unique('Propriétaire'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet reconnexion')
  await authorizeAs(member, client.clientId, pkce().challenge)
  return { member, client }
}

/** Types the password on the form shown in place. */
async function signInAgain(page: Page, member: { user: { email: string }; password: string }) {
  const form = page.getByTestId('oauth-reauthentication')
  await expect(form).toBeVisible()
  await expect(form).toContainText('Confirmez votre identité')
  await expect(form).not.toContainText('Carnet reconnexion')
  const email = form.getByRole('textbox', { name: 'Adresse e-mail' })
  await hydrated(email)
  await email.fill(member.user.email)
  await form.getByLabel('Mot de passe', { exact: true }).fill(member.password)
  await form.getByRole('button', { name: 'Se connecter', exact: true }).click()
}

const authTimeOf = async (clientId: string, callback: string, verifier: string) => {
  const code = new URL(callback).searchParams.get('code')!
  const { status, tokens } = await exchange(clientId, code, verifier)
  expect(status).toBe(200)
  return jwtPayload(tokens.id_token!).auth_time as number
}

test('prompt=login asks a fresh session to sign in again, and a reload asks once more', async ({
  page,
  context,
}) => {
  const { member, client } = await consented()
  await signIn(context, member)
  const seen = await interceptApp(page)
  const { verifier, challenge } = pkce()
  const url = `/oauth/authorize?${authorizeQuery(client.clientId, challenge, { prompt: 'login' })}`

  await page.goto(url)
  const before = Math.floor(Date.now() / 1000)
  await signInAgain(page, member)
  await expect.poll(() => seen.length).toBe(1)
  // A second of slack: the claim is in whole seconds, on the server's clock.
  expect(await authTimeOf(client.clientId, seen[0], verifier)).toBeGreaterThanOrEqual(before - 1)

  await page.goto(url)
  await expect(page.getByTestId('oauth-reauthentication')).toBeVisible()
  expect(seen).toHaveLength(1)
})

test('max_age met by the session adds no screen; max_age=0 asks once, without looping', async ({
  page,
  context,
}) => {
  const { member, client } = await consented()
  await signIn(context, member)
  const seen = await interceptApp(page)

  // No screen: the page leaves before its `load`.
  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { max_age: '86400' })}`,
    { waitUntil: 'commit' }
  )
  await expect.poll(() => seen.length).toBe(1)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { max_age: '0' })}`
  )
  await signInAgain(page, member)
  await expect.poll(() => seen.length).toBe(2)
  expect(new URL(seen[1]).searchParams.get('code')).toBeTruthy()
})

test('without a session, prompt=login takes one single sign-in', async ({ browser }) => {
  const { member, client } = await consented()
  const anonymous = await pageAs(browser, undefined)
  try {
    const { page } = anonymous
    const seen = await interceptApp(page)
    await page.goto(
      `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'login' })}`
    )
    await signInAgain(page, member)
    await expect.poll(() => seen.length).toBe(1)
    expect(new URL(seen[0]).searchParams.get('code')).toBeTruthy()
  } finally {
    await anonymous.context.close()
  }
})

test('giving up goes to the home, still signed in', async ({ page, context }) => {
  const { member, client } = await consented()
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'login' })}`
  )
  const giveUp = page.getByRole('link', { name: "Abandonner et aller à l'accueil" })
  await hydrated(giveUp)
  await giveUp.click()
  await expect(page).toHaveURL(/\/$/)
  // The session is the one of before: a members-only page opens.
  await page.goto('/profil')
  await expect(page).toHaveURL(/\/profil/)
  expect(seen).toHaveLength(0)
})

test('prompt=none with a session too old returns login_required, never a form', async ({
  page,
  context,
}) => {
  const { member, client } = await consented()
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, {
      prompt: 'none',
      max_age: '0',
    })}`,
    { waitUntil: 'commit' }
  )
  await expect.poll(() => seen.length).toBe(1)
  expect(new URL(seen[0]).searchParams.get('error')).toBe('login_required')
  await expect(page.getByTestId('oauth-reauthentication')).toHaveCount(0)
})
