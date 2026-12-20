#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { CredentialStore } from './auth/store.js'
import { TokenManager } from './auth/tokens.js'
import { ConfigError, loadConfig, loadServeConfig } from './config.js'
import { startServer } from './http/serve.js'
import { createLogger } from './log.js'
import { createServer } from './server.js'
import { loadPedalonsSkills } from './skills.js'
import { allows, isLadderScope } from './tools/scopes.js'
import { VERSION } from './version.js'

const HELP = `pedalons-mcp ${VERSION}: MCP server for Pedalons

Usage:
  pedalons-mcp [--scope read|participate|content] [--url <url>]   stdio server (default)
  pedalons-mcp login [--scope read|participate|content]            sign in with the browser
  pedalons-mcp logout                                              revoke and forget the sign-in
  pedalons-mcp serve                                               stateless Streamable HTTP endpoint
  pedalons-mcp status                                              who is signed in, with which scope
  pedalons-mcp --version | --help

Environment: PEDALONS_URL (default https://www.pedalons.fr), PEDALONS_MCP_NO_BROWSER=1,
PEDALONS_MCP_NO_KEYRING=1, PEDALONS_MCP_CONFIG_DIR, MCP_MAX_RESULT_CHARS, MCP_LOG_LEVEL.
serve: PEDALONS_URL and PEDALONS_MCP_RESOURCE (required), PORT, HOST, MCP_CORS_ORIGINS,
MCP_MAX_BODY_BYTES, MCP_API_TIMEOUT_MS, PEDALONS_API_URL.
`

// stdout is the protocol channel in server mode: everything for people goes to stderr.
const say = (message: string) => process.stderr.write(message + '\n')

export async function main(argv: string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        scope: { type: 'string' },
        url: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    })
  } catch (error) {
    say(`${(error as Error).message}\n\n${HELP}`)
    return 2
  }
  const { values, positionals } = parsed
  if (values.help) return (say(HELP), 0)
  if (values.version) return (say(VERSION), 0)
  const command = positionals[0] ?? 'stdio'
  if (
    positionals.length > 1 ||
    !['stdio', 'serve', 'login', 'logout', 'status'].includes(command)
  ) {
    say(`Unknown command: ${positionals.join(' ')}\n\n${HELP}`)
    return 2
  }
  const scope = values.scope ?? 'read'
  if (!isLadderScope(scope)) {
    say('--scope must be read, participate or content')
    return 2
  }

  if (command === 'serve') {
    let serveConfig
    try {
      serveConfig = loadServeConfig(env, { url: values.url })
    } catch (error) {
      if (error instanceof ConfigError) return (say(error.message), 2)
      throw error
    }
    const serveLog = createLogger(serveConfig.logLevel, (line) => process.stdout.write(line + '\n'))
    const serving = await startServer(serveConfig, serveLog)
    serveLog.info('listening', { port: serving.port, resource: serveConfig.resource })
    const stop = () => void serving.close().then(() => process.exit(0))
    process.once('SIGTERM', stop)
    process.once('SIGINT', stop)
    return -1
  }

  let config
  try {
    config = loadConfig(env, { url: values.url })
  } catch (error) {
    if (error instanceof ConfigError) return (say(error.message), 2)
    throw error
  }
  const log = createLogger(config.logLevel)
  const store = new CredentialStore(config.configDir, { noKeyring: config.noKeyring })
  const tokens = new TokenManager({ config, store, log, defaultScope: scope })

  try {
    if (command === 'login') {
      const result = await tokens.login(scope)
      say(
        `Signed in to ${config.url} with scope "${result.scope}" (token in ${result.storage === 'keyring' ? 'the system keyring' : 'a 0600 file'}).`
      )
      return 0
    }
    if (command === 'logout') {
      say(
        (await tokens.logout())
          ? `Signed out of ${config.url}.`
          : `Nobody was signed in to ${config.url}.`
      )
      return 0
    }
    if (command === 'status') {
      const credential = await store.load(config.url)
      if (!credential) return (say(`Not signed in to ${config.url}.`), 1)
      const name = await tokens.userName()
      say(
        `Instance: ${config.url}\nScope: ${credential.scope}\nStorage: ${credential.storage}\nPerson: ${name ?? 'unknown'}`
      )
      return 0
    }
  } catch (error) {
    say(error instanceof Error ? error.message : 'Failed')
    return 1
  }

  // stdio server. The tools listed are those the stored scope covers (read when nobody is signed in).
  const stored = await tokens.storedScope()
  const granted = stored ?? 'read'
  if (values.scope && stored && !allows(stored, scope)) {
    say(
      `Signed in with "${stored}", but --scope ${scope} was asked: run \`pedalons-mcp login --scope ${scope}\`.`
    )
  }
  const skills = await loadPedalonsSkills()
  serveStdio(() =>
    createServer({
      grantedScope: granted,
      onScopeChange: (listener) => tokens.onScopeChange(listener),
      skills,
      invoke: {
        baseUrl: config.url,
        tokens,
        fetch: config.fetch,
        maxResultChars: config.maxResultChars,
        timeoutMsOverride: config.apiTimeoutMs,
        log,
        mode: 'stdio',
      },
    })
  )
  log.info('stdio-ready', { url: config.url, scope: granted })
  return -1 // the server keeps the process alive
}

const entry = process.argv[1]
  ? await import('node:fs').then((fs) => fs.realpathSync(process.argv[1]!))
  : ''
if (entry && import.meta.url === (await import('node:url')).pathToFileURL(entry).href) {
  main(process.argv.slice(2)).then((code) => {
    if (code >= 0) process.exit(code)
  })
}
