import type { LinkSpec, ToolDefinition } from './types.js'

type Obj = Record<string, unknown>

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The objects at a path of prune.ts (`publications[]`, `rides[]`, ``: the root). */
function objectsAt(root: unknown, at: string): Obj[] {
  let nodes: unknown[] = [root]
  for (const raw of at === '' ? [] : at.split('.')) {
    const key = raw.endsWith('[]') ? raw.slice(0, -2) : raw
    nodes = nodes.flatMap((n) => {
      const child = isObj(n) ? n[key] : undefined
      return Array.isArray(child) ? child : [child]
    })
  }
  return nodes.filter(isObj)
}

function link(spec: LinkSpec, object: Obj, args: Record<string, unknown>, base: string) {
  const kind = spec.kinds[spec.by === null ? '' : String(object[spec.by])]
  if (!kind) return undefined
  const slug = object[spec.slug ?? 'slug']
  if (typeof slug !== 'string' || slug === '') return undefined
  const team = spec.team ? object[spec.team] : isObj(object.team) ? object.team.slug : undefined
  const teamSlug = kind.own ? slug : (team ?? args.teamSlug)
  if (typeof teamSlug !== 'string' || teamSlug === '') return undefined
  const path = kind.template
    .replace('{teamSlug}', encodeURIComponent(teamSlug))
    .replace('{slug}', encodeURIComponent(slug))
  return base + path
}

/**
 * Writes `webUrl`, the address of the page on the public website, on the objects the tool names.
 * It runs on the raw answer, before the projection, so that `team.slug` is still there.
 */
export function addLinks(
  tool: ToolDefinition,
  answer: unknown,
  args: Record<string, unknown>,
  publicUrl: string
): void {
  const base = publicUrl.replace(/\/+$/, '')
  for (const spec of tool.links) {
    for (const object of objectsAt(answer, spec.at)) {
      const url = link(spec, object, args, base)
      if (url) object.webUrl = url
    }
  }
}
