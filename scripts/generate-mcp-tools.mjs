#!/usr/bin/env node
// Generator for the MCP tool table (ledger MCP-1).
// Sources: contracts/openapi.json, mcp/tools.yaml (the allow-list, written by hand).
// Output:  mcp/src/generated/tools.ts, next to mcp/src/generated/zod.ts (orval, schemas only).
// The pure part, buildTools(), is tested by mcp/test/generateTools.test.ts.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { writeIfChanged } from './lib/codegen.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mcpDir = path.join(repoRoot, 'mcp')

const ALLOWED_SCOPES = ['read', 'participate', 'content']
const TOOL_KEYS = new Set([
  'operationId',
  'name',
  'title',
  'description',
  'fixed',
  'hidden',
  'params',
  'drop',
  'keep',
  'destructive',
  'idempotent',
  'bodyKey',
  'timeoutMs',
  'pick',
  'carry',
  'links',
])
const PARAM_KEYS = new Set(['description', 'int', 'pick', 'fields', 'items'])
const NODE_KEYS = new Set(['pick', 'fields', 'items'])
const CARRY_KEYS = new Set(['read', 'fields', 'lists'])
const CARRY_FIELD_KEYS = new Set(['from', 'wallTime', 'onlyWhen', 'clear', 'description'])
const LINK_KEYS = new Set(['at', 'route', 'by', 'routes', 'slug', 'team'])
const INT_KEYS = new Set(['min', 'max', 'default'])
const METHODS = ['get', 'post', 'put', 'patch', 'delete']
const NAME_RE = /^[a-z][a-z0-9_]{2,63}$/

const fail = (tool, message) => {
  throw new Error(`tools.yaml: ${tool ? `${tool}: ` : ''}${message}`)
}

function isJsonOnly(content) {
  const types = Object.keys(content ?? {})
  return types.length > 0 && types.every((t) => t === 'application/json')
}

/** Resolves a local $ref ('#/components/schemas/X') once or more. */
function deref(contract, schema) {
  let s = schema
  while (s?.$ref) {
    s = s.$ref
      .replace(/^#\//, '')
      .split('/')
      .reduce((node, key) => node?.[key], contract)
  }
  return s
}

function findOperation(contract, operationId) {
  const found = []
  for (const [route, item] of Object.entries(contract.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method]
      if (op?.operationId === operationId) found.push({ route, method, op, item })
    }
  }
  if (found.length === 0) fail(operationId, 'operation not in the contract')
  if (found.length > 1) fail(operationId, 'operationId appears more than once in the contract')
  return found[0]
}

/** Walks a dotted path ('startPlace.id') through a schema; true when every segment is a property. */
function schemaHasPath(contract, schema, dotted) {
  let s = deref(contract, schema)
  for (const key of dotted.split('.')) {
    s = deref(contract, s)
    if (s?.oneOf || s?.anyOf) return true
    if (s?.allOf) return true
    const next = s?.properties?.[key]
    if (!next) return false
    s = next
  }
  return true
}

/** Properties of an object schema (allOf merged), or null when it is not one. */
function propsOf(contract, schema) {
  const s = deref(contract, schema)
  if (!s) return null
  if (s.properties) return s.properties
  if (Array.isArray(s.allOf))
    return Object.assign({}, ...s.allOf.map((x) => propsOf(contract, x) ?? {}))
  return null
}

function validateNode(contract, schema, node, label, where) {
  for (const key of Object.keys(node)) {
    if (!NODE_KEYS.has(key) && !PARAM_KEYS.has(key)) fail(label, `unknown key ${where}.${key}`)
  }
  const s = deref(contract, schema)
  if (node.pick) {
    const props = propsOf(contract, s)
    for (const k of node.pick)
      if (!props?.[k]) fail(label, `${where}.pick: "${k}" is not a property`)
  }
  if (node.fields) {
    const props = propsOf(contract, s)
    for (const [k, child] of Object.entries(node.fields)) {
      if (!props?.[k]) fail(label, `${where}.fields: "${k}" is not a property`)
      validateNode(contract, props[k], child, label, `${where}.fields.${k}`)
    }
  }
  if (node.items) {
    if (!s?.items) fail(label, `${where}.items: not an array`)
    validateNode(contract, s.items, node.items, label, `${where}.items`)
  }
}

/** The shape tree handed to reshapeInput(): only pick, fields, items and nullable. */
function toShape(node) {
  const out = {}
  if (node.pick) out.pick = node.pick
  if (node.nullable) out.nullable = true
  if (node.items) out.items = toShape(node.items)
  if (node.fields)
    out.fields = Object.fromEntries(Object.entries(node.fields).map(([k, v]) => [k, toShape(v)]))
  return out
}

const hasShape = (node) => Object.keys(node).length > 0

function normaliseCarryField(label, where, to, raw) {
  const field = typeof raw === 'string' ? { from: raw } : raw
  if (!field || typeof field.from !== 'string') fail(label, `${where}.${to}: from is required`)
  for (const k of Object.keys(field))
    if (!CARRY_FIELD_KEYS.has(k)) fail(label, `unknown key ${where}.${to}.${k}`)
  return {
    to,
    from: field.from,
    wallTime: field.wallTime === true,
    onlyWhen: field.onlyWhen ?? null,
    clear: field.clear !== false && to !== 'media.assets',
    description:
      typeof field.description === 'string' ? field.description.replace(/\s+/g, ' ').trim() : null,
  }
}

/** Resolves a tool's `carry` against the contract; returns what the runtime and the input schema need. */
function buildCarry(contract, entry, label, write, pathParamNames, bodySchema) {
  const carry = entry.carry
  for (const k of Object.keys(carry)) if (!CARRY_KEYS.has(k)) fail(label, `unknown key carry.${k}`)
  if (write.method !== 'put' && write.method !== 'patch' && write.method !== 'post')
    fail(label, 'carry is for a write')
  if (typeof carry.read !== 'string') fail(label, 'carry.read is required')
  const read = findOperation(contract, carry.read)
  if (read.method !== 'get') fail(label, `carry.read ${carry.read} must be a GET`)
  const readScope = read.op['x-oauth-scope']
  if (!ALLOWED_SCOPES.includes(readScope))
    fail(label, `carry.read ${carry.read}: x-oauth-scope "${readScope}" is not delegable`)
  if (ALLOWED_SCOPES.indexOf(readScope) > ALLOWED_SCOPES.indexOf(write.scope))
    fail(label, `carry.read ${carry.read} needs a scope above the write's`)
  const readParams = [...(read.item.parameters ?? []), ...(read.op.parameters ?? [])]
    .map((p) => (p.$ref ? deref(contract, p) : p))
    .filter((p) => p.in === 'path')
    .map((p) => p.name)
  for (const p of readParams)
    if (!pathParamNames.includes(p))
      fail(label, `carry.read path parameter "${p}" is not one of the write's`)
  const ok = Object.entries(read.op.responses ?? {}).find(([code]) => /^2/.test(code))
  if (!ok || !isJsonOnly(ok[1].content)) fail(label, 'carry.read must answer application/json')
  const dto = ok[1].content['application/json'].schema
  const props = propsOf(contract, bodySchema) ?? {}
  const checkFrom = (field, where, dtoSchema) => {
    if (!schemaHasPath(contract, dtoSchema, field.from))
      fail(label, `${where}: "${field.from}" is not in the answer of ${carry.read}`)
  }
  const fields = []
  for (const [to, raw] of Object.entries(carry.fields ?? {})) {
    const field = normaliseCarryField(label, 'carry.fields', to, raw)
    if (!props[to.split('.')[0]]) fail(label, `carry.fields.${to} is not a body field`)
    if (to.includes('.') && !schemaHasPath(contract, bodySchema, to))
      fail(label, `carry.fields.${to} is not in the body`)
    checkFrom(field, `carry.fields.${to}`, dto)
    fields.push(field)
  }
  const lists = {}
  for (const [name, spec] of Object.entries(carry.lists ?? {})) {
    const listSchema = deref(contract, props[name])
    if (!listSchema?.items) fail(label, `carry.lists.${name} is not a body array`)
    const itemProps = propsOf(contract, listSchema.items) ?? {}
    const dtoList = propsOf(contract, dto)?.[name]
    const dtoItems = deref(contract, dtoList)?.items
    if (!dtoItems) fail(label, `carry.lists.${name} is not an array of ${carry.read}`)
    const listFields = []
    for (const [to, raw] of Object.entries(spec.fields ?? {})) {
      const field = normaliseCarryField(label, `carry.lists.${name}.fields`, to, raw)
      if (!itemProps[to.split('.')[0]])
        fail(label, `carry.lists.${name}.fields.${to} is not an item field`)
      checkFrom(field, `carry.lists.${name}.fields.${to}`, dtoItems)
      listFields.push(field)
    }
    lists[name] = { fields: listFields }
  }
  return { path: read.route, pathParams: readParams, fields, lists }
}

/** Link targets from contracts/routes.yaml: the French path of a route id, with its parameters. */
function linkTarget(routes, routeId, label) {
  const route = (routes?.routes ?? []).find((r) => r.id === routeId)
  if (!route) fail(label, `links: route "${routeId}" is not in contracts/routes.yaml`)
  const template = typeof route.path === 'string' ? route.path : (route.path.fr ?? route.path.en)
  const params = route.params ?? []
  const own = params.length === 1 && params[0] === 'teamSlug'
  if (!own && (params.length !== 2 || params[0] !== 'teamSlug' || params[1] !== `${routeId}Slug`))
    fail(label, `links: route "${routeId}" must take teamSlug and ${routeId}Slug`)
  return { template: template.replace(`{${routeId}Slug}`, '{slug}'), own }
}

function buildLinks(entry, label, routes) {
  const links = []
  for (const raw of entry.links) {
    for (const k of Object.keys(raw)) if (!LINK_KEYS.has(k)) fail(label, `unknown key links.${k}`)
    if (typeof raw.at !== 'string') fail(label, 'links.at is required (a path, "" for the root)')
    // Where the slugs are when they are not in `slug` and `team.slug`.
    const from = {
      ...(raw.slug ? { slug: raw.slug } : {}),
      ...(raw.team ? { team: raw.team } : {}),
    }
    if (raw.route && raw.routes) fail(label, 'links: route or routes, not both')
    if (raw.routes) {
      if (!raw.by) fail(label, 'links.routes needs by (the field that tells the kind)')
      links.push({
        at: raw.at,
        by: raw.by,
        ...from,
        kinds: Object.fromEntries(
          Object.entries(raw.routes).map(([value, id]) => [value, linkTarget(routes, id, label)])
        ),
      })
    } else if (raw.route) {
      links.push({
        at: raw.at,
        by: null,
        ...from,
        kinds: { '': linkTarget(routes, raw.route, label) },
      })
    } else fail(label, 'links needs route or routes')
  }
  return links
}

/** zod export names orval gives to an operation: GetRideParams, ListAllRoutesQueryParams, CreateRideBody. */
function upperFirst(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Turns the allow-list into the table. Pure: takes the parsed contract and the parsed tools.yaml and
 * returns plain data, or throws with a message that names the tool.
 */
export function buildTools(contract, spec, routes = /** @type {any} */ (null)) {
  if (!spec || spec.version !== 1) fail(null, 'version must be 1')
  const defaults = spec.defaults ?? {}
  for (const key of Object.keys(defaults)) {
    if (!['drop', 'timeoutMs'].includes(key)) fail(null, `unknown key defaults.${key}`)
  }
  if (!Array.isArray(spec.tools) || spec.tools.length === 0) fail(null, 'tools must be a list')
  const names = new Set()
  const result = []

  for (const entry of spec.tools) {
    const label = entry.name ?? entry.operationId ?? '?'
    for (const key of Object.keys(entry)) if (!TOOL_KEYS.has(key)) fail(label, `unknown key ${key}`)
    for (const key of ['operationId', 'name', 'title', 'description']) {
      if (typeof entry[key] !== 'string' || entry[key].trim() === '')
        fail(label, `${key} is required`)
    }
    if (!NAME_RE.test(entry.name)) fail(label, `name must match ${NAME_RE}`)
    if (names.has(entry.name)) fail(label, 'duplicate tool name')
    names.add(entry.name)

    const { route, method, op, item } = findOperation(contract, entry.operationId)
    const scope = op['x-oauth-scope']
    if (scope === undefined) fail(label, 'operation has no x-oauth-scope')
    if (!ALLOWED_SCOPES.includes(scope)) {
      fail(
        label,
        `x-oauth-scope "${scope}" is not delegable (allowed: ${ALLOWED_SCOPES.join(', ')})`
      )
    }
    if (method === 'delete') fail(label, 'DELETE operations are never exposed')

    const body = op.requestBody
    if (body && !isJsonOnly(body.content)) fail(label, 'request body must be application/json only')
    const ok = Object.entries(op.responses ?? {}).filter(([code]) => /^2/.test(code))
    for (const [code, response] of ok) {
      if (response.content && !isJsonOnly(response.content)) {
        fail(label, `response ${code} must be application/json or empty`)
      }
    }

    if (method !== 'get' && typeof entry.destructive !== 'boolean') {
      fail(
        label,
        'destructive is required (true/false) on a write: MCP defaults destructiveHint to true'
      )
    }

    // Parameters by name, with the zod export orval writes them in.
    const op$ = upperFirst(entry.operationId)
    const parameters = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((p) =>
      p.$ref ? deref(contract, p) : p
    )
    const known = new Map() // name -> {kind, required, description, exportName}
    const add = (name, info) => {
      if (known.has(name)) fail(label, `input name collision on "${name}"`)
      known.set(name, info)
    }
    for (const p of parameters.filter((x) => x.in === 'path')) {
      add(p.name, {
        kind: 'path',
        required: true,
        description: p.description,
        exportName: `${op$}Params`,
      })
    }
    for (const p of parameters.filter((x) => x.in === 'query')) {
      add(p.name, {
        kind: 'query',
        required: p.required === true,
        description: p.description,
        exportName: `${op$}QueryParams`,
      })
    }
    for (const p of parameters.filter((x) => !['path', 'query'].includes(x.in))) {
      if (p.required) fail(label, `${p.in} parameter "${p.name}" is not supported`)
    }
    let bodyParams = null
    let bodySchema = null
    const bodyKey = entry.bodyKey ?? null
    if (body) {
      const schema = deref(contract, body.content['application/json'].schema)
      bodySchema = schema
      const props = Object.keys(schema?.properties ?? {})
      if (bodyKey) {
        add(bodyKey, {
          kind: 'body',
          required: body.required === true,
          description: undefined,
          exportName: null,
        })
        bodyParams = []
      } else {
        const required = new Set(schema?.required ?? [])
        for (const name of props) {
          add(name, {
            kind: 'body',
            required: required.has(name),
            description: deref(contract, schema.properties[name])?.description,
            exportName: `${op$}Body`,
          })
        }
        bodyParams = props
      }
    }

    const fixed = entry.fixed ?? {}
    const hidden = entry.hidden ?? []
    for (const key of [...Object.keys(fixed), ...hidden]) {
      if (!known.has(key)) fail(label, `"${key}" is not a parameter of ${entry.operationId}`)
    }
    for (const key of Object.keys(fixed)) {
      if (hidden.includes(key)) fail(label, `"${key}" is both fixed and hidden`)
    }
    for (const key of hidden) {
      if (known.get(key).required)
        fail(label, `required parameter "${key}" cannot be hidden without a fixed value`)
    }
    const params = entry.params ?? {}
    for (const [key, p] of Object.entries(params)) {
      if (!known.has(key)) fail(label, `params.${key} is not a parameter of ${entry.operationId}`)
      if (Object.keys(fixed).includes(key) || hidden.includes(key))
        fail(label, `params.${key} is fixed or hidden`)
      for (const k of Object.keys(p))
        if (!PARAM_KEYS.has(k)) fail(label, `unknown key params.${key}.${k}`)
      for (const k of Object.keys(p.int ?? {}))
        if (!INT_KEYS.has(k)) fail(label, `unknown key params.${key}.int.${k}`)
      if (hasShape(toShape(p))) {
        if (known.get(key).kind !== 'body' || !bodySchema || entry.bodyKey)
          fail(label, `params.${key}: pick, fields and items are for a flattened body field`)
        validateNode(contract, bodySchema.properties[key], p, label, `params.${key}`)
      }
    }

    // The shape of the input the model sees: what params picks, and what carry lets it clear.
    const shape = { fields: {} }
    for (const [key, p] of Object.entries(params)) {
      const node = toShape(p)
      if (hasShape(node)) shape.fields[key] = node
    }
    let carry = null
    if (entry.carry) {
      if (!['put', 'patch', 'post'].includes(method)) fail(label, 'carry is for a write')
      const names = [...known].filter(([, v]) => v.kind === 'path').map(([k]) => k)
      carry = buildCarry(contract, entry, label, { method, scope }, names, bodySchema)
      const nodeAt = (parent, name) => ((parent.fields ??= {})[name] ??= {})
      // A carried field that can be cleared accepts null; a description of tools.yaml replaces the contract's.
      const mark = (root, f) => {
        if (!f.clear && !f.description) return
        let n = root
        for (const k of f.to.split('.')) n = nodeAt(n, k)
        if (f.clear) n.nullable = true
        if (f.description) n.description = f.description
      }
      for (const f of carry.fields) mark(shape, f)
      for (const [name, list] of Object.entries(carry.lists)) {
        const items = (nodeAt(shape, name).items ??= {})
        for (const f of list.fields) mark(items, f)
      }
    }
    let links = []
    if (entry.links) {
      if (!routes) fail(label, 'links needs contracts/routes.yaml')
      links = buildLinks(entry, label, routes)
    }
    // A projection keeps only what it names: the link written on the raw answer must be named too.
    const keep = entry.keep ? [...entry.keep] : null
    if (keep) for (const l of links) keep.push(l.at ? `${l.at}.webUrl` : 'webUrl')

    const exposed = [...known.entries()].filter(([k]) => !(k in fixed) && !hidden.includes(k))
    result.push({
      name: entry.name,
      title: entry.title,
      description: entry.description.replace(/\s+/g, ' ').trim(),
      operationId: entry.operationId,
      scope,
      method: method.toUpperCase(),
      path: route,
      pathParams: [...known].filter(([, v]) => v.kind === 'path').map(([k]) => k),
      queryParams: [...known].filter(([, v]) => v.kind === 'query').map(([k]) => k),
      bodyParams,
      bodyKey,
      fixed,
      hidden,
      // What the model sees, in order: path, query, body.
      inputs: exposed.map(([name, info]) => ({
        name,
        exportName: info.exportName,
        override: params[name] ?? null,
        description: info.description ?? null,
        required: info.required,
      })),
      annotations: {
        readOnlyHint: method === 'get',
        destructiveHint: method === 'get' ? false : entry.destructive,
        idempotentHint: ['get', 'put', 'patch'].includes(method) || entry.idempotent === true,
        openWorldHint: false,
      },
      inputShape: hasShape(shape.fields) ? shape : null,
      carry,
      links,
      response: {
        drop: entry.drop ?? [],
        keep,
        pick: entry.pick ?? {},
      },
      timeoutMs: entry.timeoutMs ?? defaults.timeoutMs ?? 30000,
    })
  }
  return result
}

const lit = (value) => JSON.stringify(value)

function emitInputSchema(tool) {
  const sources = new Set()
  // Every export that holds a parameter we might omit, not only those still exposed.
  const all = [
    ...(tool.pathParams.length ? [`${upperFirst(tool.operationId)}Params`] : []),
    ...(tool.queryParams.length ? [`${upperFirst(tool.operationId)}QueryParams`] : []),
    ...(tool.bodyParams?.length ? [`${upperFirst(tool.operationId)}Body`] : []),
  ]
  for (const e of all) sources.add(e)
  const spread = [...sources].map((e) => `...api.${e}.shape`).join(', ')
  const omitted = [...Object.keys(tool.fixed), ...tool.hidden]
    .map((k) => `${lit(k)}: true`)
    .join(', ')
  let expr = `z.object({ ${spread} })`
  if (omitted) expr += `.omit({ ${omitted} })`
  const extend = []
  for (const input of tool.inputs) {
    const o = input.override
    if (!o) continue
    const description = o.description ?? input.description
    if (o.int) {
      let schema = 'z.int()'
      if (o.int.min !== undefined) schema += `.min(${o.int.min})`
      if (o.int.max !== undefined) schema += `.max(${o.int.max})`
      if (o.int.default !== undefined) schema += `.default(${o.int.default})`
      else if (!input.required) schema += '.optional()'
      if (description) schema += `.describe(${lit(description)})`
      extend.push(`${lit(input.name)}: ${schema}`)
    } else if (o.description) {
      extend.push(
        `${lit(input.name)}: api.${input.exportName}.shape[${lit(input.name)}].describe(${lit(o.description)})`
      )
    }
  }
  if (extend.length) expr += `.extend({ ${extend.join(', ')} })`
  if (tool.inputShape) expr = `reshapeInput(${expr}, ${lit(tool.inputShape)})`
  return expr
}

export function emitTools(tools, contractVersion, defaultDrop = []) {
  const entries = tools.map((t) => {
    return `  {
    name: ${lit(t.name)},
    title: ${lit(t.title)},
    description: ${lit(t.description)},
    operationId: ${lit(t.operationId)},
    scope: ${lit(t.scope)},
    method: ${lit(t.method)},
    path: ${lit(t.path)},
    pathParams: ${lit(t.pathParams)},
    queryParams: ${lit(t.queryParams)},
    bodyParams: ${lit(t.bodyParams)},
    bodyKey: ${lit(t.bodyKey)},
    fixed: ${lit(t.fixed)},
    inputSchema: ${emitInputSchema(t)},
    annotations: ${lit(t.annotations)},
    carry: ${lit(t.carry)},
    links: ${lit(t.links)},
    response: { drop: [...DEFAULT_DROP${t.response.drop.map((d) => ', ' + lit(d)).join('')}], keep: ${lit(t.response.keep)}, pick: ${lit(t.response.pick)} },
    timeoutMs: ${t.timeoutMs},
  }`
  })
  return `// Generated by scripts/generate-mcp-tools.mjs from mcp/tools.yaml and contracts/openapi.json. Do not edit.
import * as z from 'zod'
import * as api from './zod.js'
import { reshapeInput } from '../tools/schema.js'
import type { ToolDefinition } from '../tools/types.js'

export const CONTRACT_VERSION = ${lit(contractVersion)}

// defaults.drop of tools.yaml: what a model never reads (geometries, thumbnails).
const DEFAULT_DROP = ${lit(defaultDrop)}

export const TOOLS: readonly ToolDefinition[] = [
${entries.join(',\n')},
]
`
}

async function main() {
  const mcpReq = createRequire(path.join(mcpDir, 'package.json'))
  const YAML = mcpReq('yaml')
  const prettier = mcpReq('prettier')
  const contract = JSON.parse(
    readFileSync(path.join(repoRoot, 'contracts', 'openapi.json'), 'utf8')
  )
  const spec = YAML.parse(readFileSync(path.join(mcpDir, 'tools.yaml'), 'utf8'))
  const routes = YAML.parse(readFileSync(path.join(repoRoot, 'contracts', 'routes.yaml'), 'utf8'))
  const tools = buildTools(contract, spec, routes)
  const config = JSON.parse(readFileSync(path.join(mcpDir, '.prettierrc'), 'utf8'))
  const format = (text) => prettier.format(text, { ...config, parser: 'typescript' })
  // Twice: prettier breaks some call chains otherwise when it reads its own output, and format.sh
  // passes over this file after us. CI compares what is written here with what is committed.
  const source = await format(
    await format(emitTools(tools, contract.info.version, spec.defaults?.drop ?? []))
  )
  const target = path.join(mcpDir, 'src', 'generated', 'tools.ts')
  const changed = writeIfChanged(target, source)
  console.log(
    `${path.relative(repoRoot, target)}: ${tools.length} tools${changed ? '' : ' (unchanged)'}`
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
