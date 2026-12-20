import type { OAuthClientDto, OAuthClientListResponse } from '../../src/api/dto'
import { apiDelete, apiGet, type AuthResponse } from '../support/api'
import { authorizeAs, declareClient, pkce } from '../support/oauth'
import { test } from './capture'

/**
 * The captures of « Applications externes » (content/external-apps.*.md, docs/LEDGER_*.md WEB-316):
 * the consent screen of an application one of the club declared, with what it asks beyond an
 * earlier consent marked « Nouveau », then the « Applications autorisées » card.
 */

const APP_NAMES = { fr: 'Tableau du club', en: 'Club dashboard' }
const REDIRECT_URI = 'https://tableau.example.com/callback'
const EARLIER = 'openid read'
const ASKED = 'openid profile read participate'

test('external-apps', async ({ page, language, label, signInAs, shot }) => {
  const APP_NAME = APP_NAMES[language]
  const owner = await signInAs('julien')
  const client = await clubApplication(owner, APP_NAME)
  const viewer = await signInAs('viewer')
  await forget(viewer, client.clientId)
  await authorizeAs(viewer, client.clientId, pkce().challenge, REDIRECT_URI, EARLIER)

  const query = new URLSearchParams({
    response_type: 'code',
    client_id: client.clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: pkce().challenge,
    code_challenge_method: 'S256',
    state: 'aide',
    scope: ASKED,
  })
  // The whole consent screen, taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1350 })
  await page.goto(`/oauth/authorize?${query}`)
  const consent = page.getByTestId('oauth-consent')
  const authorize = consent.getByRole('button', { name: label('oauth.confirm.authorize') })
  await authorize.waitFor()
  await shot('external-apps-consent', {
    // The whole screen: its title, the application, what it asks, then Refuser and Autoriser.
    region: consent,
    highlight: [
      authorize,
      consent.getByTestId('oauth-scope-new').nth(0),
      consent.getByTestId('oauth-scope-new').nth(1),
    ],
  })

  await authorizeAs(viewer, client.clientId, pkce().challenge, REDIRECT_URI, ASKED)
  await page.goto('/profil/appareils')
  const revoke = page.getByRole('button', {
    name: label('oauth.authorized.revokeLabel', { application: APP_NAME }),
  })
  await revoke.waitFor()
  await shot('external-apps-authorized', {
    region: page.locator('.mantine-Paper-root').filter({ has: revoke }).first(),
    highlight: revoke,
  })
  await forget(viewer, client.clientId)
})

/** The club's application, declared by its owner once and found by its name afterwards. */
async function clubApplication(owner: AuthResponse, appName: string): Promise<OAuthClientDto> {
  const { items: mine } = await apiGet<OAuthClientListResponse>(
    owner,
    '/api/users/me/oauth-clients'
  )
  return (
    mine.find((client) => client.name === appName) ??
    (await declareClient(owner, appName, [REDIRECT_URI]))
  )
}

/** Withdraws the viewer's consent, so that a run starts from no earlier one. */
async function forget(viewer: AuthResponse, clientId: string) {
  await apiDelete(viewer, `/api/users/me/authorized-applications/${clientId}`).catch(() => {})
}
