import { beforeEach, describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { TokenManager } from '../src/auth/tokens.js'
import {
  buildUrl,
  encodePathValue,
  invokeTool,
  InvalidArgument,
  type InvokeContext,
  writes,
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
      webUrl: 'http://pedalons.test/equipes/t/sorties/s',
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
    env.fake.nextApi = new Response(JSON.stringify({ code: 'GENERATOR_UNAVAILABLE' }), {
      status: 503,
    })
    const part = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(part.text).toBe(
      'Pedalons cannot do this right now: HTTP 503 GENERATOR_UNAVAILABLE. Retry later.'
    )
    env.fake.nextApi = new Response('', { status: 400 })
    const unread = await invokeTool(tool('get_ride'), { teamSlug: 't', rideSlug: 's' }, ctx)
    expect(unread.text).toContain('could not read the request')
  })

  it('refuses an instant where the API reads a wall time, before any call', async () => {
    const calls = env.fake.calls.length
    const media = { markdown: 'x', assets: { images: [], attachments: [] } }
    const post = { teamSlug: 't', name: 'n', media, status: 'DRAFT', visibility: 'TEAM' }
    for (const dateTime of ['2026-12-21T08:00:00Z', '2026-12-21T09:00:00+01:00']) {
      const result = await invokeTool(tool('create_post'), { ...post, dateTime }, ctx)
      expect(result.isError).toBe(true)
      expect(result.text).toContain('wall time')
    }
    expect(env.fake.calls.length).toBe(calls)
    const fine = await invokeTool(
      tool('create_post'),
      { ...post, dateTime: '2026-12-21T09:00:00' },
      ctx
    )
    expect(fine.text).not.toContain('wall time')
  })

  it('refuses a plain date where the API reads an instant, before any call', async () => {
    const calls = env.fake.calls.length
    const list = (from: string) => invokeTool(tool('list_publications'), { from }, ctx)
    for (const from of ['2026-12-27', '2026-12-27T00:00:00']) {
      const result = await list(from)
      expect(result.isError).toBe(true)
      expect(result.text).toContain('must be an instant')
    }
    expect(env.fake.calls.length).toBe(calls)
    expect((await list('2026-12-27T00:00:00Z')).text).not.toContain('must be an instant')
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

  it('tells to reconnect, not to run a command, for a missing scope over HTTP', async () => {
    env.fake.nextApi = new Response('{}', {
      status: 403,
      headers: { 'WWW-Authenticate': 'Bearer error="insufficient_scope", scope="participate"' },
    })
    const result = await invokeTool(
      tool('get_ride'),
      { teamSlug: 't', rideSlug: 's' },
      { ...ctx, mode: 'http' }
    )
    expect(result.text).toContain('Reconnect Pedalons')
    expect(result.text).toContain('participate')
    expect(result.text).not.toContain('npx')
  })

  it('answers an error, not a truncated JSON, over the size cap', async () => {
    env.fake.nextApi = null
    const big = { ...tool('get_ride'), path: '/api/big', pathParams: [] }
    const result = await invokeTool(big, {}, { ...ctx, maxResultChars: 1000 })
    expect(result.isError).toBe(true)
    expect(result.text).toContain('over the 1000 limit')
  })

  it('advises a smaller page only when the tool has a size, else says to open the website', async () => {
    const huge = { ...tool('get_ride'), path: '/api/big', pathParams: [] }
    const noSize = await invokeTool(huge, {}, { ...ctx, maxResultChars: 1000 })
    expect(noSize.text).toContain('too large to read here')
    expect(noSize.text).toContain('website')
    expect(noSize.text).not.toMatch(/smaller size|another page/)
    const list = { ...tool('list_publications'), path: '/api/big' }
    const sized = await invokeTool(list, {}, { ...ctx, maxResultChars: 1000 })
    expect(sized.text).toContain('a smaller size')
    expect(sized.text).not.toContain('website')
  })

  it('never reports a write that went through as an error when its answer is large', async () => {
    const huge = {
      rides: Array.from({ length: 30 }, (_, i) => ({
        slug: `r${i}`,
        team: { slug: 't' },
        pad: 'x'.repeat(100),
      })),
    }
    env.fake.extraRoutes.set('POST /api/teams/t/ride-templates/x/rides', () => Response.json(huge))
    const create = {
      ...tool('create_rides_from_template'),
      path: '/api/teams/t/ride-templates/x/rides',
    }
    const result = await invokeTool(create, { teamSlug: 't' }, { ...ctx, maxResultChars: 500 })
    expect(result.isError).toBe(false)
    const out = JSON.parse(result.text)
    expect(out.ok).toBe(true)
    expect(out.note).toMatch(/Do not repeat/)
    expect(out.webUrls).toHaveLength(30)
  })

  describe('a write that may have reached the API', () => {
    const media = { markdown: 'x' }
    const create = () => tool('create_post')
    const post = {
      teamSlug: 't',
      name: 'n',
      media,
      status: 'DRAFT',
      visibility: 'TEAM',
      dateTime: '2026-12-21T09:00:00',
    }
    const answering = (make: () => Response) =>
      env.fake.extraRoutes.set('POST /api/teams/t/posts', make)
    const throwing = (error: Error): InvokeContext => ({
      ...ctx,
      fetch: async () => {
        throw error
      },
    })
    const unknown = /result is unknown.*Do not repeat/s

    it('says the result is unknown after a timeout or a cut connection', async () => {
      for (const error of [
        new DOMException('timeout', 'TimeoutError'),
        new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } }),
      ]) {
        const result = await invokeTool(create(), post, throwing(error))
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(unknown)
        expect(result.text).not.toMatch(/retry later/i)
      }
    })

    it('counts every tool that is not a GET as a write, but the two that only propose', () => {
      expect(TOOLS.filter((t) => t.method !== 'GET' && !writes(t)).map((t) => t.name)).toEqual([
        'generate_routes',
        'retouch_route',
      ])
    })

    it('covers a write marked idempotent, switch_ride_group', async () => {
      const args = { teamSlug: 't', rideSlug: 'r', entitySlug: 'r', groupId: 'g' }
      const call = (make: () => Promise<Response>) =>
        invokeTool(tool('switch_ride_group'), args, { ...ctx, fetch: make })
      const cut = await call(async () => {
        throw new DOMException('timeout', 'TimeoutError')
      })
      expect(cut.text).toMatch(unknown)
      expect((await call(async () => new Response('', { status: 504 }))).text).toMatch(unknown)
      const unreadable = await call(async () => new Response('{"id":'))
      expect(unreadable.isError).toBe(false)
      expect(unreadable.text).toMatch(/Do not repeat/)
    })

    it('says to retry when the connection was never opened', async () => {
      for (const code of ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN']) {
        const error = new TypeError('fetch failed', { cause: { code } })
        const result = await invokeTool(create(), post, throwing(error))
        expect(result.text).toBe('Pedalons is unreachable, retry later.')
      }
    })

    it('says the result is unknown on a 500, 502 or 504 without a code', async () => {
      for (const status of [500, 502, 504]) {
        answering(() => new Response('boom', { status }))
        const result = await invokeTool(create(), post, ctx)
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(unknown)
      }
      answering(() => new Response('boom', { status: 503 }))
      expect((await invokeTool(create(), post, ctx)).text).toBe(
        'Pedalons is unreachable, retry later.'
      )
      answering(() => Response.json({ code: 'INTERNAL' }, { status: 500 }))
      expect((await invokeTool(create(), post, ctx)).text).toContain('HTTP 500 INTERNAL')
    })

    it('does not report as an error a 2xx whose body cannot be read', async () => {
      answering(() => new Response('<html>', { status: 201 }))
      const result = await invokeTool(create(), post, ctx)
      expect(result.isError).toBe(false)
      expect(JSON.parse(result.text)).toMatchObject({ ok: true })
      expect(result.text).toMatch(/Do not repeat/)
    })

    it('keeps the retry advice for a proposal tool, which writes nothing', async () => {
      for (const name of ['generate_routes', 'retouch_route']) {
        const args = { teamSlug: 't', routeSlug: 'r', distanceKm: 50 }
        const result = await invokeTool(
          tool(name),
          args,
          throwing(new DOMException('timeout', 'TimeoutError'))
        )
        expect(result.text).toBe('Pedalons is unreachable, retry later.')
      }
    })
  })

  it('refuses a group time with Z or an offset', async () => {
    const calls = env.fake.calls.length
    for (const time of ['09:00:00Z', '09:00:00+01:00']) {
      const result = await invokeTool(
        tool('create_ride'),
        { teamSlug: 't', groups: [{ name: 'A', time }] },
        ctx
      )
      expect(result.isError).toBe(true)
      expect(result.text).toContain('time must be a wall time')
      expect(result.text).toContain('(09:00:00)')
    }
    expect(env.fake.calls.length).toBe(calls)
  })

  describe('a write that reads first', () => {
    const update = tool('update_ride')
    const args = {
      teamSlug: 't',
      rideSlug: 's',
      name: 'Dimanche',
      dateTime: '2026-12-27T09:00:00',
      status: 'DRAFT',
      visibility: 'TEAM',
      media: { markdown: 'x' },
      groups: [],
    }
    const puts: string[] = []
    const routes = (readStatus = 200) => {
      puts.length = 0
      env.fake.extraRoutes.set('GET /api/teams/t/rides/s', () =>
        readStatus === 200
          ? Response.json({ version: 9, timezone: 'Europe/Paris', startPlace: { id: 'p1' } })
          : Response.json({ code: 'NOT_FOUND' }, { status: readStatus })
      )
      env.fake.extraRoutes.set('PUT /api/teams/t/rides/s', async (_url, req) => {
        puts.push(await req.text())
        return Response.json({ slug: 's', version: 10, team: { slug: 't' } })
      })
    }

    it('renews a 401 of the read like the one of the write, then writes with the new token', async () => {
      routes()
      env.fake.expireAccessTokens()
      const result = await invokeTool(update, args, ctx)
      expect(result.isError).toBe(false)
      expect(JSON.parse(puts[0]!)).toMatchObject({ startPlaceId: 'p1', expectedVersion: 9 })
      const auth = env.fake.calls
        .filter((c) => c.path === '/api/teams/t/rides/s')
        .map((c) => c.auth)
      expect(new Set(auth.slice(-2)).size).toBe(1)
    })

    it('stops on a read that fails, without asking anything of the write', async () => {
      routes(404)
      const result = await invokeTool(update, args, ctx)
      expect(result.isError).toBe(true)
      expect(result.text).toContain('NOT_FOUND')
      expect(puts).toHaveLength(0)
      expect(env.fake.calls.some((c) => c.method === 'PUT')).toBe(false)
    })

    it('stops on a read that times out or cannot connect', async () => {
      routes()
      const result = await invokeTool(update, args, {
        ...ctx,
        fetch: async (input, init) => {
          if (init?.method === 'GET') throw new DOMException('timeout', 'TimeoutError')
          return env.fake.fetch(input, init)
        },
      })
      expect(result).toEqual({ isError: true, text: 'Pedalons is unreachable, retry later.' })
      expect(puts).toHaveLength(0)
    })

    it('refuses a bad argument before asking for a token or reading anything', async () => {
      routes()
      let asked = 0
      const counting = {
        ...ctx,
        tokens: {
          getAccessToken: async () => (asked++, 'x'),
          refreshAfterUnauthorized: async () => null,
        },
      }
      const before = env.fake.calls.length
      const bad = await invokeTool(update, { ...args, publishAt: '2026-12-20T08:00:00Z' }, counting)
      const dots = await invokeTool(update, { ...args, rideSlug: '..' }, counting)
      expect(bad.isError && dots.isError).toBe(true)
      expect(bad.text).toContain('wall time')
      expect(asked).toBe(0)
      expect(env.fake.calls.length).toBe(before)
    })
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
