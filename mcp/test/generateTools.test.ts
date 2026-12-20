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

  it('exposes the read tools of lot MCP-1, each with its scope read', () => {
    const tools = buildTools(realContract, spec).filter(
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
        "get_post",
        "search_routes",
        "search_team_routes",
        "get_route",
        "get_route_climbs",
        "get_ride_weather",
        "get_departure_weather",
        "list_my_participations",
        "get_my_profile",
        "list_ride_comments",
      ]
    `)
    for (const t of tools) {
      expect(t.scope).toBe('read')
      expect(t.method).toBe('GET')
      expect(t.annotations.readOnlyHint).toBe(true)
    }
  })
})
