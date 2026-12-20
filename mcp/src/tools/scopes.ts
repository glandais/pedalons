import type { ToolScope } from './types.js'

/** The ladder the authorization server closes upwards: asking for `content` grants all three. */
export const LADDER: readonly ToolScope[] = ['read', 'participate', 'content']

/** The ladder scopes a granted scope string holds, closed upwards from its highest rung. */
export function closure(granted: string | readonly string[]): ToolScope[] {
  const list = typeof granted === 'string' ? granted.split(/\s+/) : granted
  let top = -1
  for (const scope of list) {
    const rung = LADDER.indexOf(scope as ToolScope)
    if (rung > top) top = rung
  }
  return LADDER.slice(0, top + 1)
}

export function allows(granted: string | readonly string[], needed: ToolScope): boolean {
  return closure(granted).includes(needed)
}

export function isLadderScope(value: string): value is ToolScope {
  return (LADDER as readonly string[]).includes(value)
}

/**
 * The challenge of a tool the token does not cover: the complete scope set to ask (identity
 * scopes plus the ladder up to the tool's), for clients that do not unite scopes themselves.
 * Undefined when there is no verified token (stdio) or the token already covers the tool.
 */
export function challengeFor(
  needed: ToolScope,
  tokenScopes: readonly string[] | undefined
): { scopes: [string, ...string[]]; errorDescription: string } | undefined {
  if (!tokenScopes || allows(tokenScopes, needed)) return undefined
  return {
    scopes: ['openid', 'profile', ...LADDER.slice(0, LADDER.indexOf(needed) + 1)],
    errorDescription: `This tool needs the ${needed} scope`,
  }
}
