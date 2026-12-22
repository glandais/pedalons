/** Turns a refused API call into a short text for the model. Never echoes arguments or tokens. */

const HINTS: Record<string, string> = {
  NOT_FOUND: 'Check the slugs with the list tools (list_teams, list_publications, search_routes).',
  TEAM_NOT_FOUND: 'Check the team slug with list_teams.',
  FORBIDDEN: "The person's role in this team does not allow it.",
  VALIDATION: 'Fix the fields named in the details and call again.',
  RIDE_VERSION_CONFLICT:
    'The ride changed meanwhile: read it again with get_ride and send its version as expectedVersion.',
  TRIP_VERSION_CONFLICT:
    'The trip changed meanwhile: read it again with get_trip and send its version as expectedVersion.',
  ROUTE_PROPOSAL_CHANGED:
    'The proposal changed since it was shown: call generate_routes or retouch_route again with the same arguments and choose a new fingerprint.',
  PLANNER_QUOTA_REACHED:
    "The team's monthly route planner saves are spent (see resetsOn in details): tell the person; nothing was saved.",
  INCOMPATIBLE_VISIBILITY:
    'The visibility of this content does not fit the one of its route or team: align them.',
}

/** A write that may have reached the API: a retry could do it twice. */
export const UNKNOWN_WRITE =
  'The result is unknown: the change may have been made. ' +
  'Do not repeat the call before checking with the read tools (get_, list_, search_) whether it was.'

export interface ApiFailure {
  status: number
  code?: string
  details?: string
  retryAfter?: string | null
  /** Scope named by a 403 `WWW-Authenticate: Bearer error="insufficient_scope"`. */
  neededScope?: string
}

/** Parses the WWW-Authenticate challenge of a 403 and returns the scopes it asks for, if any. */
export function insufficientScope(header: string | null): string | undefined {
  if (!header || !/error="?insufficient_scope"?/.test(header)) return undefined
  return /scope="([^"]*)"/.exec(header)?.[1]
}

function summarise(details: unknown): string | undefined {
  if (!details || typeof details !== 'object') return undefined
  const d = details as Record<string, unknown>
  const parts: string[] = []
  if (Array.isArray(d.fieldErrors)) {
    for (const f of d.fieldErrors.slice(0, 10) as Array<Record<string, unknown>>) {
      parts.push(`${String(f.field ?? f.name ?? '?')}: ${String(f.message ?? f.code ?? 'invalid')}`)
    }
  }
  for (const key of ['limit', 'current', 'resetsOn']) {
    if (key in d && ['string', 'number'].includes(typeof d[key]))
      parts.push(`${key}=${String(d[key])}`)
  }
  return parts.length ? parts.join('; ') : undefined
}

export async function readFailure(response: Response): Promise<ApiFailure> {
  const failure: ApiFailure = {
    status: response.status,
    retryAfter: response.headers.get('retry-after'),
    neededScope: insufficientScope(response.headers.get('www-authenticate')),
  }
  try {
    const body = (await response.json()) as { code?: unknown; errorDetails?: unknown }
    if (typeof body.code === 'string' && /^[A-Z0-9_]{2,80}$/.test(body.code))
      failure.code = body.code
    failure.details = summarise(body.errorDetails)
  } catch {
    // not JSON: the status alone says it
  }
  return failure
}

export function describeFailure(f: ApiFailure, mode: 'stdio' | 'http' = 'stdio'): string {
  if (f.status === 401) {
    return mode === 'stdio'
      ? 'Pedalons refused the sign-in. Run `npx @glandais/pedalons-mcp login`.'
      : 'Pedalons access was revoked or expired. Reconnect Pedalons.'
  }
  if (f.status === 403 && f.neededScope) {
    const needed =
      f.neededScope
        .split(/\s+/)
        .filter((s) => !['openid', 'profile'].includes(s))
        .pop() ?? f.neededScope
    // Over HTTP the person has no command to run: the client holds the sign-in.
    if (mode === 'http')
      return `This call needs the "${needed}" scope. Reconnect Pedalons with that scope.`
    return `This call needs the "${needed}" scope. Run \`npx @glandais/pedalons-mcp login --scope ${needed}\`.`
  }
  if (f.status >= 500 || f.status === 0) {
    // A 503 with a code is a part of Pedalons that is down (the route generator), not the whole API.
    return f.code
      ? `Pedalons cannot do this right now: HTTP ${f.status} ${f.code}. Retry later.`
      : 'Pedalons is unreachable, retry later.'
  }
  const parts = [`Pedalons API refused the call: HTTP ${f.status}${f.code ? ` ${f.code}` : ''}.`]
  const hint =
    (f.code && HINTS[f.code]) ||
    (f.status === 400 && !f.code && !f.details
      ? 'The API could not read the request: check the shape and the types of the arguments against the tool schema.'
      : undefined)
  if (hint) parts.push(hint)
  if (f.details) parts.push(`Details: ${f.details}.`)
  if (
    f.status === 429 ||
    (f.code && f.code !== 'PLANNER_QUOTA_REACHED' && /RATE_LIMITED|QUOTA/.test(f.code))
  ) {
    parts.push(f.retryAfter ? `Retry after ${f.retryAfter} seconds.` : 'Retry later.')
  }
  return parts.join(' ')
}
