import { execFileSync } from 'node:child_process'

/**
 * SQL straight into the e2e stack's postgres, for what no endpoint can set up: the weather cache
 * (support/weather.ts), which the backend fills from a provider the stack cannot reach on purpose
 * and only ever reads on a request. Never used to read what a test asserts on — the page and the
 * REST API are the witnesses.
 *
 * `E2E_POSTGRES_CONTAINER` overrides the container's name (`tribly-e2e-postgres`).
 */
const container = process.env.E2E_POSTGRES_CONTAINER ?? 'tribly-e2e-postgres'

/** Runs `sql` (one or several statements, one transaction) and returns what psql printed, unaligned. */
export function psql(sql: string): string {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'psql',
      '-U',
      'pedalons',
      '-d',
      'pedalons',
      '-X',
      '-q',
      '-A',
      '-t',
      '-v',
      'ON_ERROR_STOP=1',
      '--single-transaction',
    ],
    { input: sql, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  ).trim()
}

/** A SQL string literal. */
export const quote = (value: string) => `'${value.replace(/'/g, "''")}'`
