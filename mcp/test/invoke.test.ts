import { beforeEach, describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { TokenManager } from '../src/auth/tokens.js'
import {
  buildUrl,
  encodePathValue,
  invokeTool,
  InvalidArgument,
  type InvokeContext,
} from '../src/tools/invoke.js'
import { browserStub, makeEnv } from './fake/helpers.js'
import { runLogin } from '../src/auth/login.js'
import { discover } from '../src/auth/discovery.js'

const tool = (name: string) => TOOLS.find((t) => t.name === name)!

describe('buildUrl', () => {
  it('encodes path values, repeats arrays, adds fixed values and skips undefined', () => {
    const url = buildUrl(
      tool('list_publications'),
      { size: 10, search: 'a b&c', status: undefined, page: 2 },
      'https://pedalons.fr'
    )
    expect(url.pathname).toBe('/api/publications')
    expect(url.searchParams.get('search')).toBe('a b&c')
    expect(url.searchParams.get('view')).toBe('COMPACT')
    expect(url.searchParams.has('status')).toBe(false)
    const ride = buildUrl(
      tool('get_ride'),
      { teamSlug: 'a/b', rideSlug: 'x y?' },
      'https://pedalons.fr'
    )
    expect(ride.pathname).toBe('/api/teams/a%2Fb/rides/x%20y%3F')
    expect(ride.search).toBe('')
  })

  it('refuses empty, dot and dot-dot path values', () => {
    for (const bad of ['', '.', '..'])
      expect(() => encodePathValue('teamSlug', bad)).toThrow(InvalidArgument)
    expect(() => encodePathValue('teamSlug', { a: 1 })).toThrow(InvalidArgument)
  })

  it('keeps the fixed values over what the model sends', () => {
    const url = buildUrl(
      tool('search_routes'),
      { view: 'FULL', excludeDeleted: false },
      'https://pedalons.fr'
    )
    expect(url.searchParams.get('view')).toBe('COMPACT')
    expect(url.searchParams.get('excludeDeleted')).toBe('true')
  })
})

describe('invokeTool', () => {
  let ctx: InvokeContext
  let env: Awaited<ReturnType<typeof makeEnv>>

  beforeEach(async () => {
    env = await makeEnv()
    const tokens = new TokenManager({
      config: env.config,
      store: env.store,
      log: env.log,
      login: async (scope) =>
        runLogin({
          config: env.config,
          metadata: await discover(env.config.url, env.fake.fetch),
          scope,
          announce: () => {},
          open: browserStub(env.fake),
        }),
    })
    await tokens.login('read')
    ctx = { baseUrl: env.config.url, tokens, fetch: env.fake.fetch, maxResultChars: 60_000 }
  })

  it('calls the API with the bearer token, prunes the answer and keeps a null leader', async () => {
    const result = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(result.isError).toBe(false)
    const json = JSON.parse(result.text)
    expect(json).toEqual({
      id: 'r1',
      slug: 's',
      name: 'Sortie du dimanche',
      version: 3,
      groups: [{ id: 'g1', leader: null, routeSlug: 'boucle' }],
    })
    const call = env.fake.calls.at(-1)!
    expect(call.auth).toMatch(/^Bearer at-/)
  })

  it('refuses ".." before any request', async () => {
    const before = env.fake.calls.length
    const result = await invokeTool(tool('get_ride'), { teamSlug: '..', rideSlug: 's' }, ctx)
    expect(result.isError).toBe(true)
    expect(env.fake.calls.length).toBe(before)
  })

  it('renews once on a 401 and replays', async () => {
    env.fake.expireAccessTokens()
    const result = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(result.isError).toBe(false)
  })

  it('translates API errors without echoing arguments', async () => {
    const result = await invokeTool(
      tool('get_ride'),
      { teamSlug: 'secret-team', rideSlug: 'missing' },
      ctx
    )
    expect(result).toMatchObject({ isError: true })
    expect(result.text).toContain('HTTP 404 NOT_FOUND')
    expect(result.text).not.toContain('secret-team')
    expect(result.text).not.toMatch(/at-/)
  })

  it('translates a 429 with Retry-After and a 5xx', async () => {
    env.fake.nextApi = new Response(JSON.stringify({ code: 'RIDE_RATE_LIMITED' }), {
      status: 429,
      headers: { 'Retry-After': '12' },
    })
    const limited = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(limited.text).toContain('Retry after 12 seconds')
    env.fake.nextApi = new Response('boom', { status: 502 })
    const down = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(down.text).toBe('Pedalons is unreachable, retry later.')
  })

  it('names the scope of a 403 insufficient_scope', async () => {
    env.fake.nextApi = new Response('{}', {
      status: 403,
      headers: {
        'WWW-Authenticate':
          'Bearer error="insufficient_scope", scope="openid profile read participate"',
      },
    })
    const result = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(result.text).toContain('login --scope participate')
  })

  it('answers an error, not a truncated JSON, over the size cap', async () => {
    env.fake.nextApi = null
    const big = { ...tool('get_ride'), path: '/api/big', pathParams: [] }
    const result = await invokeTool(big, {}, { ...ctx, maxResultChars: 1000 })
    expect(result.isError).toBe(true)
    expect(result.text).toContain('over the 1000 limit')
  })

  it('answers {"ok":true} on a 204', async () => {
    env.fake.nextApi = new Response(null, { status: 204 })
    const result = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(result).toEqual({ isError: false, text: '{"ok":true}' })
  })

  it('never follows a redirect with the token', async () => {
    env.fake.nextApi = new Response(null, {
      status: 302,
      headers: { Location: 'https://evil.example/' },
    })
    // The fake fetch is a function, so redirect:"error" is checked on what the invoker asks for.
    let seen: RequestInit | undefined
    const result = await invokeTool(
      tool('get_ride'),
      { teamSlug: 't', rideSlug: 's' },
      {
        ...ctx,
        fetch: async (input, init) => {
          seen = init
          return env.fake.fetch(input, init)
        },
      }
    )
    expect(seen?.redirect).toBe('error')
    expect(result.isError).toBe(true)
  })
})
