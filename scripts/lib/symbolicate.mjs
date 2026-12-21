// The pure half of scripts/symbolicate.mjs: reading a stack and following source maps. Tested by
// frontend/scripts/symbolicate.test.mjs.

/** `/assets/Page-AbC123x_.js:1:2345`, as Chrome, Firefox and Safari all write it. */
const FRAME = /\/assets\/([A-Za-z0-9_.-]+\.js):(\d+):(\d+)/

/** The commit an issue was reported from: its « Version » row. Null when it is no commit. */
export function versionOf(body) {
  return /^\| Version \| `?([0-9a-f]{7,40})`? \|/m.exec(body)?.[1] ?? null
}

/** The fenced block that follows « Pile d'appels », or the whole text when there is none. */
export function stackOf(body) {
  return /Pile d'appels<\/summary>\s*```\w*\n([\s\S]*?)\n```/.exec(body)?.[1] ?? body
}

/** One entry per line of the stack; `chunk` is null for a line that points at no chunk. */
export function parseStack(stack) {
  return stack.split(/\r?\n/).map((text) => {
    const m = FRAME.exec(text)
    return m
      ? { text, chunk: m[1], line: Number(m[2]), column: Number(m[3]) }
      : { text, chunk: null }
  })
}

/**
 * Follows a position (1-based) from map to map: the chunk's own, then the one a dependency ships
 * for its already minified file, without which a frame in MapLibre stops at `maplibre-gl.mjs:4`.
 *
 * `mapFor(file)` returns `{ map, resolve }` — a `node:module` SourceMap and a function turning one
 * of its sources into the next file — or null when the file has no map.
 */
export function resolvePosition(file, line, column, mapFor) {
  let position = null
  let next = { file, line, column }
  for (let depth = 0; depth < 4; depth++) {
    const found = mapFor(next.file)
    if (!found) break
    const entry = found.map.findEntry(next.line - 1, next.column - 1)
    if (entry.originalSource === undefined) break
    const index = found.map.payload.sources.indexOf(entry.originalSource)
    const content = found.map.payload.sourcesContent?.[index]
    position = {
      file: found.resolve(entry.originalSource),
      line: entry.originalLine + 1,
      column: entry.originalColumn + 1,
      code: content?.split('\n')[entry.originalLine]?.trim() ?? null,
    }
    next = position
  }
  return position
}

/** `…/node_modules/.pnpm/x@1_peers/node_modules/x/src/a.ts` → `x/src/a.ts`; ours, from `src/`. */
export function shortPath(file, root) {
  const marker = '/node_modules/'
  const at = file.lastIndexOf(marker)
  if (at !== -1) return file.slice(at + marker.length)
  return file.startsWith(`${root}/`) ? file.slice(root.length + 1) : file
}
