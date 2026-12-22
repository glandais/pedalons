import { VERSION } from '../version.js'
import type { Logger } from '../log.js'
import { describeFailure, readFailure, UNKNOWN_WRITE } from './errors.js'
import { applyCarry } from './carry.js'
import { addLinks } from './links.js'
import { shape } from './prune.js'
import type { ToolDefinition, ToolScope } from './types.js'

/** What the invoker needs from the sign-in: a bearer token, and a fresh one after a 401. */
export interface TokenProvider {
  /** `needed`: the scope of the tool about to run; stdio asks the person for it when it is missing. */
  getAccessToken(needed?: ToolScope): Promise<string>
  /** Renews once after a 401; null when it cannot (the person has to sign in again). */
  refreshAfterUnauthorized(): Promise<string | null>
}

export interface InvokeContext {
  /** Where the API is reached: the internal address when the server runs beside it. */
  baseUrl: string
  /** The public website, for the webUrl of the answers; never the internal address. Default: baseUrl. */
  publicUrl?: string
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

const INSTANT_PARAMS = new Set(['from', 'to', 'updatedSince'])
const HAS_INSTANT = /T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/i

function expandPath(template: string, values: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => encodePathValue(name, values[name]))
}

export function buildUrl(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  baseUrl: string
): URL {
  const values = { ...args, ...tool.fixed }
  const url = new URL(baseUrl + expandPath(tool.path, values))
  for (const name of tool.queryParams) {
    const value = values[name]
    if (value === undefined || value === null) continue
    // The API reads these as instants and answers a bare 400 to a plain date.
    if (INSTANT_PARAMS.has(name) && !HAS_INSTANT.test(String(value)))
      throw new InvalidArgument(
        `${name} must be an instant with Z or an offset (2026-12-27T00:00:00Z), not a plain date.`
      )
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
  refuseInstants(body)
  withAssets(body)
  return JSON.stringify(body)
}

const NO_ASSETS = () => ({ images: [], attachments: [] })

/**
 * The API wants `media.assets` on every media object, and the model never writes it: a media with
 * none (a creation, a new stage) gets empty lists. What a read carried over is already there.
 * The arguments are copied, never changed: the carry must still see the assets as absent.
 */
function withAssets(body: Record<string, unknown>): void {
  const filled = (media: unknown): unknown => {
    if (!media || typeof media !== 'object' || Array.isArray(media)) return media
    const m = media as Record<string, unknown>
    return m.assets === undefined || m.assets === null ? { ...m, assets: NO_ASSETS() } : media
  }
  body.media = filled(body.media)
  if (body.media === undefined) delete body.media
  if (Array.isArray(body.stages)) {
    body.stages = body.stages.map((stage: unknown) =>
      stage && typeof stage === 'object'
        ? {
            ...(stage as Record<string, unknown>),
            media: filled((stage as Record<string, unknown>).media),
          }
        : stage
    )
  }
}

const WALL_TIME_KEYS = new Set(['dateTime', 'endDateTime', 'publishAt', 'dateTimes', 'time'])
const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i

/**
 * The API reads the dates of a body as wall times in the team's zone and answers a bare 400 to an
 * instant, while the read tools return instants (`2026-12-21T08:00:00Z` with a `timezone` beside):
 * sending back what was read is the natural mistake, so it is named here instead of by the API.
 */
function refuseInstants(value: unknown, key?: string): void {
  if (Array.isArray(value)) {
    for (const item of value) refuseInstants(item, key)
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) refuseInstants(v, k)
  } else if (
    typeof value === 'string' &&
    key &&
    WALL_TIME_KEYS.has(key) &&
    HAS_OFFSET.test(value)
  ) {
    const example = key === 'time' ? '09:00:00' : '2026-12-21T09:00:00'
    throw new InvalidArgument(
      `${key} must be a wall time in the team's zone, without Z or offset (${example}). ` +
        'The read tools return UTC instants with a timezone field: convert to that zone first.'
    )
  }
}

function headersFor(token: string, ctx: InvokeContext): Record<string, string> {
  return {
    ...ctx.headers,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'User-Agent': `pedalons-mcp/${VERSION}`,
  }
}

async function send(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  token: string,
  ctx: InvokeContext
): Promise<Response> {
  const body = buildBody(tool, args)
  const headers = headersFor(token, ctx)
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

/** The GET that says what the write would otherwise erase, with the same token, headers and timeout. */
async function sendRead(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  token: string,
  ctx: InvokeContext
): Promise<Response> {
  const carry = tool.carry!
  return ctx.fetch(new URL(ctx.baseUrl + expandPath(carry.path, args)), {
    method: 'GET',
    headers: headersFor(token, ctx),
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(ctx.timeoutMsOverride ?? tool.timeoutMs),
  })
}

/** One call, and one more with a renewed token when the first gets a 401. */
async function withRenewal(
  make: (token: string) => Promise<Response>,
  token: string,
  ctx: InvokeContext
): Promise<{ response: Response; token: string }> {
  let response = await make(token)
  if (response.status === 401) {
    const renewed = await ctx.tokens.refreshAfterUnauthorized()
    if (renewed) {
      token = renewed
      response = await make(token)
    }
  }
  return { response, token }
}

const fail = (text: string): ToolResult => ({ isError: true, text })

/** The tools that only propose: POSTs, but nothing is written, so a retry is harmless. */
const PROPOSALS = new Set(['generate_routes', 'retouch_route'])

export function writes(tool: ToolDefinition): boolean {
  return tool.method !== 'GET' && !PROPOSALS.has(tool.name)
}

/** The connection was never opened: nothing reached the API. */
const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'])

function neverSent(error: unknown): boolean {
  const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code
  return typeof code === 'string' && NOT_SENT.has(code)
}

async function refused(
  tool: ToolDefinition,
  response: Response,
  ctx: InvokeContext,
  sentWrite = false
) {
  const failure = await readFailure(response)
  ctx.log?.info('upstream-refused', {
    tool: tool.name,
    status: failure.status,
    errorCode: failure.code,
  })
  // Without a code, a gateway or a crash answered: the write may have been made before it.
  if (sentWrite && !failure.code && [500, 502, 504].includes(failure.status))
    return fail(UNKNOWN_WRITE)
  return fail(describeFailure(failure, ctx.mode))
}

async function readJson(response: Response): Promise<unknown | undefined> {
  try {
    const raw = await response.text()
    return raw === '' ? { ok: true } : JSON.parse(raw)
  } catch {
    return undefined
  }
}

function collectWebUrls(value: unknown, into: string[]): void {
  if (into.length >= 100) return
  if (Array.isArray(value)) for (const item of value) collectWebUrls(item, into)
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'webUrl' && typeof child === 'string') into.push(child)
      else collectWebUrls(child, into)
    }
  }
}

/** The answer of a write that is too large to show: the write is done, say so and give the pages. */
function writtenButLarge(length: number, shaped: unknown, ctx: InvokeContext): ToolResult {
  const webUrls: string[] = []
  collectWebUrls(shaped, webUrls)
  return {
    isError: false,
    text: JSON.stringify({
      ok: true,
      note:
        `The change was made: the answer (${length} characters, over the ${ctx.maxResultChars} limit) is not shown. ` +
        'Do not repeat the call. Read the result with the get_ tool if you need it.',
      webUrls,
    }),
  }
}

/** A 2xx says the write is done, whatever became of its body. */
function writtenButUnreadable(): ToolResult {
  return {
    isError: false,
    text: JSON.stringify({
      ok: true,
      note:
        'The change was made: the answer could not be read. ' +
        'Do not repeat the call. Read the result with the get_ tool if you need it.',
    }),
  }
}

export async function invokeTool(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  ctx: InvokeContext
): Promise<ToolResult> {
  try {
    // Before the token: asking for one may open the browser, not worth it for a call refused here.
    buildUrl(tool, args, ctx.baseUrl)
    buildBody(tool, args)
    if (tool.carry) expandPath(tool.carry.path, args)
  } catch (error) {
    if (error instanceof InvalidArgument) return fail(error.message)
    throw error
  }
  let token: string
  try {
    token = await ctx.tokens.getAccessToken(tool.scope)
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Not signed in to Pedalons.')
  }
  let sent = args
  if (tool.carry) {
    // What the call leaves out is not erased: it is read first, and a read that fails stops the write.
    let current: unknown
    try {
      const read = await withRenewal((t) => sendRead(tool, args, t, ctx), token, ctx)
      token = read.token
      ctx.log?.debug('upstream-read', { tool: tool.name, status: read.response.status })
      if (!read.response.ok) return await refused(tool, read.response, ctx)
      current = await readJson(read.response)
    } catch (error) {
      if (error instanceof InvalidArgument) return fail(error.message)
      ctx.log?.debug('upstream-error', {
        tool: tool.name,
        name: error instanceof Error ? error.name : 'unknown',
      })
      return fail('Pedalons is unreachable, retry later.')
    }
    if (current === undefined) return fail('Pedalons answered with something that is not JSON.')
    sent = applyCarry(tool.carry, args, current)
  }
  let response: Response
  try {
    ;({ response, token } = await withRenewal((t) => send(tool, sent, t, ctx), token, ctx))
  } catch (error) {
    if (error instanceof InvalidArgument) return fail(error.message)
    ctx.log?.debug('upstream-error', {
      tool: tool.name,
      name: error instanceof Error ? error.name : 'unknown',
    })
    return fail(
      writes(tool) && !neverSent(error) ? UNKNOWN_WRITE : 'Pedalons is unreachable, retry later.'
    )
  }
  ctx.log?.debug('upstream', { tool: tool.name, status: response.status })
  if (!response.ok) return await refused(tool, response, ctx, writes(tool))
  if (response.status === 204) return { isError: false, text: '{"ok":true}' }
  const json = await readJson(response)
  if (json === undefined) {
    if (writes(tool)) return writtenButUnreadable()
    return fail('Pedalons answered with something that is not JSON.')
  }
  addLinks(tool, json, args, ctx.publicUrl ?? ctx.baseUrl)
  const shaped = shape(json, tool.response)
  const text = JSON.stringify(shaped)
  if (text.length > ctx.maxResultChars) {
    // A write that went through must never read as a failure: a retry would do it twice.
    if (writes(tool)) return writtenButLarge(text.length, shaped, ctx)
    const webUrl = (json as { webUrl?: unknown } | null)?.webUrl
    return fail(
      `The answer is ${text.length} characters, over the ${ctx.maxResultChars} limit. ` +
        (tool.queryParams.includes('size')
          ? 'Ask for less: a smaller size, another page, or narrower filters.'
          : 'It is too large to read here: tell the person to open it on the website' +
            (typeof webUrl === 'string' ? `: ${webUrl}` : '.'))
    )
  }
  return { isError: false, text }
}
