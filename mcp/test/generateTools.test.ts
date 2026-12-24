import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { buildTools } from '../../scripts/generate-mcp-tools.mjs'

type Contract = Record<string, unknown>

const op = (extra: Record<string, unknown> = {}) => ({
  operationId: 'getThing',
  'x-oauth-scope': 'read',
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  responses: { '200': { content: { 'application/json': { schema: { type: 'object' } } } } },
  ...extra,
})

const contract = (operation: Record<string, unknown>, method = 'get'): Contract => ({
  info: { version: '1.0.0' },
  paths: { '/api/things/{id}': { [method]: operation } },
  components: { schemas: {} },
})

const tool = (extra: Record<string, unknown> = {}) => ({
  version: 1,
  tools: [
    {
      operationId: 'getThing',
      name: 'get_thing',
      title: 'Get',
      description: 'Gets a thing.',
      ...extra,
    },
  ],
})

describe('buildTools', () => {
  it('builds a read tool with annotations', () => {
    const [t] = buildTools(contract(op()), tool())
    expect(t).toMatchObject({
      name: 'get_thing',
      scope: 'read',
      method: 'GET',
      pathParams: ['id'],
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    })
  })

  it.each([
    [
      'an operation absent from the contract',
      contract(op({ operationId: 'other' })),
      tool(),
      /not in the contract/,
    ],
    ['scope never', contract(op({ 'x-oauth-scope': 'never' })), tool(), /not delegable/],
    ['scope none', contract(op({ 'x-oauth-scope': 'none' })), tool(), /not delegable/],
    ['scope team_admin', contract(op({ 'x-oauth-scope': 'team_admin' })), tool(), /not delegable/],
    [
      'scope profile email',
      contract(op({ 'x-oauth-scope': 'profile email' })),
      tool(),
      /not delegable/,
    ],
    ['a missing scope', contract(op({ 'x-oauth-scope': undefined })), tool(), /no x-oauth-scope/],
    ['a DELETE', contract(op(), 'delete'), tool({ destructive: true }), /DELETE/],
    [
      'a multipart body',
      contract(op({ requestBody: { content: { 'multipart/form-data': { schema: {} } } } }), 'post'),
      tool({ destructive: false }),
      /application\/json only/,
    ],
    [
      'a binary response',
      contract(op({ responses: { '200': { content: { 'application/gpx+xml': {} } } } })),
      tool(),
      /application\/json or empty/,
    ],
    [
      'a missing destructive on a write',
      contract(op({ 'x-oauth-scope': 'content' }), 'put'),
      tool(),
      /destructive is required/,
    ],
    ['a bad name', contract(op()), tool({ name: 'Get-Thing' }), /name must match/],
    ['an unknown key', contract(op()), tool({ colour: 'red' }), /unknown key colour/],
    [
      'a fixed key that is no parameter',
      contract(op()),
      tool({ fixed: { nope: 1 } }),
      /not a parameter/,
    ],
    ['a required parameter hidden', contract(op()), tool({ hidden: ['id'] }), /cannot be hidden/],
  ])('refuses %s', (_label, c, spec, message) => {
    expect(() => buildTools(c, spec)).toThrow(message)
  })

  it('refuses a duplicate tool name but allows one operation under two names', () => {
    const spec = tool()
    const twice = { version: 1, tools: [spec.tools[0], { ...spec.tools[0] }] }
    expect(() => buildTools(contract(op()), twice)).toThrow(/duplicate tool name/)
    const two = { version: 1, tools: [spec.tools[0], { ...spec.tools[0], name: 'get_thing_two' }] }
    expect(buildTools(contract(op()), two)).toHaveLength(2)
  })

  it('refuses a collision between a path and a body name', () => {
    const c = contract(
      op({
        'x-oauth-scope': 'content',
        requestBody: {
          content: { 'application/json': { schema: { properties: { id: { type: 'string' } } } } },
        },
      }),
      'put'
    )
    expect(() => buildTools(c, tool({ destructive: true }))).toThrow(/collision/)
  })

  it('flattens a JSON body, or nests it under bodyKey', () => {
    const c = contract(
      op({
        'x-oauth-scope': 'content',
        parameters: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { required: ['name'], properties: { name: { type: 'string' } } },
            },
          },
        },
      }),
      'post'
    )
    const [flat] = buildTools(c, tool({ destructive: false })) as [any]
    expect(flat).toMatchObject({ bodyParams: ['name'], bodyKey: null })
    expect(flat.inputs).toEqual([expect.objectContaining({ name: 'name', required: true })])
    const [nested] = buildTools(c, tool({ destructive: false, bodyKey: 'body' })) as [any]
    expect(nested).toMatchObject({ bodyParams: [], bodyKey: 'body' })
  })
})

describe('the real table', () => {
  const root = new URL('../../', import.meta.url)
  const realContract = JSON.parse(readFileSync(new URL('contracts/openapi.json', root), 'utf8'))
  const spec = parse(readFileSync(new URL('mcp/tools.yaml', root), 'utf8'))
  const routes = parse(readFileSync(new URL('contracts/routes.yaml', root), 'utf8'))

  it('exposes the read tools of lot MCP-1, each with its scope read', () => {
    const tools = buildTools(realContract, spec, routes).filter(
      (t: { scope: string }) => t.scope === 'read'
    )
    expect(tools.map((t: { name: string }) => t.name)).toMatchInlineSnapshot(`
      [
        "list_teams",
        "get_team",
        "list_team_members",
        "list_publications",
        "list_team_publications",
        "get_ride",
        "get_ride_participants",
        "get_trip",
        "get_trip_participants",
        "get_post",
        "search_routes",
        "search_team_routes",
        "get_route",
        "get_route_climbs",
        "get_ride_weather",
        "get_trip_weather",
        "get_departure_weather",
        "list_my_participations",
        "get_my_profile",
        "list_ride_comments",
        "list_trip_comments",
        "list_post_comments",
        "list_team_tags",
        "get_route_usages",
        "list_my_notifications",
      ]
    `)
    for (const t of tools) {
      expect(t.scope).toBe('read')
      expect(t.method).toBe('GET')
      expect(t.annotations.readOnlyHint).toBe(true)
    }
  })
})

describe('carry, links and nested params', () => {
  const writeOp = (extra: Record<string, unknown> = {}) =>
    op({
      'x-oauth-scope': 'content',
      requestBody: {
        content: {
          'application/json': {
            schema: {
              required: ['name'],
              properties: {
                name: { type: 'string' },
                startPlaceId: { type: 'string' },
                media: {
                  properties: { markdown: { type: 'string' }, assets: { type: 'object' } },
                },
                groups: {
                  type: 'array',
                  items: { properties: { id: { type: 'string' }, leaderId: { type: 'string' } } },
                },
              },
            },
          },
        },
      },
      ...extra,
    })
  const readOp = {
    operationId: 'readThing',
    'x-oauth-scope': 'read',
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': {
        content: {
          'application/json': {
            schema: {
              properties: {
                startPlace: { properties: { id: { type: 'string' } } },
                media: { properties: { assets: { type: 'object' } } },
                groups: {
                  type: 'array',
                  items: {
                    properties: { id: { type: 'string' }, leader: { properties: { id: {} } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  }
  const c = {
    info: { version: '1.0.0' },
    paths: { '/api/things/{id}': { put: writeOp(), get: readOp } },
    components: { schemas: {} },
  }
  const spec = (extra: Record<string, unknown>) =>
    tool({ operationId: 'getThing', destructive: true, ...extra })
  const put = () => ({
    ...c,
    paths: {
      '/api/things/{id}': { put: writeOp({ operationId: 'getThing' }), get: readOp },
    },
  })
  const carry = {
    read: 'readThing',
    fields: { startPlaceId: 'startPlace.id', 'media.assets': 'media.assets' },
    lists: { groups: { fields: { leaderId: 'leader.id' } } },
  }

  it('resolves carry, makes the cleared fields nullable and picks nested properties', () => {
    const [t] = buildTools(put(), spec({ carry, params: { media: { pick: ['markdown'] } } })) as [
      any,
    ]
    expect(t.carry).toMatchObject({
      path: '/api/things/{id}',
      pathParams: ['id'],
      fields: [
        { to: 'startPlaceId', from: 'startPlace.id', clear: true },
        { to: 'media.assets', from: 'media.assets', clear: false },
      ],
      lists: { groups: { fields: [{ to: 'leaderId', from: 'leader.id', clear: true }] } },
    })
    expect(t.inputShape).toEqual({
      fields: {
        media: { pick: ['markdown'] },
        startPlaceId: { nullable: true },
        groups: { items: { fields: { leaderId: { nullable: true } } } },
      },
    })
  })

  it.each([
    ['a read that is not in the contract', { ...carry, read: 'nope' }, /not in the contract/],
    [
      'a field the read does not give',
      { ...carry, fields: { startPlaceId: 'nowhere.id' } },
      /not in the answer/,
    ],
    [
      'a target that is not a body field',
      { ...carry, fields: { nope: 'startPlace.id' } },
      /not a body field/,
    ],
    [
      'a list that is not a body array',
      { ...carry, lists: { name: { fields: {} } } },
      /not a body array/,
    ],
    ['an unknown key', { ...carry, extra: 1 }, /unknown key carry.extra/],
  ])('refuses %s', (_label, bad, message) => {
    expect(() => buildTools(put(), spec({ carry: bad }))).toThrow(message)
  })

  it('refuses a read whose path parameter the write does not have', () => {
    const other = {
      ...put(),
      paths: {
        '/api/things/{id}': { put: writeOp({ operationId: 'getThing' }) },
        '/api/other/{x}': {
          get: { ...readOp, parameters: [{ name: 'x', in: 'path', required: true }] },
        },
      },
    }
    expect(() => buildTools(other, spec({ carry }))).toThrow(/path parameter "x"/)
  })

  it('refuses a pick of a property that does not exist', () => {
    expect(() => buildTools(put(), spec({ params: { media: { pick: ['nope'] } } }))).toThrow(
      /not a property/
    )
  })

  it('reads the French path of a link from routes.yaml and names the keep it needs', () => {
    const routes = {
      routes: [
        {
          id: 'ride',
          path: { en: '/r/{teamSlug}/{rideSlug}', fr: '/s/{teamSlug}/{rideSlug}' },
          params: ['teamSlug', 'rideSlug'],
        },
      ],
    }
    const [t] = buildTools(
      contract(op()),
      tool({ keep: ['id'], links: [{ at: '', route: 'ride' }] }),
      routes
    ) as [any]
    expect(t.links).toEqual([
      { at: '', by: null, kinds: { '': { template: '/s/{teamSlug}/{slug}', own: false } } },
    ])
    expect(t.response.keep).toEqual(['id', 'webUrl'])
    expect(() =>
      buildTools(contract(op()), tool({ links: [{ at: '', route: 'nope' }] }), routes)
    ).toThrow(/not in contracts\/routes.yaml/)
    expect(() => buildTools(contract(op()), tool({ links: [{ at: '', route: 'ride' }] }))).toThrow(
      /needs contracts\/routes.yaml/
    )
  })
})

describe('the real table: writes and links', () => {
  const root = new URL('../../', import.meta.url)
  const realContract = JSON.parse(readFileSync(new URL('contracts/openapi.json', root), 'utf8'))
  const spec = parse(readFileSync(new URL('mcp/tools.yaml', root), 'utf8'))
  const routes = parse(readFileSync(new URL('contracts/routes.yaml', root), 'utf8'))
  const tools = buildTools(realContract, spec, routes) as any[]
  const byName = (name: string) => tools.find((t) => t.name === name)

  it('carries on the three update tools and nowhere else', () => {
    expect(tools.filter((t) => t.carry).map((t) => t.name)).toEqual([
      'update_ride',
      'update_trip',
      'update_post',
    ])
    expect(byName('update_ride').carry.path).toBe('/api/teams/{teamSlug}/rides/{rideSlug}')
  })

  it('gives every tool that returns a ride, a trip, a post, a route or a team a link', () => {
    const linked = tools.filter((t) => t.links.length).map((t) => t.name)
    for (const name of [
      'list_teams',
      'get_team',
      'list_publications',
      'list_team_publications',
      'list_my_participations',
      'get_ride',
      'get_trip',
      'get_post',
      'search_routes',
      'search_team_routes',
      'get_route',
      'get_route_climbs',
      'create_ride',
      'update_ride',
      'set_ride_status',
      'create_rides_from_template',
      'create_trip',
      'update_trip',
      'create_post',
      'update_post',
      'save_generated_route',
      'save_retouched_route',
    ])
      expect(linked, name).toContain(name)
    expect(byName('get_ride').links[0].kinds[''].template).toBe(
      '/equipes/{teamSlug}/sorties/{slug}'
    )
    expect(byName('list_teams').links[0].kinds[''].own).toBe(true)
  })

  it('keeps the link through a projection', () => {
    expect(byName('get_route_climbs').response.keep).toContain('webUrl')
  })

  it('takes a scheduled publication for a programme, and keeps each publishAt (WEB-410)', () => {
    const tool = byName('create_rides_from_template')
    expect(tool.bodyParams).toContain('publication')
    expect(tool.response.keep).toContain('rides[].publishAt')
  })
})
