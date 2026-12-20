import { VERSION } from '../version.js'
import type { Logger } from '../log.js'
import { describeFailure, readFailure } from './errors.js'
import { shape } from './prune.js'
import type { ToolDefinition } from './types.js'

/** What the invoker needs from the sign-in: a bearer token, and a fresh one after a 401. */
export interface TokenProvider {
  getAccessToken(): Promise<string>
  /** Renews once after a 401; null when it cannot (the person has to sign in again). */
  refreshAfterUnauthorized(): Promise<string | null>
}

export interface InvokeContext {
  baseUrl: string
  tokens: TokenProvider
  fetch: typeof fetch
  maxResultChars: number
  timeoutMsOverride?: number | null
  log?: Logger
  mode?: 'stdio' | 'http'
  /** Added to every API request (Host and X-Forwarded-Host when the API is reached by an internal address). */
  headers?: Record<string, string>
}

export interface ToolResult {
  isError: boolean
  text: string
}

export class InvalidArgument extends Error {}

/** A path value goes through encodeURIComponent; `.` and `..` would be resolved by URL, so they are refused. */
export function encodePathValue(name: string, value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number')
    throw new InvalidArgument(`${name} must be a string`)
  const text = String(value)
  if (text === '' || text === '.' || text === '..')
    throw new InvalidArgument(`${name} is not a valid identifier`)
  return encodeURIComponent(text)
}

export function buildUrl(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  baseUrl: string
): URL {
  const values = { ...args, ...tool.fixed }
  const path = tool.path.replace(/\{(\w+)\}/g, (_, name: string) =>
    encodePathValue(name, values[name])
  )
  const url = new URL(baseUrl + path)
  for (const name of tool.queryParams) {
    const value = values[name]
    if (value === undefined || value === null) continue
    for (const item of Array.isArray(value) ? value : [value])
      url.searchParams.append(name, String(item))
  }
  return url
}

export function buildBody(tool: ToolDefinition, args: Record<string, unknown>): string | undefined {
  if (tool.bodyParams === null) return undefined
  const values = { ...args, ...tool.fixed }
  if (tool.bodyKey) return JSON.stringify(values[tool.bodyKey])
  const body: Record<string, unknown> = {}
  for (const name of tool.bodyParams) if (values[name] !== undefined) body[name] = values[name]
  return JSON.stringify(body)
}

async function send(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  token: string,
  ctx: InvokeContext
): Promise<Response> {
  const body = buildBody(tool, args)
  const headers: Record<string, string> = {
    ...ctx.headers,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'User-Agent': `pedalons-mcp/${VERSION}`,
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return ctx.fetch(buildUrl(tool, args, ctx.baseUrl), {
    method: tool.method,
    headers,
    body,
    // The token never follows a redirect.
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(ctx.timeoutMsOverride ?? tool.timeoutMs),
  })
}

const fail = (text: string): ToolResult => ({ isError: true, text })

export async function invokeTool(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  ctx: InvokeContext
): Promise<ToolResult> {
  let token: string
  try {
    token = await ctx.tokens.getAccessToken()
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Not signed in to Pedalons.')
  }
  let response: Response
  try {
    response = await send(tool, args, token, ctx)
    if (response.status === 401) {
      const renewed = await ctx.tokens.refreshAfterUnauthorized()
      if (renewed) response = await send(tool, args, renewed, ctx)
    }
  } catch (error) {
    if (error instanceof InvalidArgument) return fail(error.message)
    ctx.log?.debug('upstream-error', {
      tool: tool.name,
      name: error instanceof Error ? error.name : 'unknown',
    })
    return fail('Pedalons is unreachable, retry later.')
  }
  ctx.log?.debug('upstream', { tool: tool.name, status: response.status })
  if (!response.ok) {
    const failure = await readFailure(response)
    ctx.log?.info('upstream-refused', {
      tool: tool.name,
      status: failure.status,
      errorCode: failure.code,
    })
    return fail(describeFailure(failure, ctx.mode))
  }
  if (response.status === 204) return { isError: false, text: '{"ok":true}' }
  let json: unknown
  try {
    const raw = await response.text()
    json = raw === '' ? { ok: true } : JSON.parse(raw)
  } catch {
    return fail('Pedalons answered with something that is not JSON.')
  }
  const text = JSON.stringify(shape(json, tool.response))
  if (text.length > ctx.maxResultChars) {
    return fail(
      `The answer is ${text.length} characters, over the ${ctx.maxResultChars} limit. ` +
        'Ask for less: a smaller size, another page, or narrower filters.'
    )
  }
  return { isError: false, text }
}
