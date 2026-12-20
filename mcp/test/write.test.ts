import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { createApp } from '../src/http/app.js'
import { TokenVerifier } from '../src/http/verifier.js'
import { createLogger } from '../src/log.js'
import { toolsFor } from '../src/server.js'
import { makeEnv } from './fake/helpers.js'
import { RESOURCE, makeKey, mint } from './fake/keys.js'

const WRITES = TOOLS.filter((t) => t.scope !== 'read')
const tool = (name: string) => TOOLS.find((t) => t.name === name)!

async function setup() {
  const env = await makeEnv()
  const key = await makeKey('k1')
  env.fake.extraRoutes.set('GET /api/oauth/jwks', () => Response.json({ keys: [key.jwk] }))
  const bodies: Array<{ method: string; path: string; body: unknown }> = []
  const record = (answer: (body: any) => Response) => async (url: URL, req: Request) => {
    const text = await req.text()
    const body = text ? JSON.parse(text) : undefined
    bodies.push({ method: req.method, path: url.pathname, body })
    return answer(body)
  }
  const config = {
    ...env.config,
    resource: RESOURCE,
    port: 0,
    host: '127.0.0.1',
    corsOrigins: '*' as const,
    maxBodyBytes: 1_048_576,
    apiUrl: env.config.url,
    challengeScope: 'read' as const,
  }
  const verifier = new TokenVerifier({
    issuer: config.url,
    resource: RESOURCE,
    fetch: env.fake.fetch,
  })
  const app = createApp(
    config,
    createLogger('error', () => {}),
    verifier
  )
  const connect = async (scope: string) => {
    const token = await mint({ key, issuer: env.fake.issuer, scope })
    env.fake.trust(token)
    const client = new Client({ name: 't', version: '1' }, { versionNegotiation: { mode: 'auto' } })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(RESOURCE), {
        fetch: ((input: string | URL | Request, init?: RequestInit) =>
          app.fetch(new Request(input as string, init))) as typeof fetch,
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      })
    )
    return client
  }
  const post = async (body: unknown, scope: string) => {
    const token = await mint({ key, issuer: env.fake.issuer, scope })
    env.fake.trust(token)
    return app.fetch(
      new Request(RESOURCE, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      })
    )
  }
  return { env, bodies, record, connect, post }
}

const text = (r: unknown) => (r as { content: Array<{ text: string }> }).content[0]!.text

describe('the write tools', () => {
  it('has 23 write tools, none of them delegating more than content', () => {
    expect(WRITES.filter((t) => t.scope === 'participate')).toHaveLength(8)
    expect(WRITES.filter((t) => t.scope === 'content')).toHaveLength(15)
    expect(WRITES.some((t) => t.method === ('DELETE' as string))).toBe(false)
  })

  it('declares its annotations: only the tools that replace something are destructive', () => {
    const destructive = WRITES.filter((t) => t.annotations.destructiveHint).map((t) => t.name)
    expect(destructive.sort()).toEqual([
      'set_ride_status',
      'update_post',
      'update_ride',
      'update_trip',
    ])
    for (const t of WRITES.filter((t) => t.method !== 'GET')) {
      expect(t.annotations.readOnlyHint).toBe(false)
      expect(t.annotations.openWorldHint).toBe(false)
    }
    expect(tool('update_ride').annotations.idempotentHint).toBe(true)
    expect(tool('create_ride').annotations.idempotentHint).toBe(false)
    expect(tool('join_ride_group').annotations.idempotentHint).toBe(false)
    expect(tool('leave_ride_group').annotations.idempotentHint).toBe(false)
    expect(tool('generate_routes').annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    })
  })

  it('flattens the body into the input, next to the path parameters', () => {
    const create = tool('create_ride')
    expect(create.pathParams).toEqual(['teamSlug'])
    expect(create.bodyParams).toContain('groups')
    expect(Object.keys(create.inputSchema.shape)).toEqual(
      expect.arrayContaining(['teamSlug', 'name', 'media', 'groups', 'expectedVersion'])
    )
    expect(Object.keys(tool('update_ride').inputSchema.shape)).toEqual(
      expect.arrayContaining(['teamSlug', 'rideSlug', 'expectedVersion'])
    )
  })

  it('is hidden on stdio unless the granted scope covers it', () => {
    const names = (scope: string) => toolsFor(scope, TOOLS).map((t) => t.name)
    expect(names('openid profile read')).not.toContain('join_ride_group')
    expect(names('openid profile participate')).toContain('join_ride_group')
    expect(names('openid profile participate')).not.toContain('create_ride')
    expect(names('openid profile content')).toContain('create_ride')
    expect(names('openid profile content')).toHaveLength(TOOLS.length)
  })

  it('sends the flattened body of update_ride and relays a version conflict as a hint', async () => {
    const { env, bodies, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'PUT /api/teams/t/rides/dimanche',
      record((body) =>
        body.expectedVersion === 3
          ? Response.json({ slug: 'dimanche', version: 4 })
          : Response.json({ code: 'RIDE_VERSION_CONFLICT' }, { status: 409 })
      )
    )
    const client = await connect('openid profile read participate content')
    const args = {
      teamSlug: 't',
      rideSlug: 'dimanche',
      name: 'Dimanche',
      media: { markdown: 'x', assets: { images: [], attachments: [] } },
      dateTime: '2026-12-27T09:00:00',
      status: 'DRAFT',
      visibility: 'TEAM',
      groups: [{ name: 'A', time: '09:00:00' }],
    }
    const stale = await client.callTool({
      name: 'update_ride',
      arguments: { ...args, expectedVersion: 2 },
    })
    expect(stale.isError).toBe(true)
    expect(text(stale)).toContain('RIDE_VERSION_CONFLICT')
    expect(text(stale)).toContain('expectedVersion')
    const ok = await client.callTool({
      name: 'update_ride',
      arguments: { ...args, expectedVersion: 3 },
    })
    expect(ok.isError).toBeFalsy()
    expect(JSON.parse(text(ok))).toMatchObject({ version: 4 })
    // The path parameters stay out of the body.
    expect(bodies[1]!.body).toMatchObject({ name: 'Dimanche', expectedVersion: 3 })
    expect(bodies[1]!.body).not.toHaveProperty('teamSlug')
    expect(bodies[1]!.body).not.toHaveProperty('rideSlug')
    await client.close()
  })

  it.each([
    ['ride', 'rides', 'rideSlug'],
    ['trip', 'trips', 'tripSlug'],
    ['post', 'posts', 'postSlug'],
  ])(
    'read then update of a %s sends back the assets read (never erases the logo and images)',
    async (kind, segment, slugParam) => {
      const { env, bodies, record, connect } = await setup()
      const assets = {
        logo: { id: 'a0', fileName: 'logo.png', contentType: 'image/png', url: 'u0' },
        images: [{ id: 'a1', fileName: 'i.jpg', contentType: 'image/jpeg', url: 'u1' }],
        attachments: [{ id: 'a2', fileName: 'f.pdf', contentType: 'application/pdf', url: 'u2' }],
      }
      env.fake.extraRoutes.set(`GET /api/teams/t/${segment}/s`, () =>
        Response.json({ slug: 's', version: 1, media: { markdown: 'x', assets } })
      )
      env.fake.extraRoutes.set(
        `PUT /api/teams/t/${segment}/s`,
        record(() => Response.json({ slug: 's', version: 2 }))
      )
      const client = await connect('openid profile read participate content')
      const read = JSON.parse(
        text(
          await client.callTool({
            name: `get_${kind}`,
            arguments: { teamSlug: 't', [slugParam]: 's' },
          })
        )
      )
      expect(read.media.assets.images.map((i: { id: string }) => i.id)).toEqual(['a1'])
      const upd = await client.callTool({
        name: `update_${kind}`,
        arguments: {
          teamSlug: 't',
          [slugParam]: 's',
          name: 'Dimanche',
          dateTime: '2026-12-27T09:00:00',
          status: 'DRAFT',
          visibility: 'TEAM',
          ...(kind === 'ride' ? { groups: [{ name: 'A', time: '09:00:00' }] } : {}),
          ...(kind === 'trip' ? { stages: [] } : {}),
          media: read.media,
          expectedVersion: read.version,
        },
      })
      expect(upd.isError).toBeFalsy()
      const sent = bodies.find((b) => b.method === 'PUT')!.body as { media: { assets: unknown } }
      expect(sent.media.assets).toEqual(assets)
      await client.close()
    }
  )

  it('joins and leaves a group, with an empty body and a 204', async () => {
    const { env, bodies, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'POST /api/teams/t/rides/dimanche/groups/g1/join',
      record(() => Response.json({ groupId: 'g1' }, { status: 201 }))
    )
    env.fake.extraRoutes.set(
      'POST /api/teams/t/rides/dimanche/groups/g1/leave',
      record(() => new Response(null, { status: 204 }))
    )
    const client = await connect('openid profile read participate')
    const args = { teamSlug: 't', rideSlug: 'dimanche', groupId: 'g1' }
    expect(
      JSON.parse(text(await client.callTool({ name: 'join_ride_group', arguments: args })))
    ).toEqual({
      groupId: 'g1',
    })
    expect(
      JSON.parse(text(await client.callTool({ name: 'leave_ride_group', arguments: args })))
    ).toEqual({
      ok: true,
    })
    expect(bodies.map((b) => b.body)).toEqual([undefined, undefined])
    await client.close()
  })

  it('never returns the geometry of a generator proposal', async () => {
    const { env, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'POST /api/teams/t/route-generator',
      record(() =>
        Response.json({
          candidates: [
            {
              polyline: 'x'.repeat(5000),
              bounds: { n: 1 },
              fingerprint: '0123456789abcdef',
              distanceM: 50_000,
              teamShare: 0.4,
            },
          ],
          partialCoverage: false,
        })
      )
    )
    const client = await connect('openid profile read content')
    const result = await client.callTool({
      name: 'generate_routes',
      arguments: { teamSlug: 't', distanceKm: 50 },
    })
    expect(JSON.parse(text(result)).candidates[0]).toEqual({
      fingerprint: '0123456789abcdef',
      distanceM: 50_000,
      teamShare: 0.4,
    })
    await client.close()
  })

  it('declares save_* as non destructive, non idempotent writes of the content scope', () => {
    for (const name of ['save_generated_route', 'save_retouched_route']) {
      expect(tool(name).scope).toBe('content')
      expect(tool(name).annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      })
    }
    expect(Object.keys(tool('save_generated_route').inputSchema.shape).sort()).toEqual(
      ['fingerprint', 'generation', 'name', 'surfaceType', 'teamSlug', 'visibility'].sort()
    )
    expect(Object.keys(tool('save_retouched_route').inputSchema.shape)).toEqual(
      expect.arrayContaining(['teamSlug', 'routeSlug', 'retouch', 'fingerprint', 'name'])
    )
    expect(tool('save_generated_route').inputSchema.shape.generation).toBeDefined()
  })

  it('sends generation intact with the fingerprint and keeps only the summary of the route', async () => {
    const { env, bodies, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'POST /api/teams/t/route-generator/routes',
      record(() =>
        Response.json(
          { id: 'r1', slug: 'boucle', name: 'Boucle', distance: 50_000, track: 'x'.repeat(100) },
          { status: 201 }
        )
      )
    )
    const client = await connect('openid profile read content')
    const generation = {
      start: { lng: 2.35, lat: 48.85 },
      distanceKm: 50,
      type: 'GRAVEL',
      seed: 7,
    }
    const result = await client.callTool({
      name: 'save_generated_route',
      arguments: { teamSlug: 't', generation, fingerprint: '0123456789abcdef', name: 'Boucle' },
    })
    expect(result.isError).toBeFalsy()
    expect(bodies[0]!.body).toMatchObject({
      generation,
      fingerprint: '0123456789abcdef',
      name: 'Boucle',
    })
    expect(bodies[0]!.body).not.toHaveProperty('teamSlug')
    expect(JSON.parse(text(result))).toEqual({
      id: 'r1',
      slug: 'boucle',
      name: 'Boucle',
      distance: 50_000,
    })
    await client.close()
  })

  it('renders ROUTE_PROPOSAL_CHANGED and PLANNER_QUOTA_REACHED with their hints', async () => {
    const { env, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'POST /api/teams/t/route-generator/routes',
      record(() => Response.json({ code: 'ROUTE_PROPOSAL_CHANGED' }, { status: 409 }))
    )
    env.fake.extraRoutes.set(
      'POST /api/teams/q/route-generator/routes',
      record(() => Response.json({ code: 'PLANNER_QUOTA_REACHED' }, { status: 403 }))
    )
    const client = await connect('openid profile read content')
    const args = {
      generation: { start: { lng: 2.35, lat: 48.85 }, distanceKm: 50 },
      fingerprint: '0123456789abcdef',
      name: 'Boucle',
    }
    const changed = await client.callTool({
      name: 'save_generated_route',
      arguments: { teamSlug: 't', ...args },
    })
    expect(changed.isError).toBe(true)
    expect(text(changed)).toContain('ROUTE_PROPOSAL_CHANGED')
    expect(text(changed)).toContain('choose a new fingerprint')
    const spent = await client.callTool({
      name: 'save_generated_route',
      arguments: { teamSlug: 'q', ...args },
    })
    expect(spent.isError).toBe(true)
    expect(text(spent)).toContain('PLANNER_QUOTA_REACHED')
    expect(text(spent)).toContain('nothing was saved')
    await client.close()
  })

  it('answers 403 insufficient_scope to a participate tool called with a read token', async () => {
    const { post } = await setup()
    const call = (name: string, scope: string) =>
      post(
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name, arguments: { teamSlug: 't', rideSlug: 'r', groupId: 'g' } },
        },
        scope
      )
    const refused = await call('join_ride_group', 'openid profile read')
    expect(refused.status).toBe(403)
    expect(refused.headers.get('www-authenticate')).toContain('error="insufficient_scope"')
    expect(refused.headers.get('www-authenticate')).toContain(
      'scope="openid profile read participate"'
    )
    const refusedContent = await call('create_ride', 'openid profile read participate')
    expect(refusedContent.status).toBe(403)
    expect(refusedContent.headers.get('www-authenticate')).toContain('read participate content')
  })
})
