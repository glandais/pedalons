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
])
const PARAM_KEYS = new Set(['description', 'int'])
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

/** zod export names orval gives to an operation: GetRideParams, ListAllRoutesQueryParams, CreateRideBody. */
function upperFirst(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Turns the allow-list into the table. Pure: takes the parsed contract and the parsed tools.yaml and
 * returns plain data, or throws with a message that names the tool.
 */
export function buildTools(contract, spec) {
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
    const bodyKey = entry.bodyKey ?? null
    if (body) {
      const schema = deref(contract, body.content['application/json'].schema)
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
    }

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
      response: {
        drop: entry.drop ?? [],
        keep: entry.keep ?? null,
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
    response: { drop: [...DEFAULT_DROP${t.response.drop.map((d) => ', ' + lit(d)).join('')}], keep: ${lit(t.response.keep)} },
    timeoutMs: ${t.timeoutMs},
  }`
  })
  return `// Generated by scripts/generate-mcp-tools.mjs from mcp/tools.yaml and contracts/openapi.json. Do not edit.
import * as z from 'zod'
import * as api from './zod.js'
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
  const tools = buildTools(contract, spec)
  const config = JSON.parse(readFileSync(path.join(mcpDir, '.prettierrc'), 'utf8'))
  const source = await prettier.format(
    emitTools(tools, contract.info.version, spec.defaults?.drop ?? []),
    {
      ...config,
      parser: 'typescript',
    }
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
