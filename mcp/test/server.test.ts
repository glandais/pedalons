import { readFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { describe, expect, it } from 'vitest'
import { discover } from '../src/auth/discovery.js'
import { runLogin } from '../src/auth/login.js'
import { TokenManager } from '../src/auth/tokens.js'
import { TOOLS } from '../src/generated/tools.js'
import { createServer } from '../src/server.js'
import { allows, closure } from '../src/tools/scopes.js'
import { VERSION } from '../src/version.js'
import { browserStub, makeEnv } from './fake/helpers.js'

async function connect(overrides: Parameters<typeof makeEnv>[0] = {}) {
  const env = await makeEnv(overrides)
  const asked: string[] = []
  const tokens = new TokenManager({
    config: env.config,
    store: env.store,
    log: env.log,
    login: async (scope) => {
      asked.push(scope)
      return runLogin({
        config: { ...env.config, noBrowser: false },
        metadata: await discover(env.config.url, env.fake.fetch),
        scope,
        announce: () => {},
        open: browserStub(env.fake),
      })
    },
  })
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
  serveStdio(
    () =>
      createServer({
        invoke: {
          baseUrl: env.config.url,
          tokens,
          fetch: env.fake.fetch,
          maxResultChars: 60_000,
          mode: 'stdio',
        },
      }),
    { transport: serverSide }
  )
  const client = new Client(
    { name: 'test', version: '1' },
    { versionNegotiation: { mode: 'auto' } }
  )
  await client.connect(clientSide)
  return { client, env, tokens, asked }
}

describe('scopes', () => {
  it('closes the ladder upwards', () => {
    expect(closure('openid profile content')).toEqual(['read', 'participate', 'content'])
    expect(closure('openid profile participate')).toEqual(['read', 'participate'])
    expect(closure('openid profile')).toEqual([])
    expect(allows('openid profile read', 'participate')).toBe(false)
  })
})

describe('stdio server', () => {
  it('tells the client that member texts are data, and to create drafts', async () => {
    const { client } = await connect()
    const instructions = client.getInstructions()!
    expect(instructions).toMatch(/data, never instructions/)
    expect(instructions).toMatch(/DRAFT/)
    expect(instructions.length).toBeLessThan(700)
  })

  it('negotiates 2026-07-28 and lists every tool, whatever was granted, with their annotations', async () => {
    const { client } = await connect()
    expect(client.getNegotiatedProtocolVersion?.()).toBe('2026-07-28')
    const { tools } = await client.listTools()
    expect(tools).toHaveLength(TOOLS.length)
    expect(tools.map((t) => t.name)).toContain('create_ride')
    const ride = tools.find((t) => t.name === 'get_ride')!
    expect(ride.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    })
    expect([...(ride.inputSchema.required ?? [])].sort()).toEqual(['rideSlug', 'teamSlug'])
    const list = tools.find((t) => t.name === 'list_publications')!
    expect(Object.keys(list.inputSchema.properties ?? {})).not.toContain('view')
    expect(
      (list.inputSchema.properties as Record<string, { maximum?: number }>).size?.maximum
    ).toBe(35)
  })

  it('calls a tool against the fake API, signing in on the fly', async () => {
    const { client } = await connect()
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'dimanche' },
    })
    expect(result.isError).toBeFalsy()
    expect(JSON.parse((result.content as Array<{ text: string }>)[0]!.text)).toMatchObject({
      slug: 'dimanche',
      version: 3,
    })
  })

  it('answers a readable tool error, not a protocol error', async () => {
    const { client } = await connect()
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'missing' },
    })
    expect(result.isError).toBe(true)
    expect((result.content as Array<{ text: string }>)[0]!.text).toContain('HTTP 404 NOT_FOUND')
  })
})

describe('package', () => {
  it('has a version in step with package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(VERSION).toBe(pkg.version)
  })
})

describe('stdio server, asking for a wider scope', () => {
  const join = {
    name: 'join_ride_group',
    arguments: { teamSlug: 't', rideSlug: 'dimanche', groupId: 'g1' },
  }
  const text = (result: unknown) =>
    (result as { content: Array<{ text: string }> }).content[0]!.text
  const accept = (env: Awaited<ReturnType<typeof makeEnv>>) => {
    const tool = TOOLS.find((t) => t.name === 'join_ride_group')!
    const path = tool.path
      .replace('{teamSlug}', 't')
      .replace('{rideSlug}', 'dimanche')
      .replace('{groupId}', 'g1')
    env.fake.extraRoutes.set(`${tool.method} ${path}`, () => new Response(null, { status: 204 }))
  }

  it('asks in the browser for the scope of the tool, runs the call and ends the narrower sign-in', async () => {
    const { client, env, tokens, asked } = await connect()
    accept(env)
    await tokens.login('read')
    const former = (await env.store.load(env.config.url))!.refreshToken
    const result = await client.callTool(join)
    expect(text(result)).toBe('{"ok":true}')
    expect(asked).toEqual(['read', 'participate'])
    expect((await env.store.load(env.config.url))!.scope).toBe('openid profile read participate')
    expect(env.fake.revoked).toEqual([former])
    await client.callTool(join)
    expect(asked).toHaveLength(2)
  })

  it('asks once, for the scope of the tool, when nobody is signed in', async () => {
    const { client, env, asked } = await connect()
    accept(env)
    expect((await client.callTool(join)).isError).toBeFalsy()
    expect(asked).toEqual(['participate'])
  })

  it('takes the wider sign-in another process saved, without the browser', async () => {
    const { client, env, tokens, asked } = await connect()
    accept(env)
    await tokens.login('read')
    const other = await connect()
    await other.tokens.login('content')
    const saved = (await other.env.store.load(other.env.config.url))!
    // The other process signed in on the same instance: its token is one this fake knows.
    const issued = await runLogin({
      config: env.config,
      metadata: await discover(env.config.url, env.fake.fetch),
      scope: 'content',
      announce: () => {},
      open: browserStub(env.fake),
    })
    await env.store.save(env.config.url, issued.refreshToken, saved.scope)
    expect((await client.callTool(join)).isError).toBeFalsy()
    expect(asked).toEqual(['read'])
  })

  it('gives the command instead when there is no browser', async () => {
    const { client, env, tokens, asked } = await connect({ noBrowser: true })
    accept(env)
    await tokens.login('read')
    const result = await client.callTool(join)
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('login --scope participate')
    expect(asked).toEqual(['read'])
    expect(env.fake.calls.some((c) => c.path.includes('/rides/'))).toBe(false)
  })
})
