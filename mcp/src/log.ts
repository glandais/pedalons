/**
 * One JSON line per event, on stderr: stdout belongs to the MCP protocol in stdio mode.
 * Never a token, never a tool argument, never a response body.
 */
const levels = { error: 0, info: 1, debug: 2 } as const
type Level = keyof typeof levels

export interface Logger {
  error(event: string, fields?: Record<string, unknown>): void
  info(event: string, fields?: Record<string, unknown>): void
  debug(event: string, fields?: Record<string, unknown>): void
}

export function createLogger(
  level: Level = 'info',
  write: (line: string) => void = (line) => process.stderr.write(line + '\n')
): Logger {
  const emit =
    (at: Level) =>
    (event: string, fields: Record<string, unknown> = {}) => {
      if (levels[at] > levels[level]) return
      write(JSON.stringify({ ts: new Date().toISOString(), level: at, event, ...fields }))
    }
  return { error: emit('error'), info: emit('info'), debug: emit('debug') }
}

export const silentLogger: Logger = { error() {}, info() {}, debug() {} }
