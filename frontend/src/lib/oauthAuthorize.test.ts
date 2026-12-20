import { describe, expect, it } from 'vitest'
import { isUsableRedirectUri, parseAuthorizeParams } from './oauthAuthorize'

const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'

function search(overrides: Record<string, string | null> = {}) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: 'Mon appli',
    redirect_uri: 'https://app.example.org/callback',
    code_challenge: CHALLENGE,
    code_challenge_method: 'S256',
    state: 'abc',
  })
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null) params.delete(key)
    else params.set(key, value)
  }
  return params
}

describe('parseAuthorizeParams', () => {
  it('reads a complete request', () => {
    expect(parseAuthorizeParams(search())).toEqual({
      clientId: 'Mon appli',
      redirectUri: 'https://app.example.org/callback',
      codeChallenge: CHALLENGE,
      state: 'abc',
      scope: undefined,
      nonce: undefined,
      responseMode: undefined,
      prompt: undefined,
      maxAge: undefined,
      resource: undefined,
    })
  })

  it('takes response_mode=query and refuses any other', () => {
    expect(parseAuthorizeParams(search({ response_mode: 'query' }))?.responseMode).toBe('query')
    expect(parseAuthorizeParams(search({ response_mode: 'fragment' }))).toBeNull()
    expect(parseAuthorizeParams(search({ response_mode: 'form_post' }))).toBeNull()
  })

  it('reads scope and nonce', () => {
    const params = parseAuthorizeParams(search({ scope: 'openid profile email', nonce: 'n-1' }))
    expect(params?.scope).toBe('openid profile email')
    expect(params?.nonce).toBe('n-1')
  })

  it('reads one resource and refuses two, or one that is too long or invisible', () => {
    const one = new URLSearchParams(search())
    one.append('resource', 'https://mcp.example/mcp')
    expect(parseAuthorizeParams(one)?.resource).toBe('https://mcp.example/mcp')
    one.append('resource', 'https://other.example/mcp')
    expect(parseAuthorizeParams(one)).toBeNull()
    expect(parseAuthorizeParams(search({ resource: 'x'.repeat(301) }))).toBeNull()
    expect(parseAuthorizeParams(search({ resource: 'https://a\u202Eb' }))).toBeNull()
  })

  it('reads prompt and max_age as sent, the backend decides what they mean', () => {
    const params = parseAuthorizeParams(search({ prompt: 'none', max_age: '0' }))
    expect(params?.prompt).toBe('none')
    expect(params?.maxAge).toBe('0')
    expect(parseAuthorizeParams(search({ prompt: 'login' }))?.prompt).toBe('login')
  })

  it.each([
    ['prompt', 'x'.repeat(501)],
    ['prompt', 'none\u202E'],
    ['max_age', 'x'.repeat(501)],
    ['max_age', '1\n2'],
  ])('refuses a %s that is too long or has an invisible character', (name, value) => {
    expect(parseAuthorizeParams(search({ [name]: value }))).toBeNull()
  })

  it.each([
    ['scope', 'x'.repeat(501)],
    ['nonce', 'x'.repeat(501)],
    ['scope', 'openid\u202Eprofile'],
    ['nonce', 'n\n1'],
  ])('refuses a %s that is too long or has an invisible character', (name, value) => {
    expect(parseAuthorizeParams(search({ [name]: value }))).toBeNull()
  })

  it('takes a client_id of up to 255 characters (a metadata document URL), not more', () => {
    const url = (n: number) => `https://client.example.org/${'a'.repeat(n - 27)}`
    expect(parseAuthorizeParams(search({ client_id: url(255) }))?.clientId).toBe(url(255))
    expect(parseAuthorizeParams(search({ client_id: url(256) }))).toBeNull()
  })

  it('takes a request without state', () => {
    expect(parseAuthorizeParams(search({ state: null }))?.state).toBeUndefined()
  })

  it.each([
    ['another response type', { response_type: 'token' }],
    ['no client', { client_id: null }],
    ['a blank client', { client_id: '  ' }],
    ['a client name with a bidi override', { client_id: 'app\u202Egpj.exe' }],
    ['no redirect', { redirect_uri: null }],
    ['no challenge', { code_challenge: null }],
    ['a challenge that is not a SHA-256', { code_challenge: 'short' }],
    ['a plain challenge', { code_challenge_method: 'plain' }],
    ['no challenge method', { code_challenge_method: null }],
  ])('refuses %s', (_, overrides) => {
    expect(parseAuthorizeParams(search(overrides))).toBeNull()
  })
})

describe('isUsableRedirectUri', () => {
  it.each([
    'https://app.example.org/callback',
    'http://localhost:8765/cb?x=1',
    'myapp://callback',
    'com.example.app:/oauth',
  ])('accepts %s', (uri) => {
    expect(isUsableRedirectUri(uri)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,x',
    '/relative',
    '//host/path',
    'https://app.example.org/cb#fragment',
    'https://app.example.org/a b',
    'https://pedalons.fr@elsewhere.example/cb',
    'https://app.example.org/\u202Ecb',
  ])('refuses %s', (uri) => {
    expect(isUsableRedirectUri(uri)).toBe(false)
  })
})
