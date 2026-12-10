import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isVisitorErrorRelevant,
  visitorApiPath,
  visitorBrowser,
  visitorContext,
  visitorLogs,
  visitorRoute,
} from './visitorContext'

// The same cases as VisitorRedactorTest on the backend: both sides must reduce alike.
describe('visitorContext', () => {
  it('keeps nothing that identifies', () => {
    expect(
      visitorContext({
        platform: 'WEB',
        appVersion: 'abc1234',
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/103.0.5060.114 Safari/537.36',
        route: '/equipes/mon-club/sorties/abc',
        locale: 'fr',
        timezone: 'Europe/Paris',
        teamSlug: 'mon-club',
      })
    ).toEqual({
      platform: 'WEB',
      appVersion: 'abc1234',
      userAgent: 'Chrome 103 · macOS',
      route: '/equipes/…',
      locale: 'fr',
    })
  })

  it('reduces paths', () => {
    expect(visitorRoute('/connexion')).toBe('/connexion')
    expect(visitorRoute('/')).toBe('/')
    expect(visitorRoute('/0612345678')).toBe('/…')
    expect(visitorApiPath('/api/auth/login')).toBe('/api/auth/login')
    expect(visitorApiPath('/api/auth/passkeys/0j6fq2zyd3kxb')).toBe('/api/auth/passkeys/…')
    expect(visitorApiPath('/api/teams/mon-club/rides')).toBe('/api/teams/…')
  })

  it('names the browser', () => {
    expect(
      visitorBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      )
    ).toBe('Safari 17 · iOS')
    expect(
      visitorBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0'
      )
    ).toBe('Firefox 128 · Windows')
    expect(visitorBrowser('something else')).toBeUndefined()
  })

  it('keeps only the failed calls of the log', () => {
    const entry = (source: string, message: string) => ({
      ts: '2026-12-11T10:00:00Z',
      level: 'WARN' as const,
      source,
      message,
    })
    const entries = [
      entry('navigation', '/equipes/mon-club'),
      entry('console', 'bonjour Léa'),
      entry('http', 'POST /api/auth/login 500 INTERNAL_ERROR'),
      entry('http', 'GET /api/teams/mon-club ERR_NETWORK'),
    ]
    expect(visitorLogs(entries).map((e) => e.message)).toEqual([
      'POST /api/auth/login 500 INTERNAL_ERROR',
      'GET /api/teams/… ERR_NETWORK',
    ])
    const many = Array.from({ length: 60 }, () => entry('http', 'GET /api/config 500'))
    expect(visitorLogs(many)).toHaveLength(50)
  })
})

describe('isVisitorErrorRelevant', () => {
  afterEach(() => vi.restoreAllMocks())

  const ours = `at Xe (${window.location.origin}/assets/LoginPage-Bx1_aZ9q.js:1:2345)`

  it('wants a stack in our own code', () => {
    expect(isVisitorErrorRelevant(ours)).toBe(true)
    expect(isVisitorErrorRelevant('at x (https://ads.example.com/assets/tag.js:1:1)')).toBe(false)
    expect(isVisitorErrorRelevant(undefined)).toBe(false)
  })

  it('ignores declared robots', () => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get')
    userAgent.mockReturnValue('Mozilla/5.0 (compatible; Googlebot/2.1)')
    expect(isVisitorErrorRelevant(ours)).toBe(false)
    userAgent.mockReturnValue('Mozilla/5.0 (Linux; Android 12; CUBOT X50) Chrome/120.0')
    expect(isVisitorErrorRelevant(ours)).toBe(true)
  })
})
