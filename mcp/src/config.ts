import { homedir } from 'node:os'
import path from 'node:path'

export const DEFAULT_URL = 'https://www.pedalons.fr'
export const CLIENT_ID = 'pedalons:mcp'

export interface Config {
  /** The issuer: base URL of the main domain, without a trailing slash. */
  url: string
  /** Directory of credentials.json. */
  configDir: string
  noBrowser: boolean
  noKeyring: boolean
  maxResultChars: number
  apiTimeoutMs: number | null
  logLevel: 'error' | 'info' | 'debug'
  fetch: typeof fetch
}

export class ConfigError extends Error {}

/** `https://www.pedalons.fr/` and `https://www.pedalons.fr` are the same issuer; http only for a local stack. */
export function normalizeUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ConfigError(`PEDALONS_URL is not a URL: ${raw}`)
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new ConfigError('PEDALONS_URL must be https (http is accepted for localhost only)')
  }
  if (url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new ConfigError('PEDALONS_URL must be a bare origin, without path or query')
  }
  return url.origin
}

function positiveInt(
  name: string,
  raw: string | undefined,
  fallback: number | null
): number | null {
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value <= 0)
    throw new ConfigError(`${name} must be a positive integer`)
  return value
}

export function defaultConfigDir(env: NodeJS.ProcessEnv, platform = process.platform): string {
  if (env.PEDALONS_MCP_CONFIG_DIR) return env.PEDALONS_MCP_CONFIG_DIR
  if (platform === 'win32') {
    return path.join(env.APPDATA ?? path.join(homedir(), 'AppData', 'Roaming'), 'pedalons-mcp')
  }
  if (platform === 'darwin') {
    return path.join(homedir(), 'Library', 'Application Support', 'pedalons-mcp')
  }
  return path.join(env.XDG_CONFIG_HOME ?? path.join(homedir(), '.config'), 'pedalons-mcp')
}

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  overrides: { url?: string; fetch?: typeof fetch } = {}
): Config {
  const level = env.MCP_LOG_LEVEL ?? 'info'
  if (!['error', 'info', 'debug'].includes(level))
    throw new ConfigError('MCP_LOG_LEVEL must be error, info or debug')
  return {
    url: normalizeUrl(overrides.url ?? env.PEDALONS_URL ?? DEFAULT_URL),
    configDir: defaultConfigDir(env),
    noBrowser: env.PEDALONS_MCP_NO_BROWSER === '1',
    noKeyring: env.PEDALONS_MCP_NO_KEYRING === '1',
    maxResultChars: positiveInt('MCP_MAX_RESULT_CHARS', env.MCP_MAX_RESULT_CHARS, 60_000) as number,
    apiTimeoutMs: positiveInt('MCP_API_TIMEOUT_MS', env.MCP_API_TIMEOUT_MS, null),
    logLevel: level as Config['logLevel'],
    fetch: overrides.fetch ?? globalThis.fetch,
  }
}

export interface ServeConfig extends Config {
  /** The protected resource identifier, `https://mcp.pedalons.fr/mcp`: the `aud` a token must carry. */
  resource: string
  port: number
  host: string
  /** `*` or an allow-list of origins. */
  corsOrigins: '*' | string[]
  maxBodyBytes: number
  /** Base URL the API is called on (internal address); the issuer when unset. */
  apiUrl: string
  /** The top of the ladder the 401 challenge asks for: `read` unless MCP_CHALLENGE_SCOPE says more. */
  challengeScope: 'read' | 'participate' | 'content'
}

/** The resource identifier: an absolute URL without query or fragment, https (http for localhost). */
export function normalizeResource(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ConfigError(`PEDALONS_MCP_RESOURCE is not a URL: ${raw}`)
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new ConfigError(
      'PEDALONS_MCP_RESOURCE must be https (http is accepted for localhost only)'
    )
  }
  if (url.search || url.hash) {
    throw new ConfigError('PEDALONS_MCP_RESOURCE must have no query or fragment')
  }
  // Kept to the byte: it is compared as a string with the audience of the tokens.
  return raw
}

/**
 * The internal address of the API, on the stack's own network (`http://backend:8080`): plain http to
 * any host is accepted there, unlike PEDALONS_URL, because the operator names a neighbour container
 * and the public name still travels in X-Forwarded-Host. A bare origin all the same.
 */
export function normalizeApiUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ConfigError(`PEDALONS_API_URL is not a URL: ${raw}`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new ConfigError('PEDALONS_API_URL must be http or https')
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== '/' && url.pathname !== '')
  )
    throw new ConfigError(
      'PEDALONS_API_URL must be a bare origin, without credentials, path or query'
    )
  return url.origin
}

/** Configuration of `pedalons-mcp serve`: the stdio one, plus what a public endpoint needs. */
export function loadServeConfig(
  env: NodeJS.ProcessEnv = process.env,
  overrides: { url?: string; fetch?: typeof fetch } = {}
): ServeConfig {
  const base = loadConfig(env, overrides)
  if (!overrides.url && !env.PEDALONS_URL) throw new ConfigError('PEDALONS_URL is required')
  if (!env.PEDALONS_MCP_RESOURCE) throw new ConfigError('PEDALONS_MCP_RESOURCE is required')
  const origins = env.MCP_CORS_ORIGINS?.trim()
  return {
    ...base,
    resource: normalizeResource(env.PEDALONS_MCP_RESOURCE),
    port: (() => {
      const raw = env.PORT
      if (raw === undefined || raw === '') return 8080
      const value = Number(raw)
      if (!Number.isInteger(value) || value < 0 || value > 65535)
        throw new ConfigError('PORT must be a port number')
      return value
    })(),
    host: env.HOST || '0.0.0.0',
    corsOrigins:
      !origins || origins === '*'
        ? '*'
        : origins
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean),
    maxBodyBytes: positiveInt('MCP_MAX_BODY_BYTES', env.MCP_MAX_BODY_BYTES, 1_048_576) as number,
    apiUrl: env.PEDALONS_API_URL ? normalizeApiUrl(env.PEDALONS_API_URL) : base.url,
    challengeScope: (() => {
      const raw = env.MCP_CHALLENGE_SCOPE || 'read'
      if (raw !== 'read' && raw !== 'participate' && raw !== 'content')
        throw new ConfigError('MCP_CHALLENGE_SCOPE must be read, participate or content')
      return raw
    })(),
  }
}
