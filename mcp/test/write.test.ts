import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { createApp } from '../src/http/app.js'
import { TokenVerifier } from '../src/http/verifier.js'
import { createLogger } from '../src/log.js'
import { makeEnv } from './fake/helpers.js'
import { RESOURCE, makeKey, mint } from './fake/keys.js'

const WRITES = TOOLS.filter((t) => t.scope !== 'read')
const tool = (name: string) => TOOLS.find((t) => t.name === name)!

async function setup(overrides: { apiUrl?: string } = {}) {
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
    apiUrl: overrides.apiUrl ?? env.config.url,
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
  it('has 28 write-scope tools, none of them delegating more than content', () => {
    expect(WRITES.filter((t) => t.scope === 'participate')).toHaveLength(8)
    expect(WRITES.filter((t) => t.scope === 'content')).toHaveLength(20)
    expect(WRITES.some((t) => t.method === ('DELETE' as string))).toBe(false)
  })

  it('declares its annotations: only the tools that replace something are destructive', () => {
    const destructive = WRITES.filter((t) => t.annotations.destructiveHint).map((t) => t.name)
    expect(destructive.sort()).toEqual([
      'set_post_status',
      'set_ride_status',
      'set_trip_status',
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

  it('changes the status of a trip or a post alone, and creates a place from a position', () => {
    for (const name of ['set_trip_status', 'set_post_status']) {
      expect(tool(name).method).toBe('PATCH')
      expect(tool(name).bodyParams).toEqual(['status'])
    }
    const place = {
      teamSlug: 't',
      name: 'Mairie',
      startPlace: true,
      endPlace: false,
      geometry: { type: 'Point', coordinates: [-1.55, 47.21] },
    }
    expect(tool('create_place').inputSchema.parse(place)).toEqual(place)
    expect(tool('locate_address').annotations.readOnlyHint).toBe(true)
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

  const assets = {
    logo: { id: 'a0', fileName: 'logo.png', contentType: 'image/png', url: 'u0' },
    images: [{ id: 'a1', fileName: 'i.jpg', contentType: 'image/jpeg', url: 'u1' }],
    attachments: [{ id: 'a2', fileName: 'f.pdf', contentType: 'application/pdf', url: 'u2' }],
    gpx: { id: 'a3', fileName: 'x.gpx', contentType: 'application/gpx+xml', url: 'u3' },
    thumbnailLight: { id: 'a4', fileName: 't.webp', contentType: 'image/webp', url: 'u4' },
  }
  const full = {
    ride: {
      slug: 's',
      version: 7,
      timezone: 'Europe/Paris',
      publishAt: '2026-12-20T08:00:00Z',
      startPlace: { id: 'p1', name: 'Gare' },
      endPlace: { id: 'p2', name: 'Port' },
      media: { markdown: 'x', assets },
      groups: [
        {
          id: 'g1',
          name: 'A',
          time: '09:00:00',
          leader: { id: 'u1', displayName: 'Léa' },
          maxParticipants: 8,
          averageSpeed: 25,
          practice: 'GRAVEL',
          routeSlug: 'boucle',
        },
        { id: 'g2', name: 'B', time: '09:30:00', leader: null, routeSlug: 'plat' },
      ],
    },
    trip: {
      slug: 's',
      version: 7,
      timezone: 'Europe/Paris',
      routeSlug: 'grand-tour',
      publishAt: '2026-12-20T08:00:00Z',
      media: { markdown: 'x', assets },
      stages: [
        {
          id: 'st1',
          name: 'J1',
          startPlace: { id: 'p1' },
          endPlace: { id: 'p2' },
          averageSpeed: 20,
          route: { slug: 'etape-1', name: 'E1' },
          media: { markdown: 'j1', assets: { images: [assets.images[0]], attachments: [] } },
        },
      ],
    },
    post: {
      slug: 's',
      version: 1,
      timezone: 'Europe/Paris',
      publishAt: '2026-12-20T08:00:00Z',
      media: { markdown: 'x', assets },
    },
  }
  const base = {
    name: 'Dimanche',
    dateTime: '2026-12-27T09:00:00',
    status: 'DRAFT',
    visibility: 'TEAM',
  }

  async function withStored(kind: 'ride' | 'trip' | 'post', stored: unknown = full[kind]) {
    const ctx = await setup()
    const segment = `${kind}s`
    ctx.env.fake.extraRoutes.set(`GET /api/teams/t/${segment}/s`, () => Response.json(stored))
    ctx.env.fake.extraRoutes.set(
      `PUT /api/teams/t/${segment}/s`,
      ctx.record(() => Response.json({ slug: 's', version: 8 }))
    )
    const client = await ctx.connect('openid profile read participate content')
    const update = (args: Record<string, unknown>) =>
      client.callTool({
        name: `update_${kind}`,
        arguments: { teamSlug: 't', [`${kind}Slug`]: 's', ...args },
      })
    const puts = () => ctx.bodies.filter((b) => b.method === 'PUT')
    return { ...ctx, client, update, puts }
  }

  it.each([
    ['ride', 'rideSlug', { groups: [{ id: 'g1', name: 'A' }] }],
    ['trip', 'tripSlug', { stages: [] }],
    ['post', 'postSlug', {}],
  ] as const)(
    'read then update of a %s never shows the files, and still keeps them (the API gives them back)',
    async (kind, slugParam, extra) => {
      const { client, update, puts } = await withStored(kind)
      const read = JSON.parse(
        text(
          await client.callTool({
            name: `get_${kind}`,
            arguments: { teamSlug: 't', [slugParam]: 's' },
          })
        )
      )
      // The read keeps the name of an attachment and nothing else of the files.
      expect(read.media.assets).toEqual({ attachments: [{ fileName: 'f.pdf' }] })
      const result = await update({
        ...base,
        ...extra,
        media: read.media,
        // A post has no version to check.
        ...(kind !== 'post' && { expectedVersion: read.version }),
      })
      expect(result.isError).toBeFalsy()
      // What the model could not see is what the API sent, to the byte.
      expect((puts()[0]!.body as { media: { assets: unknown } }).media.assets).toEqual(assets)
      await client.close()
    }
  )

  it('completes what an update of a ride leaves out, group by group', async () => {
    const { client, update, puts } = await withStored('ride')
    const result = await update({
      ...base,
      media: { markdown: 'y' },
      groups: [
        { id: 'g1', name: 'A' },
        { id: 'g2', name: 'B', routeSlug: 'autre' },
        { name: 'Nouveau' },
      ],
    })
    expect(result.isError).toBeFalsy()
    expect(puts()).toHaveLength(1)
    const body = puts()[0]!.body as Record<string, any>
    expect(body).toMatchObject({
      startPlaceId: 'p1',
      endPlaceId: 'p2',
      expectedVersion: 7,
      // The read says 08:00Z, the API reads wall times: 09:00 in Paris, in December.
      publishAt: '2026-12-20T09:00:00',
      media: { markdown: 'y', assets },
    })
    expect(body.groups[0]).toEqual({
      id: 'g1',
      name: 'A',
      leaderId: 'u1',
      maxParticipants: 8,
      averageSpeed: 25,
      practice: 'GRAVEL',
      routeSlug: 'boucle',
      time: '09:00:00',
    })
    // A field sent is never touched, a null leader read is left out.
    expect(body.groups[1]).toEqual({ id: 'g2', name: 'B', routeSlug: 'autre', time: '09:30:00' })
    // A new group has no id: nothing is carried.
    expect(body.groups[2]).toEqual({ name: 'Nouveau' })
    expect(body).not.toHaveProperty('teamSlug')
    await client.close()
  })

  it('sends null as null: it clears, and what is sent is never touched', async () => {
    const { client, update, puts } = await withStored('ride')
    await update({
      ...base,
      media: { markdown: 'y' },
      startPlaceId: null,
      publishAt: null,
      endPlaceId: 'p9',
      expectedVersion: 3,
      groups: [{ id: 'g1', name: 'A', leaderId: null, averageSpeed: 30, time: null }],
    })
    const body = puts()[0]!.body as Record<string, any>
    expect(body.startPlaceId).toBeNull()
    expect(body.publishAt).toBeNull()
    expect(body.endPlaceId).toBe('p9')
    expect(body.expectedVersion).toBe(3)
    expect(body.groups[0]).toMatchObject({
      leaderId: null,
      averageSpeed: 30,
      routeSlug: 'boucle',
      time: null,
    })
    await client.close()
  })

  it('carries publishAt only while the ride is a draft', async () => {
    const { client, update, puts } = await withStored('ride')
    await update({ ...base, status: 'PUBLISHED', media: { markdown: 'y' }, groups: [] })
    expect(puts()[0]!.body).not.toHaveProperty('publishAt')
    await client.close()
  })

  it('completes the stages of a trip by id and gives a new stage empty files', async () => {
    const { client, update, puts } = await withStored('trip')
    const result = await update({
      ...base,
      media: { markdown: 'y' },
      stages: [
        { id: 'st1', name: 'J1', dateTime: '2026-12-27T09:00:00', media: { markdown: 'j1' } },
        { name: 'J2', dateTime: '2026-12-28T09:00:00', media: { markdown: 'j2' } },
      ],
    })
    expect(result.isError).toBeFalsy()
    const body = puts()[0]!.body as Record<string, any>
    expect(body).toMatchObject({
      routeSlug: 'grand-tour',
      expectedVersion: 7,
      publishAt: '2026-12-20T09:00:00',
      media: { assets },
    })
    expect(body.stages[0]).toEqual({
      id: 'st1',
      name: 'J1',
      dateTime: '2026-12-27T09:00:00',
      startPlaceId: 'p1',
      endPlaceId: 'p2',
      averageSpeed: 20,
      routeSlug: 'etape-1',
      media: { markdown: 'j1', assets: { images: [assets.images[0]], attachments: [] } },
    })
    expect(body.stages[1]).toEqual({
      name: 'J2',
      dateTime: '2026-12-28T09:00:00',
      media: { markdown: 'j2', assets: { images: [], attachments: [] } },
    })
    await client.close()
  })

  it('does not send the write when the read fails, and says why', async () => {
    for (const [status, expected] of [
      [404, 'NOT_FOUND'],
      [403, 'FORBIDDEN'],
      [500, 'unreachable'],
    ] as const) {
      const { env, client, update, puts } = await withStored('ride')
      env.fake.extraRoutes.set('GET /api/teams/t/rides/s', () =>
        status === 500
          ? new Response('boom', { status })
          : Response.json({ code: expected }, { status })
      )
      const result = await update({ ...base, media: { markdown: 'y' }, groups: [] })
      expect(result.isError).toBe(true)
      expect(text(result)).toContain(expected)
      expect(puts()).toHaveLength(0)
      await client.close()
    }
  })

  it('strips what a client sends under media and in a stage, and gives empty files to a creation', async () => {
    const { env, bodies, record, connect } = await setup()
    env.fake.extraRoutes.set(
      'POST /api/teams/t/rides',
      record(() => Response.json({ slug: 's', version: 1, team: { slug: 't' } }, { status: 201 }))
    )
    const client = await connect('openid profile read participate content')
    const result = await client.callTool({
      name: 'create_ride',
      arguments: {
        teamSlug: 't',
        ...base,
        media: { markdown: 'x', assets: { images: [{ id: 'evil' }], attachments: [] } },
        groups: [{ name: 'A' }],
      },
    })
    expect(result.isError).toBeFalsy()
    expect((bodies[0]!.body as any).media).toEqual({
      markdown: 'x',
      assets: { images: [], attachments: [] },
    })
    await client.close()
  })

  it.each([
    ['maxParticipant', { groups: [{ name: 'A', maxParticipant: 8 }] }],
    ['startPlace', { startPlace: 'p1', groups: [{ name: 'A' }] }],
  ])('refuses the unknown field %s and calls nothing', async (field, extra) => {
    const { env, connect } = await setup()
    const client = await connect('openid profile read participate content')
    const before = env.fake.calls.length
    const result = await client.callTool({
      name: 'create_ride',
      arguments: { teamSlug: 't', ...base, media: { markdown: 'x' }, ...extra },
    })
    expect(result.isError).toBe(true)
    expect(text(result)).toContain(field)
    expect(env.fake.calls.slice(before).filter((c) => c.path.startsWith('/api/teams'))).toEqual([])
    await client.close()
  })

  it('puts the address of the public website on the answers, not the internal one', async () => {
    const { env, record, connect } = await setup({ apiUrl: 'http://backend.internal:8080' })
    env.fake.extraRoutes.set(
      'POST /api/teams/t/rides',
      record(() =>
        Response.json(
          { slug: 'sortie du dimanche', version: 1, team: { slug: 't' } },
          { status: 201 }
        )
      )
    )
    const client = await connect('openid profile read participate content')
    const result = await client.callTool({
      name: 'create_ride',
      arguments: { teamSlug: 't', ...base, media: { markdown: 'x' }, groups: [{ name: 'A' }] },
    })
    const webUrl = JSON.parse(text(result)).webUrl as string
    expect(webUrl).toBe('http://pedalons.test/equipes/t/sorties/sortie%20du%20dimanche')
    expect(webUrl).not.toContain('backend.internal')
    await client.close()
  })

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
      webUrl: 'http://pedalons.test/equipes/t/parcours/boucle',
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
