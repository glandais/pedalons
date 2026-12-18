import type { Page } from '@playwright/test'
import { apiGet, type ApiError } from './support/api'
import { pairedDevices } from './support/device'
import { newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  REDIRECT_URI,
  authorizeAs,
  authorizeQuery,
  declareClient,
  exchange,
  pkce,
  postForm,
  userinfoStatus,
} from './support/oauth'
import { stack } from './support/stack'
import { hydrated, pageAs } from './support/ui'
import type { OAuthClientListResponse } from '../src/api/dto'

/**
 * The applications a member declares for the OAuth flow, and what the consent screen does with
 * them (docs/LEDGER_*.md API-201, WEB-316): « Mes applications », the exact comparison of the
 * return address, the owner never shown to the person who consents, a deletion that cuts the
 * accesses, and the platform admin's list. The applications are played from Node; their addresses
 * are intercepted by the test, never reached.
 */

const ORIGIN = stack.baseURL.replace(/\/+$/, '')
const UNKNOWN_CLIENT = `pdl_${'0'.repeat(32)}`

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

const myClients = (who: Parameters<typeof apiGet>[0]) =>
  apiGet<OAuthClientListResponse>(who, '/api/users/me/oauth-clients')

test('a member declares an application from their profile and sees its generated identifier', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Déclarant'))
  await signIn(context, owner)

  await page.goto('/profil/appareils')
  const link = main(page).getByRole('link', { name: 'Mes applications' })
  await hydrated(link)
  await link.click()
  await expect(page).toHaveURL(/\/profil\/appareils\/applications$/)

  const declare = main(page).getByRole('button', { name: 'Déclarer une application' })
  await hydrated(declare)
  await declare.click()
  const dialog = page.getByRole('dialog')
  // Only an edit warns that renaming asks the people who consented again.
  await expect(dialog.getByTestId('oauth-client-edit-warning')).toHaveCount(0)
  await dialog.getByRole('textbox', { name: /^Nom/ }).fill('Carnet e2e')
  await dialog.getByRole('textbox', { name: 'Adresse de retour 1' }).fill(REDIRECT_URI)
  await dialog.getByRole('button', { name: 'Enregistrer' }).click()

  const card = page.getByTestId('oauth-client-card').filter({ hasText: 'Carnet e2e' })
  await expect(card).toBeVisible()
  await expect(card.getByTestId('oauth-client-id')).toHaveText(/^pdl_[0-9a-f]{32}$/)
  await expect(card).toContainText(REDIRECT_URI)
  await expect(card).toContainText("Personne ne l'utilise pour l'instant")
  // The discovery address is the server's, not built from the page's origin.
  await expect(page.getByTestId('oauth-discovery-url')).toContainText(
    '/.well-known/openid-configuration'
  )
})

test('the form refuses an unusable address before any call, and caps the list at five', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Validation'))
  await signIn(context, owner)
  const calls: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/users/me/oauth-clients'))
      calls.push(request.url())
  })

  await page.goto('/profil/appareils/applications')
  const declare = main(page).getByRole('button', { name: 'Déclarer une application' })
  await hydrated(declare)
  await declare.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: /^Nom/ }).fill('Refusée')
  const first = dialog.getByRole('textbox', { name: 'Adresse de retour 1' })
  for (const uri of ['http://app.example.org/cb', 'http://localhost/cb']) {
    await first.fill(uri)
    await dialog.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(dialog.getByText(/^Adresse refusée/)).toBeVisible()
  }
  expect(calls).toHaveLength(0)

  const add = dialog.getByRole('button', { name: 'Ajouter une adresse' })
  for (let i = 0; i < 4; i++) await add.click()
  await expect(dialog.getByRole('textbox', { name: /^Adresse de retour/ })).toHaveCount(5)
  await expect(add).toBeDisabled()
})

test('ten applications is the limit: the button says so, and an eleventh is refused', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Plafond'))
  for (let i = 0; i < 10; i++) await declareClient(owner, `Appli ${i + 1}`)
  expect((await myClients(owner)).maxClients).toBe(10)
  await signIn(context, owner)

  await page.goto('/profil/appareils/applications')
  await expect(page.getByTestId('oauth-client-card')).toHaveCount(10)
  await expect(main(page).getByRole('button', { name: 'Déclarer une application' })).toBeDisabled()

  await expect(declareClient(owner, 'Une de trop')).rejects.toMatchObject({
    status: 409,
    code: 'OAUTH_CLIENT_LIMIT_REACHED',
  } satisfies Partial<ApiError>)
})

test('the consent screen names the registered application, never its owner, and the token follows', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Propriétaire discret'))
  const member = await newUser(unique('Personne qui consent'))
  const client = await declareClient(owner, 'Carnet e2e')
  await signIn(context, member)
  const seen = await interceptApp(page)

  const { verifier, challenge } = pkce()
  await page.goto(
    `/oauth/authorize?${authorizeQuery(client.clientId, challenge, { scope: 'openid' })}`
  )
  const consent = page.getByTestId('oauth-consent')
  await expect(consent).toContainText('Carnet e2e')
  await expect(consent).toContainText(client.clientId)
  await expect(consent).toContainText("n'a pas vérifié cette application")
  await expect(page.getByText(owner.user.displayName)).toHaveCount(0)
  expect(await page.content()).not.toContain(owner.user.displayName)
  expect(await page.content()).not.toContain(owner.user.email)

  // The scope asked for is the only line: « openid ».
  await expect(consent.locator('[data-scope]')).toHaveCount(1)
  await expect(consent.locator('[data-scope="OPENID"]')).toBeVisible()

  const authorize = consent.getByRole('button', { name: 'Autoriser', exact: true })
  await hydrated(authorize)
  await authorize.click()
  await expect.poll(() => seen.length).toBe(1)

  const callback = new URL(seen[0])
  expect(callback.searchParams.get('state')).toBe('s')
  expect(callback.searchParams.get('iss')!.replace(/\/+$/, '')).toBe(ORIGIN)
  const { status, tokens } = await exchange(
    client.clientId,
    callback.searchParams.get('code')!,
    verifier
  )
  expect(status).toBe(200)

  // The renewal takes the client_id: without it, or with another, nothing turns.
  const refresh = tokens.refresh_token!
  const withoutClient = await postForm('/api/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: refresh,
  })
  expect(withoutClient.status).toBe(400)
  expect(withoutClient.json.error).toBe('invalid_request')
  const other = await declareClient(owner, 'Autre appli')
  const wrongClient = await postForm('/api/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: refresh,
    client_id: other.clientId,
  })
  expect(wrongClient.json.error).toBe('invalid_grant')
  const renewed = await postForm('/api/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: refresh,
    client_id: client.clientId,
  })
  expect(renewed.status).toBe(200)
})

test('« Refuser » goes where the server says, with the error, the state and the issuer', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Refus'))
  const member = await newUser(unique('Refuse'))
  const client = await declareClient(owner, 'Carnet e2e')
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(`/oauth/authorize?${authorizeQuery(client.clientId, pkce().challenge)}`)
  const deny = page.getByRole('button', { name: 'Refuser', exact: true })
  await hydrated(deny)
  await deny.click()
  await expect.poll(() => seen.length).toBe(1)

  const back = new URL(seen[0])
  expect(`${back.origin}${back.pathname}`).toBe(REDIRECT_URI)
  expect(back.searchParams.get('error')).toBe('access_denied')
  expect(back.searchParams.get('state')).toBe('s')
  expect(back.searchParams.get('iss')!.replace(/\/+$/, '')).toBe(ORIGIN)
})

test('an unknown client is told in place and nothing is sent to its address', async ({
  page,
  context,
}) => {
  const member = await newUser(unique('Client inconnu'))
  await signIn(context, member)
  const seen = await interceptApp(page)

  await page.goto(`/oauth/authorize?${authorizeQuery(UNKNOWN_CLIENT, pkce().challenge)}`)
  await expect(page.getByTestId('oauth-unknown-client')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Application inconnue' })).toBeVisible()
  expect(seen).toHaveLength(0)
})

test('an address the application did not declare is told in place and nothing is sent to it', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Adresse'))
  const member = await newUser(unique('Adresse inconnue'))
  const client = await declareClient(owner, 'Carnet e2e')
  await signIn(context, member)
  const app = await interceptApp(page)
  const evil = await interceptApp(page, 'https://evil.example/**')

  const query = authorizeQuery(client.clientId, pkce().challenge, {
    redirect_uri: 'https://evil.example/cb',
  })
  await page.goto(`/oauth/authorize?${query}`)
  await expect(page.getByTestId('oauth-unregistered-redirect')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Adresse de retour non reconnue' })).toBeVisible()
  expect(evil).toHaveLength(0)
  expect(app).toHaveLength(0)
})

test('a loopback application is served on whatever port it asks, and the screen says it is local', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Boucle locale'))
  const member = await newUser(unique('Boucle locale membre'))
  const client = await declareClient(owner, 'Outil local', ['http://127.0.0.1/callback'])
  expect(client.redirectUris).toEqual(['http://127.0.0.1/callback'])
  await signIn(context, member)
  const seen = await interceptApp(page, 'http://127.0.0.1:49152/**')

  const query = authorizeQuery(client.clientId, pkce().challenge, {
    redirect_uri: 'http://127.0.0.1:49152/callback',
  })
  await page.goto(`/oauth/authorize?${query}`)
  await expect(
    page.getByText(/Le code partira vers une application installée sur cet appareil/)
  ).toBeVisible()
  const authorize = page.getByRole('button', { name: 'Autoriser', exact: true })
  await hydrated(authorize)
  await authorize.click()
  await expect.poll(() => seen.length).toBe(1)
  expect(new URL(seen[0]).port).toBe('49152')
  expect(new URL(seen[0]).searchParams.get('code')).toBeTruthy()
})

test('renaming an application renames it for the people who use it', async ({
  page,
  context,
  browser,
}) => {
  const owner = await newUser(unique('Renommage'))
  const member = await newUser(unique('Renommage membre'))
  const client = await declareClient(owner, 'Ancien nom')
  const { verifier, challenge } = pkce()
  await exchange(client.clientId, await authorizeAs(member, client.clientId, challenge), verifier)
  await signIn(context, owner)

  await page.goto('/profil/appareils/applications')
  const menu = main(page).getByRole('button', { name: 'Actions pour « Ancien nom »' })
  await hydrated(menu)
  await menu.click()
  await page.getByRole('menuitem', { name: 'Modifier' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('oauth-client-edit-warning')).toBeVisible()
  const name = dialog.getByRole('textbox', { name: /^Nom/ })
  await name.fill('Nouveau nom')
  await dialog.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(
    page.getByTestId('oauth-client-card').filter({ hasText: 'Nouveau nom' })
  ).toBeVisible()

  const other = await pageAs(browser, member)
  try {
    await other.page.goto('/profil/appareils')
    await expect(
      other.page.getByTestId('oauth-authorized-application').filter({ hasText: 'Nouveau nom' })
    ).toBeVisible()
  } finally {
    await other.context.close()
  }
})

test('deleting an application cuts the accesses it opened', async ({ page, context }) => {
  const owner = await newUser(unique('Suppression'))
  const member = await newUser(unique('Suppression membre'))
  const client = await declareClient(owner, 'À supprimer')
  const { verifier, challenge } = pkce()
  const { tokens } = await exchange(
    client.clientId,
    await authorizeAs(member, client.clientId, challenge),
    verifier
  )
  expect(await userinfoStatus(tokens.access_token)).toBe(200)
  expect((await pairedDevices(member)).some((d) => d.applicationName === 'À supprimer')).toBe(true)
  await signIn(context, owner)

  await page.goto('/profil/appareils/applications')
  const menu = main(page).getByRole('button', { name: 'Actions pour « À supprimer »' })
  await hydrated(menu)
  await menu.click()
  await page.getByRole('menuitem', { name: 'Supprimer' }).click()
  const confirm = page.getByTestId('oauth-client-delete')
  await expect(confirm).toContainText("La personne qui l'utilise perdra son accès")
  await page.getByTestId('oauth-client-delete-confirm').click()
  await expect(page.getByTestId('oauth-clients-empty')).toBeVisible()

  expect(await userinfoStatus(tokens.access_token)).toBe(401)
  const renewal = await postForm('/api/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh_token!,
    client_id: client.clientId,
  })
  expect(renewal.json.error).toBe('invalid_grant')
  expect((await pairedDevices(member)).some((d) => d.applicationName)).toBe(false)
})

test('the platform admin sees who declared an application and can delete it', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Modération'))
  const name = unique('Appli modérée')
  const client = await declareClient(owner, name)
  await signIn(context, await roleSession('admin'))

  await page.goto('/plateforme/applications')
  const search = page.getByRole('searchbox', { name: 'Rechercher' })
  await hydrated(search)
  await search.fill(client.clientId)
  const row = page.getByTestId('admin-oauth-client-row').filter({ hasText: client.clientId })
  await expect(row).toBeVisible()
  await expect(row).toContainText(owner.user.email)

  await row.getByRole('button', { name: "Supprimer l'application" }).click()
  // The row alone proves nothing: it also goes while the search typed above reloads the list.
  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' &&
      response.url().includes('/api/admin/oauth-clients/')
  )
  await page.getByTestId('admin-oauth-client-delete-confirm').click()
  expect((await deleted).status()).toBe(204)
  await expect(row).toHaveCount(0)

  expect((await myClients(owner)).items).toHaveLength(0)
})
