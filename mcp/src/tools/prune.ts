/**
 * Prunes and projects an API response, from paths declared in tools.yaml.
 * Paths: `a.b`, `a[].b` (a is an array), `**.b` (key b at any depth). `keep` goes first, `drop` after.
 */
type Json = unknown
type Obj = Record<string, unknown>

const isObj = (value: Json): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

interface Segment {
  key: string
  array: boolean
}

function parse(path: string): Segment[] {
  return path.split('.').map((raw) => {
    if (raw === '**') return { key: '**', array: false }
    const array = raw.endsWith('[]')
    return { key: array ? raw.slice(0, -2) : raw, array }
  })
}

function dropAt(node: Json, segments: Segment[]): void {
  if (segments.length === 0 || node === null || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) dropAt(item, segments)
    return
  }
  const [head, ...rest] = segments as [Segment, ...Segment[]]
  const obj = node as Obj
  if (head.key === '**') {
    dropAt(obj, rest)
    for (const child of Object.values(obj)) dropAt(child, segments)
    return
  }
  if (!(head.key in obj)) return
  if (rest.length === 0) {
    delete obj[head.key]
    return
  }
  dropAt(obj[head.key], rest)
}

export function drop<T extends Json>(value: T, paths: readonly string[]): T {
  const copy = structuredClone(value)
  for (const path of paths) dropAt(copy, parse(path))
  return copy
}

interface Trie {
  leaf: boolean
  children: Map<string, Trie>
}

export function project<T extends Json>(value: T, paths: readonly string[]): Json {
  const root: Trie = { leaf: false, children: new Map() }
  for (const path of paths) {
    let at = root
    for (const segment of parse(path)) {
      if (segment.key === '**') throw new Error('"**" is not allowed in keep')
      let next = at.children.get(segment.key)
      if (!next) at.children.set(segment.key, (next = { leaf: false, children: new Map() }))
      at = next
    }
    at.leaf = true
  }
  const walk = (node: Json, trie: Trie): Json => {
    if (trie.leaf) return node
    if (Array.isArray(node)) return node.map((item) => walk(item, trie))
    if (!isObj(node)) return node
    const out: Obj = {}
    for (const [key, child] of trie.children) {
      if (key in node) out[key] = walk(node[key], child)
    }
    return out
  }
  return walk(value, root)
}

export function shape(
  value: Json,
  response: { drop: readonly string[]; keep: readonly string[] | null }
): Json {
  const kept = response.keep ? project(value, response.keep) : value
  return drop(kept, response.drop)
}
