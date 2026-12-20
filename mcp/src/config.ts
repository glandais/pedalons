import { homedir } from 'node:os'
import path from 'node:path'

export const DEFAULT_URL = 'https://pedalons.fr'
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

/** `https://pedalons.fr/` and `https://pedalons.fr` are the same issuer; http only for a local stack. */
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
