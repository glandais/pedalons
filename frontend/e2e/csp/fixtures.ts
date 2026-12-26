import { expect, test as base, type Page } from '@playwright/test'
import { solidPng } from '../support/ads'
import { API, SITE } from './ports'

/**
 * The CSP check's page: every violation is recorded, whatever the site's code does with the error, and
 * a test fails on the first one. There is no list of exceptions, and there must not be: this browser
 * has no extension, so a violation is always the site's (docs/LEDGER_*.md SEC-40).
 */
export interface Violation {
  directive: string
  blocked: string
  /** Where the script that caused it is, chunk name and position. */
  source: string
  page: string
}

export interface CspWatch {
  /** Read by the check after each test; only the witness test empties it. */
  violations: Violation[]
  /** Everything the page asked of a host other than the site's, answered by {@link externalHost}. */
  external: string[]
}

const PNG = solidPng(256, 256, [128, 0, 0]) // As Terrarium elevation: sea level.

/** A vector style with what makes MapLibre fetch from each of its hosts: tiles, glyphs, sprites. */
function vectorStyle(host: string, sprite: unknown) {
  return {
    version: 8,
    glyphs: `${host}/glyphs/{fontstack}/{range}.pbf`,
    sprite,
    sources: {
      base: { type: 'vector', tiles: [`${host}/tiles/{z}/{x}/{y}`], maxzoom: 14 },
      label: {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: MAP_AT } },
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#f0f0f0' } },
      { id: 'land', type: 'fill', source: 'base', 'source-layer': 'land' },
      {
        id: 'label',
        type: 'symbol',
        source: 'label',
        layout: { 'text-field': 'Ici', 'text-font': ['noto_sans_regular'] },
      },
    ],
  }
}

/** Where the map test opens, `[lon, lat]`: the styles' label is there, so its glyphs are fetched. */
export const MAP_AT: [number, number] = [5.7, 45.2]

/**
 * The answer of an external host, or undefined for one nothing is expected from. The browser checks
 * the policy before Playwright sees a request: a host it refuses never gets here, it is a violation.
 */
function externalHost(url: URL): { json: unknown } | { contentType: string; body: Buffer } | null {
  const png = { contentType: 'image/png', body: PNG }
  const empty = { contentType: 'application/x-protobuf', body: Buffer.alloc(0) }
  const sprite = url.pathname.endsWith('.png') ? png : { json: {} }
  switch (url.host) {
    case 'cdn.jsdelivr.net':
      // As cycling-style publishes it: a base sprite on the tile host, its own on GitHub Pages.
      return {
        json: vectorStyle('https://tiles.versatiles.org', [
          { id: 'default', url: 'https://tiles.versatiles.org/sprites/base' },
          { id: 'cyclo', url: 'https://glandais.github.io/cycling-style/sprites/cyclo' },
        ]),
      }
    case 'glandais.github.io':
      return sprite
    case 'tiles.versatiles.org':
      return url.pathname.startsWith('/sprites/') ? sprite : empty
    case 'data.geopf.fr':
      if (url.pathname.endsWith('/standard.json'))
        return { json: vectorStyle('https://data.geopf.fr', 'https://data.geopf.fr/sprites/ign') }
      return url.pathname.startsWith('/sprites/') ? sprite : empty
    case 'server.arcgisonline.com':
    case 'tile.openstreetmap.org':
      return png
    case 'tiles.mapterhorn.com':
      return url.pathname === '/tilejson.json'
        ? {
            json: {
              tilejson: '3.0.0',
              tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 12,
            },
          }
        : png
    case 'api-eu.stadiamaps.com':
      return { json: { type: 'FeatureCollection', features: [PLACE] } }
  }
  return null
}

/** The one place the search finds. */
export const PLACE = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: MAP_AT },
  properties: {
    gid: 'csp:1',
    layer: 'locality',
    name: 'Grenoble',
    formatted_address_line: 'Grenoble, France',
    coarse_location: 'Isère, France',
    precision: 'centroid',
    confidence: 1,
  },
}

export const test = base.extend<{ csp: CspWatch }>({
  csp: [
    async ({ context, page, request }, use) => {
      const violations: Violation[] = []
      const external: string[] = []
      const unexpected: string[] = []
      const pageErrors: string[] = []

      // The DOM event, not the console: Chromium logs nothing for an `eval` the code catches, which
      // is what Zod's probe did in production on 7 December 2026.
      await context.exposeFunction('__cspViolation', (violation: Violation) => {
        violations.push(violation)
      })
      await context.addInitScript(() => {
        window.addEventListener(
          'securitypolicyviolation',
          (event) => {
            const report = (window as unknown as { __cspViolation: (v: Violation) => void })
              .__cspViolation
            report({
              directive: event.effectiveDirective,
              blocked: event.blockedURI,
              source: `${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`,
              page: location.pathname,
            })
          },
          true
        )
      })
      page.on('pageerror', (error) => pageErrors.push(error.message))

      await context.route(
        (url) => url.origin !== SITE && url.protocol.startsWith('http'),
        async (route) => {
          const url = new URL(route.request().url())
          const answer = externalHost(url)
          external.push(url.href)
          if (!answer) {
            unexpected.push(url.href)
            return route.abort()
          }
          await route.fulfill({ ...answer, headers: { 'Access-Control-Allow-Origin': '*' } })
        }
      )

      await request.post(`${API}/_fake/reset`)
      await use({ violations, external })

      // A round trip to the page, so that a violation reported just before the end is in.
      await page.evaluate(() => undefined)
      const unknown = (await (await request.get(`${API}/_fake/unknown`)).json()) as string[]
      expect.soft(violations, 'CSP violations').toEqual([])
      expect.soft(pageErrors, 'uncaught JavaScript errors').toEqual([])
      expect.soft(unknown, 'API calls e2e/csp/fake-api.ts does not know').toEqual([])
      expect.soft(unexpected, 'requests to hosts e2e/csp/fixtures.ts does not know').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/**
 * Opens a page and checks that its document really carries the enforced policy: `server.js` falls back
 * to reporting by itself when it has read no config, and a check of that page would prove nothing.
 */
export async function openEnforced(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.status(), `status of ${path}`).toBe(200)
  const headers = response!.headers()
  const policy = headers['content-security-policy'] ?? ''
  expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+'(;|$)/)
  expect(policy).not.toContain("'unsafe-eval'")
  expect(headers['content-security-policy-report-only']).toBeUndefined()
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true')
}
