import { createMcpHandler, type McpHttpHandler } from '@modelcontextprotocol/server'
import type { ServeConfig } from '../config.js'
import { ICON_FILES } from '../icons.js'
import type { Logger } from '../log.js'
import { createServer } from '../server.js'
import type { SkillCatalog } from '../skills.js'
import type { ToolDefinition } from '../tools/types.js'
import { challengeScopes, unauthorized } from './challenge.js'
import { TokenRefused, TokenVerifier, VerifierUnavailable } from './verifier.js'

export interface App {
  fetch: (request: Request) => Promise<Response>
  close: () => Promise<void>
  /** Ends the streams a client holds open (subscriptions/listen), never a call under way. */
  endStreams: () => void
  verifier: TokenVerifier
}

const ALLOW_HEADERS =
  'Authorization, Content-Type, Accept, Mcp-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID'

/** What a request line of the journal carries besides method, path, status and duration. */
interface RequestStats {
  mcpMethod?: string
  tool?: string
  upstreamStatus?: number
  errorCode?: string
  era?: string
  client_id?: string
}

/** Reads a body up to a limit; null when it is longer (the caller answers 413). */
async function readBounded(request: Request, limit: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array()
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > limit) return null
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = request.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

function describeBody(bytes: Uint8Array): { mcpMethod?: string; tool?: string } {
  try {
    const message = JSON.parse(new TextDecoder().decode(bytes)) as {
      method?: unknown
      params?: { name?: unknown }
    }
    const method = typeof message.method === 'string' ? message.method.slice(0, 64) : undefined
    const name = message.params?.name
    return {
      mcpMethod: method,
      tool: method === 'tools/call' && typeof name === 'string' ? name.slice(0, 64) : undefined,
    }
  } catch {
    return {}
  }
}

export function createApp(
  config: ServeConfig,
  log: Logger,
  verifier: TokenVerifier,
  tools?: readonly ToolDefinition[],
  skills?: SkillCatalog
): App {
  const resource = new URL(config.resource)
  const mcpPath = resource.pathname
  const metadataUrl = verifier.metadataUrl
  const metadataPaths = new Set([
    '/.well-known/oauth-protected-resource',
    new URL(metadataUrl).pathname,
  ])
  const firstScopes = challengeScopes(config.challengeScope)
  const prm = JSON.stringify({
    resource: config.resource,
    authorization_servers: [config.url],
    scopes_supported: ['openid', 'profile', 'read', 'participate', 'content'],
    bearer_methods_supported: ['header'],
    resource_name: 'Pedalons',
    resource_documentation: `${config.url}/aide`,
  })
  const internalHeaders: Record<string, string> =
    config.apiUrl === config.url
      ? {}
      : { Host: new URL(config.url).host, 'X-Forwarded-Host': new URL(config.url).host }

  // The SDK only ends these streams in close(), which also cuts the calls under way.
  const stopping = new AbortController()

  // The per-request stats are reached by the tool through this logger wrapper, never the arguments.
  const mcp: McpHttpHandler = createMcpHandler(
    ({ era, authInfo }) => {
      const stats = (authInfo?.extra?.stats ?? {}) as RequestStats
      stats.era = era
      const tracked: Logger = {
        ...log,
        info(event, fields) {
          if (event === 'upstream-refused') {
            stats.upstreamStatus = fields?.status as number | undefined
            stats.errorCode = fields?.errorCode as string | undefined
          }
          log.info(event, fields)
        },
      }
      const token = authInfo!.token
      return createServer({
        tools,
        skills,
        invoke: {
          baseUrl: config.apiUrl,
          publicUrl: config.url,
          tokens: {
            getAccessToken: async () => token,
            // A 401 from the API cannot become a 401 of ours (the response is under way): the
            // tool says the access was revoked.
            refreshAfterUnauthorized: async () => null,
          },
          fetch: config.fetch,
          maxResultChars: config.maxResultChars,
          timeoutMsOverride: config.apiTimeoutMs,
          log: tracked,
          mode: 'http',
          headers: internalHeaders,
        },
      })
    },
    {
      legacy: 'stateless',
      maxRequestBodySize: config.maxBodyBytes,
      onerror: (error) => log.error('mcp-error', { message: error.message.slice(0, 200) }),
    }
  )

  const cors = (request: Request, response: Response): Response => {
    const origin = request.headers.get('origin')
    const headers = new Headers(response.headers)
    if (config.corsOrigins === '*') {
      headers.set('Access-Control-Allow-Origin', '*')
    } else if (origin && config.corsOrigins.includes(origin)) {
      headers.set('Access-Control-Allow-Origin', origin)
      headers.append('Vary', 'Origin')
    }
    headers.set('Access-Control-Expose-Headers', 'WWW-Authenticate')
    return new Response(response.body, { status: response.status, headers })
  }

  async function route(request: Request, stats: RequestStats): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': ALLOW_HEADERS,
          'Access-Control-Max-Age': '600',
        },
      })
    }
    if (path === '/healthz' && request.method === 'GET') return Response.json({ status: 'ok' })
    if (metadataPaths.has(path) && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(prm, {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3600',
        },
      })
    }
    const icon = ICON_FILES.get(path)
    if (icon && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(icon.body, {
        headers: { 'Content-Type': icon.type, 'Cache-Control': 'public, max-age=86400' },
      })
    }
    if (path !== mcpPath) return Response.json({ error: 'not_found' }, { status: 404 })
    if (request.method !== 'POST') {
      return Response.json(
        { error: 'method_not_allowed' },
        { status: 405, headers: { Allow: 'POST, OPTIONS' } }
      )
    }

    const header = request.headers.get('authorization')
    const match = header ? /^Bearer\s+(\S+)$/i.exec(header) : null
    if (!match)
      return unauthorized(metadataUrl, firstScopes, header ? 'Expected a Bearer token' : undefined)
    let authInfo
    try {
      authInfo = await verifier.verify(match[1]!)
    } catch (error) {
      if (error instanceof TokenRefused)
        return unauthorized(metadataUrl, firstScopes, error.message)
      if (error instanceof VerifierUnavailable) {
        log.error('verifier-unavailable', { message: error.message })
        return Response.json(
          { error: 'temporarily_unavailable' },
          { status: 503, headers: { 'Retry-After': '5' } }
        )
      }
      throw error
    }
    stats.client_id = authInfo.clientId
    authInfo.extra = { stats }

    const body = await readBounded(request, config.maxBodyBytes)
    if (body === null) return Response.json({ error: 'payload_too_large' }, { status: 413 })
    Object.assign(stats, describeBody(body))
    const forwarded = new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body: body as BodyInit,
      signal: stats.mcpMethod === 'subscriptions/listen' ? stopping.signal : undefined,
    })
    return mcp.fetch(forwarded, { authInfo })
  }

  return {
    verifier,
    close: () => mcp.close(),
    endStreams: () => stopping.abort(),
    async fetch(request) {
      const started = Date.now()
      const stats: RequestStats = {}
      let response: Response
      try {
        response = await route(request, stats)
      } catch (error) {
        log.error('request-failed', {
          message: error instanceof Error ? error.message.slice(0, 200) : 'unknown',
        })
        response = Response.json({ error: 'server_error' }, { status: 500 })
      }
      const path = new URL(request.url).pathname
      if (path !== '/healthz') {
        log.info('request', {
          method: request.method,
          path,
          status: response.status,
          ms: Date.now() - started,
          ...stats,
        })
      }
      return cors(request, response)
    },
  }
}
