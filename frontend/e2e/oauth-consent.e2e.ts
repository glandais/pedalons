import type { Page } from '@playwright/test'
import { apiPut } from './support/api'
import { newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { REDIRECT_URI, authorizeAs, authorizeQuery, declareClient, pkce } from './support/oauth'
import { hydrated, pageAs } from './support/ui'
import type { OAuthClientRequest } from '../src/api/dto'

/**
 * The scopes on the consent screen and the consent the server remembers (docs/LEDGER_*.md API-270,
 * WEB-316): a second identical authorization needs no screen, a scope more does, an application
 * installed on the device always asks, « Applications autorisées » withdraws, `prompt` is honoured
 * and a renamed application asks again. The applications are played from Node; their addresses are
 * intercepted by the test, never reached.
 */

const main = (page: Page) => page.getByRole('main')

/** Takes what the browser sends to an application's address before it leaves. */
async function interceptApp(page: Page, urlGlob = 'https://app.example.org/**') {
  const seen: string[] = []
  await page.route(urlGlob, (route) => {
    seen.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>app</p>' })
  })
  return seen
}

/** An application, its owner, a member who consented to it with `scope` and the browser of that member. */
async function consentedApp(
  context: Parameters<typeof signIn>[0],
  options: { scope?: string; redirectUris?: string[]; consentUri?: string } = {}
) {
  const owner = await newUser(unique('Propriétaire'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet consent', options.redirectUris)
  await authorizeAs(member, client.clientId, pkce().challenge, options.consentUri, options.scope)
  await signIn(context, member)
  return { owner, member, client }
}

test('a second identical authorization needs no screen: the browser arrives at the return address', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Propriétaire'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet consent')
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`)
  const authorize = page.getByTestId('oauth-consent').getByRole('button', { name: 'Autoriser' })
  await hydrated(authorize)
  await authorize.click()
  await expect.poll(() => seen.length).toBe(1)

  // No screen: the page leaves for the return address as soon as it runs, before its `load` —
  // waiting for that would see the navigation interrupted.
  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`, {
    waitUntil: 'commit',
  })
  await expect.poll(() => seen.length).toBe(2)
  expect(new URL(seen[1]).searchParams.get('code')).toBeTruthy()
  expect(new URL(seen[1]).searchParams.get('state')).toBe('s')
})

test('prompt=consent shows the screen even after a consent', async ({ page, context }) => {
  const { client } = await consentedApp(context)
  const seen = await interceptApp(page)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'consent' })}`
  )
  await expect(page.getByTestId('oauth-consent')).toBeVisible()
  expect(seen).toHaveLength(0)
})

test('a scope more than the consent shows the screen, with « Nouveau » on what is added', async ({
  page,
  context,
}) => {
  const { client } = await consentedApp(context, { scope: 'openid read' })
  const seen = await interceptApp(page)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, {
      scope: 'openid content',
    })}`
  )
  const consent = page.getByTestId('oauth-consent')
  await expect(consent).toBeVisible()
  // content closes the ladder: read, participate, content — the consent held openid and read.
  await expect(consent.locator('[data-scope]')).toHaveCount(4)
  await expect(consent.getByTestId('oauth-scope-new')).toHaveCount(2)
  await expect(
    consent.locator('[data-scope="CONTENT"]').getByTestId('oauth-scope-new')
  ).toBeVisible()
  expect(seen).toHaveLength(0)
})

test('an application installed on the device asks every time, and the screen says so', async ({
  page,
  context,
}) => {
  const { client } = await consentedApp(context, {
    redirectUris: ['http://127.0.0.1/callback'],
    consentUri: 'http://127.0.0.1:49152/callback',
  })
  const seen = await interceptApp(page, 'http://127.0.0.1:49152/**')

  const query = authorizeQuery(client.clientId, pkce().challenge, {
    redirect_uri: 'http://127.0.0.1:49152/callback',
  })
  await page.goto(`/oauth/authorize?${query}`)
  const consent = page.getByTestId('oauth-consent')
  await expect(consent).toBeVisible()
  // The screen names the site (`appName`, « Pédalons E2E » on this stack), not « Pédalons » itself.
  await expect(consent).toContainText('Pédalons E2E vous demandera votre accord à chaque fois')
  expect(seen).toHaveLength(0)
})

test('the built-in « Pédalons MCP » client warns it runs on this computer, asks every time and lists in « Applications autorisées »', async ({
  page,
  context,
}) => {
  const member = await newUser(unique('Membre'))
  await signIn(context, member)
  const seen = await interceptApp(page, 'http://127.0.0.1:49152/**')

  const query = authorizeQuery('pedalons:mcp', pkce().challenge, {
    redirect_uri: 'http://127.0.0.1:49152/callback',
  })
  await page.goto(`/oauth/authorize?${query}`)
  const consent = page.getByTestId('oauth-consent')
  await expect(consent).toBeVisible()
  await expect(consent).toContainText('Pédalons MCP')
  await expect(consent).toContainText('il tourne sur votre ordinateur')
  await expect(consent).toContainText('vous demandera votre accord à chaque fois')
  expect(seen).toHaveLength(0)

  const authorize = consent.getByRole('button', { name: 'Autoriser' })
  await hydrated(authorize)
  await authorize.click()
  await expect.poll(() => seen.length).toBe(1)

  // The same request asks again: nothing is remembered for a client in no table.
  await page.goto(`/oauth/authorize?${query}`)
  await expect(page.getByTestId('oauth-consent')).toBeVisible()
})

test('« Applications autorisées » lists the application and its scopes; withdrawing it makes the next authorization ask again', async ({
  page,
  context,
}) => {
  const { client } = await consentedApp(context, { scope: 'openid read' })

  await page.goto('/profil/appareils')
  const card = page
    .getByTestId('oauth-authorized-application')
    .filter({ hasText: 'Carnet consent' })
  await expect(card).toBeVisible()
  await expect(card).toContainText(client.clientId)
  await expect(card.locator('[data-scope="OPENID"]')).toBeVisible()
  await expect(card.locator('[data-scope="READ"]')).toBeVisible()
  // The same session is no longer listed among the paired devices.
  await expect(main(page).getByText('Application « Carnet consent »')).toHaveCount(0)

  const revoke = card.getByRole('button', { name: "Retirer l'accès à « Carnet consent »" })
  await hydrated(revoke)
  await revoke.click()
  await page.getByRole('dialog').getByRole('button', { name: "Retirer l'accès" }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByTestId('oauth-authorized-empty')).toBeVisible()

  const seen = await interceptApp(page)
  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`)
  await expect(page.getByTestId('oauth-consent')).toBeVisible()
  expect(seen).toHaveLength(0)
})

test('renaming the application makes the next authorization ask again', async ({
  page,
  context,
}) => {
  const { owner, client } = await consentedApp(context)
  await apiPut(owner, `/api/users/me/oauth-clients/${client.id}`, {
    name: 'Carnet renommé',
    redirectUris: [REDIRECT_URI],
  } satisfies OAuthClientRequest)
  const seen = await interceptApp(page)

  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`)
  const consent = page.getByTestId('oauth-consent')
  await expect(consent).toBeVisible()
  await expect(consent).toContainText('Carnet renommé')
  expect(seen).toHaveLength(0)
})

test('prompt=none with no session offers a card, and only the click returns login_required', async ({
  browser,
}) => {
  const owner = await newUser(unique('Propriétaire discret'))
  const client = await declareClient(owner, 'Carnet consent')
  const anonymous = await pageAs(browser, undefined)
  try {
    const { page } = anonymous
    const seen = await interceptApp(page)
    await page.goto(
      `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'none' })}`
    )
    const card = page.getByTestId('oauth-offer-return')
    await expect(card).toBeVisible()
    await expect(card).toContainText('Carnet consent')
    expect(await page.content()).not.toContain(owner.user.displayName)
    expect(seen).toHaveLength(0)

    const back = card.getByRole('button', { name: 'Revenir à « Carnet consent »' })
    await hydrated(back)
    await back.click()
    await expect.poll(() => seen.length).toBe(1)
    expect(new URL(seen[0]).searchParams.get('error')).toBe('login_required')
    expect(new URL(seen[0]).searchParams.get('state')).toBe('s')
  } finally {
    await anonymous.context.close()
  }
})

test('prompt=none signed in, with no consent, offers the card too: consent_required after the click', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Propriétaire'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet consent')
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'none' })}`
  )
  const card = page.getByTestId('oauth-offer-return')
  await expect(card).toBeVisible()
  expect(seen).toHaveLength(0)
  const back = card.getByRole('button', { name: 'Revenir à « Carnet consent »' })
  await hydrated(back)
  await back.click()
  await expect.poll(() => seen.length).toBe(1)
  expect(new URL(seen[0]).searchParams.get('error')).toBe('consent_required')
})

test('prompt=none after a consent arrives directly, with a code', async ({ page, context }) => {
  const { client } = await consentedApp(context)
  const seen = await interceptApp(page)

  // No screen: the page leaves before its `load` (see « a second identical authorization »).
  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'none' })}`,
    { waitUntil: 'commit' }
  )
  await expect.poll(() => seen.length).toBe(1)
  expect(new URL(seen[0]).searchParams.get('code')).toBeTruthy()
  await expect(page.getByTestId('oauth-consent')).toHaveCount(0)
})

test('the consent screen names the scopes, never the owner', async ({ page, context }) => {
  const owner = await newUser(unique('Propriétaire discret'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet consent')
  await signIn(context, member)

  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`)
  const consent = page.getByTestId('oauth-consent')
  await expect(consent.locator('[data-scope]')).toHaveCount(2)
  await expect(consent).not.toContainText('tout ce que votre compte')
  expect(await page.content()).not.toContain(owner.user.displayName)
  expect(await page.content()).not.toContain(owner.user.email)
})

test('a request without scope, or with one Pédalons does not know, is told in place', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Propriétaire'))
  const member = await newUser(unique('Membre'))
  const client = await declareClient(owner, 'Carnet consent')
  await signIn(context, member)
  const seen = await interceptApp(page)

  const withoutScope = authorizeQuery(client.clientId, pkce().challenge)
  withoutScope.delete('scope')
  await page.goto(`/oauth/authorize?${withoutScope}`)
  await expect(page.getByTestId('oauth-scope-invalid')).toBeVisible()

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { scope: 'READ' })}`
  )
  await expect(page.getByTestId('oauth-scope-invalid')).toBeVisible()

  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge, { prompt: 'select_account' })}`
  )
  await expect(page.getByTestId('oauth-request-unsupported')).toBeVisible()
  expect(seen).toHaveLength(0)
})
