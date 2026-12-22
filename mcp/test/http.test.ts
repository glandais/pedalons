import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { Client as LegacyClient } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport as LegacyTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { loadServeConfig, normalizeApiUrl, type ServeConfig } from '../src/config.js'
import { TOOLS } from '../src/generated/tools.js'
import { createApp } from '../src/http/app.js'
import { challengeScopes, unauthorized } from '../src/http/challenge.js'
import { startServer } from '../src/http/serve.js'
import { TokenVerifier } from '../src/http/verifier.js'
import { createLogger, silentLogger } from '../src/log.js'
import type { ToolDefinition } from '../src/tools/types.js'
import { makeEnv } from './fake/helpers.js'
import { RESOURCE, makeKey, mint, type TestKey } from './fake/keys.js'

const PRM_URL = 'https://mcp.test.example/.well-known/oauth-protected-resource/mcp'

async function setup(options: { tools?: readonly ToolDefinition[]; maxBodyBytes?: number } = {}) {
  const env = await makeEnv()
  const key = await makeKey('k1')
  let keys = [key]
  env.fake.extraRoutes.set('GET /api/oauth/jwks', () =>
    Response.json({ keys: keys.map((k) => k.jwk) })
  )
  const config: ServeConfig = {
    ...env.config,
    resource: RESOURCE,
    port: 0,
    host: '127.0.0.1',
    corsOrigins: '*',
    maxBodyBytes: options.maxBodyBytes ?? 1_048_576,
    apiUrl: env.config.url,
    challengeScope: 'read' as const,
  }
  const lines: string[] = []
  const log = createLogger('info', (line) => lines.push(line))
  const verifier = new TokenVerifier({
    issuer: config.url,
    resource: RESOURCE,
    fetch: env.fake.fetch,
  })
  const app = createApp(config, log, verifier, options.tools)
  const token = async (scope = 'openid profile read', clientId = 'pedalons:mcp') => {
    const minted = await mint({
      key,
      issuer: env.fake.issuer,
      scope,
      claims: { client_id: clientId },
    })
    env.fake.trust(minted)
    return minted
  }
  const post = (body: unknown, bearer?: string, extra: Record<string, string> = {}) =>
    app.fetch(
      new Request(RESOURCE, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
          ...extra,
        },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    )
  return { env, key, app, config, lines, token, post, setKeys: (k: TestKey[]) => (keys = k) }
}

const LIST = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }

describe('protected resource metadata', () => {
  it('is served at both well-known URLs', async () => {
    const { app } = await setup()
    for (const path of ['oauth-protected-resource', 'oauth-protected-resource/mcp']) {
      const response = await app.fetch(new Request(`https://mcp.test.example/.well-known/${path}`))
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('public, max-age=3600')
      expect(response.headers.get('access-control-allow-origin')).toBe('*')
      expect(await response.json()).toMatchObject({
        resource: RESOURCE,
        authorization_servers: ['http://pedalons.test'],
        bearer_methods_supported: ['header'],
        scopes_supported: ['openid', 'profile', 'read', 'participate', 'content'],
      })
    }
  })

  it('does not serve the authorization server metadata', async () => {
    const { app } = await setup()
    const response = await app.fetch(
      new Request('https://mcp.test.example/.well-known/oauth-authorization-server')
    )
    expect(response.status).toBe(404)
  })
})

describe('401', () => {
  it('without a token, with the exact challenge', async () => {
    const { post } = await setup()
    const response = await post(LIST)
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toBe(
      `Bearer resource_metadata="${PRM_URL}", scope="openid profile read"`
    )
    expect(response.headers.get('access-control-expose-headers')).toBe('WWW-Authenticate')
  })

  it('for every kind of unacceptable token', async () => {
    const { post, env, key } = await setup()
    const other = await makeKey('k1')
    const issuer = env.fake.issuer
    const cases: Record<string, string> = {
      signature: await mint({ key: other, issuer }),
      issuer: await mint({ key, issuer: 'http://evil.test' }),
      typ: await mint({ key, issuer, typ: 'JWT' }),
      audience: await mint({ key, issuer, aud: `${issuer}/api` }),
      otherResource: await mint({
        key,
        issuer,
        aud: [`${issuer}/api`, 'https://mcp.test.example/x'],
      }),
      expired: await mint({ key, issuer, expiresIn: Math.floor(Date.now() / 1000) - 600 }),
      noClient: await mint({ key, issuer, omit: ['client_id'] }),
      garbage: 'not-a-jwt',
    }
    for (const [name, token] of Object.entries(cases)) {
      const response = await post(LIST, token)
      expect(response.status, name).toBe(401)
      const header = response.headers.get('www-authenticate')!
      expect(header, name).toMatch(
        new RegExp(
          `^Bearer error="invalid_token", error_description="[^"]+", resource_metadata="${PRM_URL}", scope="openid profile read"$`
        )
      )
    }
  })

  it('answers 503, not 401, when the signing keys cannot be read', async () => {
    const { post, token, env } = await setup()
    env.fake.extraRoutes.set('GET /api/oauth/jwks', () => new Response('boom', { status: 500 }))
    expect((await post(LIST, await token())).status).toBe(503)
  })

  it('answers 503 when the key set cannot be fetched or is not one', async () => {
    for (const jwks of [
      () => {
        throw new TypeError('fetch failed')
      },
      () => Response.json({ nope: true }),
    ]) {
      const { post, token, env } = await setup()
      env.fake.extraRoutes.set('GET /api/oauth/jwks', jwks)
      expect((await post(LIST, await token())).status).toBe(503)
    }
  })

  it('still answers 401 to a garbage token', async () => {
    const { post, token } = await setup()
    const [, payload, signature] = (await token()).split('.')
    const withHeader = (header: object) =>
      `${Buffer.from(JSON.stringify(header)).toString('base64url')}.${payload}.${signature}`
    const base = { alg: 'RS256', kid: 'k1', typ: 'at+jwt' }
    for (const bad of [
      'not-a-jwt',
      'a.b.c',
      '!!!.???.***',
      'a.b.c.d.e',
      withHeader({ ...base, alg: 'none' }),
      withHeader({ ...base, alg: 'XX999' }),
      withHeader({ ...base, crit: ['x'], x: 1 }),
      withHeader({ ...base, crit: 'x' }),
    ])
      expect((await post(LIST, bad)).status, bad).toBe(401)
  })

  it('reads the keys again for an unknown kid once the cooldown is over', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const { post, env, setKeys, key } = await setup()
      expect((await post(LIST, await mint({ key, issuer: env.fake.issuer }))).status).toBe(200)
      const rotated = await makeKey('k2')
      setKeys([key, rotated])
      const token = await mint({ key: rotated, issuer: env.fake.issuer })
      expect((await post(LIST, token)).status).toBe(401) // inside the 30 s cooldown
      vi.setSystemTime(Date.now() + 31_000)
      expect((await post(LIST, token)).status).toBe(200)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('403 insufficient_scope', () => {
  const participateTool: ToolDefinition = {
    ...TOOLS.find((t) => t.name === 'get_ride')!,
    name: 'join_test',
    scope: 'participate',
  }
  const call = (name: string) => ({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name, arguments: { teamSlug: 't', rideSlug: 'r' } },
  })

  it('names the whole ladder up to the tool, with the metadata URL', async () => {
    const { post, token } = await setup({ tools: [participateTool] })
    const response = await post(call('join_test'), await token())
    expect(response.status).toBe(403)
    expect(response.headers.get('www-authenticate')).toBe(
      `Bearer error="insufficient_scope", error_description="This tool needs the participate scope", scope="openid profile read participate", resource_metadata="${PRM_URL}"`
    )
  })

  it('answers ChatGPT by a tool result it can step up from, and never calls the API', async () => {
    const { post, token, env } = await setup({ tools: [participateTool] })
    const response = await post(
      call('join_test'),
      await token('openid profile read', 'https://chatgpt.com/oauth/client.json')
    )
    expect(response.status).toBe(200)
    const text = await response.text()
    const body = JSON.parse(/^data: (.*)$/m.exec(text)?.[1] ?? text)
    expect(body.result.isError).toBe(true)
    expect(body.result._meta['mcp/www_authenticate'][0]).toBe(
      `Bearer error="insufficient_scope", error_description="This tool needs the participate scope", resource_metadata="${PRM_URL}", scope="openid profile read participate"`
    )
    // The discovery and the keys are read to verify the token; nothing under a team is.
    expect(env.fake.calls.map((c) => c.path).sort()).toEqual([
      '/.well-known/oauth-authorization-server',
      '/api/oauth/jwks',
    ])
  })

  it('also challenges a read tool when the token has no read', async () => {
    const { post, token } = await setup()
    const response = await post(call('get_ride'), await token('openid profile'))
    expect(response.status).toBe(403)
    expect(response.headers.get('www-authenticate')).toContain('scope="openid profile read"')
  })

  it('lets a token that covers the tool through (the ladder is closed upwards)', async () => {
    const { post, token } = await setup({ tools: [participateTool] })
    const response = await post(
      call('join_test'),
      await token('openid profile read participate content')
    )
    expect(response.status).toBe(200)
  })

  it('lists every tool in HTTP, whatever the scope, so that a client can ask for more', async () => {
    const { post, token } = await setup({ tools: [participateTool, ...TOOLS] })
    const response = await post(LIST, await token())
    const text = await response.text()
    expect(text).toContain('join_test')
    expect(text).toContain('get_ride')
  })
})

describe('transport', () => {
  it('answers the preflight', async () => {
    const { app } = await setup()
    const response = await app.fetch(
      new Request(RESOURCE, { method: 'OPTIONS', headers: { Origin: 'https://x.test' } })
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-headers')).toContain('Mcp-Protocol-Version')
    expect(response.headers.get('access-control-allow-headers')).toContain('Mcp-Name')
    expect(response.headers.get('access-control-max-age')).toBe('600')
  })

  it('refuses a body over the limit with 413', async () => {
    const { post, token } = await setup({ maxBodyBytes: 200 })
    const response = await post({ ...LIST, pad: 'x'.repeat(500) }, await token())
    expect(response.status).toBe(413)
  })

  it('serves /healthz without calling the API, and 404/405 elsewhere', async () => {
    const { app, env } = await setup()
    const before = env.fake.calls.length
    const health = await app.fetch(new Request('https://mcp.test.example/healthz'))
    expect(await health.json()).toEqual({ status: 'ok' })
    expect(env.fake.calls.length).toBe(before)
    expect((await app.fetch(new Request('https://mcp.test.example/nope'))).status).toBe(404)
    expect((await app.fetch(new Request(RESOURCE))).status).toBe(405)
  })

  it('serves the site icon where clients look for it, without a token (MCP-11)', async () => {
    const { app } = await setup()
    for (const [path, type, file] of [
      ['/favicon.ico', 'image/x-icon', 'favicon.ico'],
      ['/favicon.png', 'image/png', 'pwa-192x192.png'],
    ]) {
      const response = await app.fetch(new Request(`https://mcp.test.example${path}`))
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe(type)
      const original = readFileSync(new URL(`../../frontend/public/${file}`, import.meta.url))
      expect(Buffer.from(await response.arrayBuffer()).equals(original)).toBe(true)
    }
  })

  it('logs one line per request, never a token, a subject or an argument', async () => {
    const { post, token, lines } = await setup()
    const bearer = await token()
    await post(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_ride', arguments: { teamSlug: 'secret-team', rideSlug: 'r' } },
      },
      bearer
    )
    const all = lines.join('\n')
    expect(all).not.toContain(bearer)
    expect(all).not.toContain('user-secret-id')
    expect(all).not.toContain('secret-team')
    const request = lines.map((l) => JSON.parse(l)).find((l) => l.event === 'request')
    expect(request).toMatchObject({
      method: 'POST',
      path: '/mcp',
      status: 200,
      mcpMethod: 'tools/call',
      tool: 'get_ride',
      client_id: 'pedalons:mcp',
    })
  })
})

describe('two protocol eras, over HTTP', () => {
  async function bearerFetch(app: { fetch: (r: Request) => Promise<Response> }) {
    return ((input: string | URL | Request, init?: RequestInit) =>
      app.fetch(new Request(input as string, init))) as typeof fetch
  }

  it('a 2026-07-28 client lists the tools and calls one', async () => {
    const { app, token } = await setup()
    const client = new Client({ name: 't', version: '1' }, { versionNegotiation: { mode: 'auto' } })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(RESOURCE), {
        fetch: await bearerFetch(app),
        requestInit: { headers: { Authorization: `Bearer ${await token()}` } },
      })
    )
    expect(client.getServerVersion()?.name).toBe('pedalons')
    const tools = await client.listTools()
    expect(tools.tools.length).toBe(TOOLS.length)
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'sunday' },
    })
    expect(result.isError).toBeFalsy()
    expect(JSON.stringify(result.content)).toContain('Sortie du dimanche')
    await client.close()
  })

  it('a 2025-11-25 client falls back to the stateless endpoint', async () => {
    const { app, token } = await setup()
    const client = new LegacyClient({ name: 't', version: '1' })
    await client.connect(
      new LegacyTransport(new URL(RESOURCE), {
        fetch: await bearerFetch(app),
        requestInit: { headers: { Authorization: `Bearer ${await token()}` } },
      })
    )
    const tools = await client.listTools()
    expect(tools.tools.length).toBe(TOOLS.length)
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'sunday' },
    })
    expect(JSON.stringify(result.content)).toContain('Sortie du dimanche')
    await client.close()
  })

  it('an API 401 becomes a tool error, not an exception', async () => {
    const { app, key, env } = await setup()
    const client = new Client({ name: 't', version: '1' }, { versionNegotiation: { mode: 'auto' } })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(RESOURCE), {
        fetch: await bearerFetch(app),
        requestInit: {
          headers: { Authorization: `Bearer ${await mint({ key, issuer: env.fake.issuer })}` },
        },
      })
    )
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'sunday' },
    })
    expect(result.isError).toBe(true)
    await client.close()
  })
})

describe('real socket', () => {
  const running: Array<() => Promise<void>> = []
  afterEach(async () => {
    for (const close of running.splice(0)) await close()
  })

  it('closes while a listen stream is open, without cutting a call under way', async () => {
    const { config, token, env } = await setup()
    let called!: () => void
    let release!: () => void
    const reached = new Promise<void>((resolve) => (called = resolve))
    const held = new Promise<void>((resolve) => (release = resolve))
    env.fake.extraRoutes.set('GET /api/teams/t/rides/r', async () => {
      called()
      await held
      return Response.json({ slug: 'r', name: 'slow ride' })
    })
    const serving = await startServer(config, silentLogger)
    const bearer = await token()
    const rpc = (method: string, params: Record<string, unknown>, name?: string) =>
      fetch(`http://127.0.0.1:${serving.port}${new URL(RESOURCE).pathname}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${bearer}`,
          'Mcp-Protocol-Version': '2026-07-28',
          'Mcp-Method': method,
          ...(name && { 'Mcp-Name': name }),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: method,
          method,
          params: {
            ...params,
            _meta: {
              'io.modelcontextprotocol/protocolVersion': '2026-07-28',
              'io.modelcontextprotocol/clientInfo': { name: 't', version: '1' },
              'io.modelcontextprotocol/clientCapabilities': {},
            },
          },
        }),
      })
    const stream = await rpc('subscriptions/listen', {
      notifications: { toolsListChanged: true },
    })
    expect(stream.headers.get('content-type')).toContain('text/event-stream')
    const drained = stream.text()
    const call = rpc(
      'tools/call',
      { name: 'get_ride', arguments: { teamSlug: 't', rideSlug: 'r' } },
      'get_ride'
    ).then((response) => response.text())
    await reached
    const closed = serving.close()
    expect(await drained).toContain('subscriptions/acknowledged')
    release()
    expect(await call).toContain('slow ride')
    await closed
  }, 15_000)

  it('serves through node:http and answers 401 then a tool call', async () => {
    const { config, token, env } = await setup()
    const serving = await startServer(config, silentLogger)
    running.push(serving.close)
    const base = `http://127.0.0.1:${serving.port}`
    expect((await fetch(`${base}/healthz`)).status).toBe(200)
    const url = new URL(RESOURCE)
    const target = `${base}${url.pathname}`
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    }
    expect((await fetch(target, { method: 'POST', headers, body })).status).toBe(401)
    const ok = await fetch(target, {
      method: 'POST',
      headers: { ...headers, Authorization: `Bearer ${await token()}` },
      body,
    })
    expect(ok.status).toBe(200)
    expect(await ok.text()).toContain('get_ride')
    expect(env.fake.calls.some((c) => c.path === '/api/oauth/jwks')).toBe(true)
  })
})

describe('configuration', () => {
  it('requires the issuer and the resource', () => {
    expect(() => loadServeConfig({})).toThrow(/PEDALONS_URL is required/)
    expect(() => loadServeConfig({ PEDALONS_URL: 'https://pedalons.fr' })).toThrow(
      /PEDALONS_MCP_RESOURCE is required/
    )
    expect(() =>
      loadServeConfig({
        PEDALONS_URL: 'https://pedalons.fr',
        PEDALONS_MCP_RESOURCE: 'http://mcp.pedalons.fr/mcp',
      })
    ).toThrow(/https/)
    const config = loadServeConfig({
      PEDALONS_URL: 'https://pedalons.fr/',
      PEDALONS_MCP_RESOURCE: 'https://mcp.pedalons.fr/mcp',
      MCP_CORS_ORIGINS: 'https://a.test, https://b.test',
    })
    expect(config).toMatchObject({
      url: 'https://pedalons.fr',
      port: 8080,
      host: '0.0.0.0',
      corsOrigins: ['https://a.test', 'https://b.test'],
      maxBodyBytes: 1_048_576,
      apiUrl: 'https://pedalons.fr',
      challengeScope: 'read' as const,
    })
  })

  it('asks for the whole ladder at once where MCP_CHALLENGE_SCOPE says so', () => {
    const base = {
      PEDALONS_URL: 'https://pedalons.fr',
      PEDALONS_MCP_RESOURCE: 'https://mcp.pedalons.fr/mcp',
    }
    expect(loadServeConfig({ ...base, MCP_CHALLENGE_SCOPE: 'content' }).challengeScope).toBe(
      'content'
    )
    expect(() => loadServeConfig({ ...base, MCP_CHALLENGE_SCOPE: 'team_admin' })).toThrow(
      /MCP_CHALLENGE_SCOPE/
    )
    expect(challengeScopes('read')).toEqual(['openid', 'profile', 'read'])
    expect(challengeScopes('content')).toEqual([
      'openid',
      'profile',
      'read',
      'participate',
      'content',
    ])
    const response = unauthorized('https://mcp.pedalons.fr/x', challengeScopes('content'))
    expect(response.headers.get('www-authenticate')).toBe(
      'Bearer resource_metadata="https://mcp.pedalons.fr/x", scope="openid profile read participate content"'
    )
  })
})

describe('PEDALONS_API_URL', () => {
  it('accepts the plain http address of a neighbour container, as a bare origin only', () => {
    expect(normalizeApiUrl('http://backend:8080')).toBe('http://backend:8080')
    expect(normalizeApiUrl('https://staging.pedalons.fr/')).toBe('https://staging.pedalons.fr')
    for (const bad of [
      'backend:8080',
      'ftp://backend',
      'http://u:p@backend:8080',
      'http://backend:8080/api',
      'http://backend:8080?x=1',
    ])
      expect(() => normalizeApiUrl(bad), bad).toThrow()
  })
})
