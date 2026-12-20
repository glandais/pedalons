/** WWW-Authenticate challenges and the 401 response of the endpoint (RFC 6750, RFC 9728). */

import { LADDER } from '../tools/scopes.js'
import type { ToolScope } from '../tools/types.js'

/**
 * The scopes the 401 challenge names, which a client asks on its first authorization: the identity
 * ones and the ladder up to `top`. `read` is least privilege, and counts on the client stepping up
 * on a 403 insufficient_scope; a client that cannot (ChatGPT, seen on 2026-12-20: it reports an
 * expired connection and fails to reconnect) needs the whole ladder asked at once, MCP_CHALLENGE_SCOPE.
 */
export function challengeScopes(top: ToolScope): string[] {
  return ['openid', 'profile', ...LADDER.slice(0, LADDER.indexOf(top) + 1)]
}

/** `https://mcp.pedalons.fr/mcp` -> `https://mcp.pedalons.fr/.well-known/oauth-protected-resource/mcp` (RFC 9728 §3.1). */
export function resourceMetadataUrl(resource: string): string {
  const url = new URL(resource)
  const suffix = url.pathname === '/' ? '' : url.pathname
  return `${url.origin}/.well-known/oauth-protected-resource${suffix}`
}

export interface ChallengeParams {
  error?: 'invalid_token' | 'insufficient_scope'
  description?: string
  resourceMetadata: string
  scope?: readonly string[]
}

/** Values are ours (constants), never a client string: no quote can reach them. */
export function wwwAuthenticate(params: ChallengeParams): string {
  const parts: string[] = []
  if (params.error) parts.push(`error="${params.error}"`)
  if (params.description) parts.push(`error_description="${params.description}"`)
  parts.push(`resource_metadata="${params.resourceMetadata}"`)
  if (params.scope?.length) parts.push(`scope="${params.scope.join(' ')}"`)
  return `Bearer ${parts.join(', ')}`
}

/** 401: no token (no `error`, RFC 6750 §3.1) or a refused one. */
export function unauthorized(
  resourceMetadata: string,
  scope: readonly string[],
  description?: string
): Response {
  const header = wwwAuthenticate({
    error: description ? 'invalid_token' : undefined,
    description,
    resourceMetadata,
    scope,
  })
  return Response.json(
    description
      ? { error: 'invalid_token', error_description: description }
      : { error: 'invalid_request', error_description: 'Authorization required' },
    { status: 401, headers: { 'WWW-Authenticate': header, 'Cache-Control': 'no-store' } }
  )
}
