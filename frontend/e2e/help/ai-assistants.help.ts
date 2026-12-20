import { pkce } from '../support/oauth'
import { ASSISTANT } from './answers'
import { test } from './capture'

/**
 * The capture of « Brancher un assistant IA » (content/ai-assistants.*.md, docs/LEDGER_*.md MCP-5):
 * the consent screen of an assistant, with the three accesses the page explains. The request's
 * description comes from `answers.ts`. The help page itself is absent from a stack without an MCP
 * server; this screen is not.
 */
test('ai-assistants', async ({ page, label, signInAs, shot }) => {
  await signInAs('viewer')
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: ASSISTANT.clientId,
    redirect_uri: ASSISTANT.redirectUri,
    code_challenge: pkce().challenge,
    code_challenge_method: 'S256',
    state: 'aide',
    scope: ASSISTANT.scope,
  })
  // The whole consent screen, taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  await page.goto(`/oauth/authorize?${query}`)
  const consent = page.getByTestId('oauth-consent')
  const authorize = consent.getByRole('button', { name: label('oauth.confirm.authorize') })
  await authorize.waitFor()
  await shot('ai-assistants-consent', { region: consent, highlight: authorize })
})
