import { readFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { describe, expect, it } from 'vitest'
import { discover } from '../src/auth/discovery.js'
import { runLogin } from '../src/auth/login.js'
import { TokenManager } from '../src/auth/tokens.js'
import { TOOLS } from '../src/generated/tools.js'
import { createServer, toolsFor } from '../src/server.js'
import { allows, closure } from '../src/tools/scopes.js'
import type { ToolDefinition } from '../src/tools/types.js'
import { VERSION } from '../src/version.js'
import { browserStub, makeEnv } from './fake/helpers.js'

async function connect(grantedScope: string, tools?: readonly ToolDefinition[]) {
  const env = await makeEnv()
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
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
  serveStdio(
    () =>
      createServer({
        grantedScope,
        tools,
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
  return { client, env }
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
  it('negotiates 2026-07-28 and lists the read tools with their annotations', async () => {
    const { client } = await connect('openid profile read')
    expect(client.getNegotiatedProtocolVersion?.()).toBe('2026-07-28')
    const { tools } = await client.listTools()
    expect(tools).toHaveLength(18)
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
    ).toBe(50)
  })

  it('does not list a tool the granted scope does not cover', async () => {
    const write = { ...TOOLS[0]!, name: 'join_something', scope: 'participate' as const }
    expect(toolsFor('openid profile read', [...TOOLS, write])).toHaveLength(18)
    const { client } = await connect('openid profile participate', [...TOOLS, write])
    expect((await client.listTools()).tools.map((t) => t.name)).toContain('join_something')
  })

  it('calls a tool against the fake API, signing in on the fly', async () => {
    const { client } = await connect('openid profile read')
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
    const { client } = await connect('openid profile read')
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

describe('stdio server, scope changing while it runs', () => {
  it('lists the tools a sign-in accepted later covers, and tells the client', async () => {
    const env = await makeEnv()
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
    const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
    serveStdio(
      () =>
        createServer({
          grantedScope: 'openid profile read',
          onScopeChange: (listener) => tokens.onScopeChange(listener),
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
    let notified = 0
    const client = new Client(
      { name: 'test', version: '1' },
      {
        versionNegotiation: { mode: 'auto' },
        listChanged: { tools: { debounceMs: 0, onChanged: () => void notified++ } },
      }
    )
    await client.connect(clientSide)
    const names = async () => (await client.listTools()).tools.map((t) => t.name)
    expect(await names()).not.toContain('join_ride_group')
    await tokens.login('participate')
    await new Promise((r) => setTimeout(r, 20))
    expect(await names()).toContain('join_ride_group')
    expect(await names()).not.toContain('create_ride')
    expect(notified).toBeGreaterThan(0)
  })
})
