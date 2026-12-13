import { describe, expect, it } from 'vitest'
import { normalizeRedirectUri } from './oauthRedirectUris'

// The table of docs/LEDGER_*.md API-201 (shared with the backend's OAuthRedirectUrisTest).
describe('normalizeRedirectUri', () => {
  it.each([
    ['https://app.example.org/callback', 'https://app.example.org/callback', 'HTTPS'],
    ['HTTPS://App.Example.org:443/cb?x=1', 'https://app.example.org/cb?x=1', 'HTTPS'],
    ['https://app.example.org:8443/cb', 'https://app.example.org:8443/cb', 'HTTPS'],
    ['https://app.example.org', 'https://app.example.org', 'HTTPS'],
    ['http://127.0.0.1:8080/cb', 'http://127.0.0.1/cb', 'LOOPBACK'],
    ['http://[::1]/cb', 'http://[::1]/cb', 'LOOPBACK'],
    ['com.example.app:/oauth2redirect', 'com.example.app:/oauth2redirect', 'PRIVATE_SCHEME'],
    ['Com.Example.App://cb', 'com.example.app://cb', 'PRIVATE_SCHEME'],
  ])('accepts %s', (raw, uri, kind) => {
    expect(normalizeRedirectUri(raw)).toEqual({ uri, kind })
  })

  it.each([
    'http://localhost:3000/cb',
    'http://app.example.org/cb',
    'http://192.168.1.2/cb',
    'pedalons://cb',
    'myapp:/cb',
    'fr.pedalons.app:/cb',
    'fr.pedalons:/cb',
    'javascript:alert(1)',
    'data:text/html,x',
    'file:///etc',
    'https://app.example.org/cb#x',
    'https://app.example.org/cb#',
    'https://pedalons.fr@evil.example/cb',
    'https://app.example.org/c b',
    'https://app.example.org/c\u202Eb',
    'https://app.example.org/c\nb',
    '/callback',
    'https:///cb',
    'https:x',
    '',
    '   ',
  ])('refuses %j', (raw) => {
    expect(normalizeRedirectUri(raw)).toBeNull()
  })
})
