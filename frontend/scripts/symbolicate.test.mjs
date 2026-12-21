// @vitest-environment node
// scripts/symbolicate.mjs (docs/LEDGER_*.md ISSUE-1): what it reads in an issue, and how it follows
// source maps. The rebuild itself is not run here.
import { SourceMap } from 'node:module'
import { describe, expect, it } from 'vitest'
import {
  parseStack,
  resolvePosition,
  shortPath,
  stackOf,
  versionOf,
} from '../../scripts/lib/symbolicate.mjs'

const BODY = `| | |
|---|---|
| Plateforme | web |
| Version | 635f259 |

<details><summary>Pile d'appels</summary>

\`\`\`
Error: boom
    at O9.updateData (https://www.pedalons.fr/assets/map-vendor-gR1rw7Zf.js:890:35390)
\`\`\`
</details>

<details><summary>Journal (1 entrée)</summary>

\`\`\`
INFO /assets/other-AbCdEf12.js:1:1
\`\`\`
</details>`

describe('reading an issue', () => {
  it('takes the version and the stack alone, not the log', () => {
    expect(versionOf(BODY)).toBe('635f259')
    expect(stackOf(BODY).split('\n')).toHaveLength(2)
  })

  it('refuses a version that is no commit', () => {
    expect(versionOf('| Version | --upload-pack=x |')).toBeNull()
    expect(versionOf('| Version | 1.3.5 (139) |')).toBeNull()
  })

  it('reads Chrome, Firefox and host-less frames, and keeps the other lines', () => {
    const frames = parseStack(
      [
        'TypeError: x',
        '    at w (https://www.pedalons.fr/assets/RoutesMapView-D7rM7AOi.js:1:4717)',
        'getProgram@https://www.pedalons.fr/assets/map-vendor-DZL3DEwf.js:845:17159',
        '    at /assets/mantine-vendor-DGwQ-7oJ.js:1:40060',
        '    at Array.forEach (<anonymous>)',
      ].join('\n')
    )
    expect(frames.map((f) => f.chunk)).toEqual([
      null,
      'RoutesMapView-D7rM7AOi.js',
      'map-vendor-DZL3DEwf.js',
      'mantine-vendor-DGwQ-7oJ.js',
      null,
    ])
    expect(frames[2]).toMatchObject({ line: 845, column: 17159 })
  })

  it('never lets a chunk name leave the assets directory', () => {
    expect(parseStack('at /assets/../../secret.js:1:1')[0].chunk).toBeNull()
  })
})

describe('following source maps', () => {
  const map = (source, content, mappings) =>
    new SourceMap({ version: 3, sources: [source], sourcesContent: [content], names: [], mappings })

  // AAAA: 1:1 → 1:1. AACE: 1:1 → 2:3.
  const maps = {
    '/a/chunk.js': { map: map('lib.mjs', 'min', 'AAAA'), resolve: () => '/a/lib.mjs' },
    '/a/lib.mjs': { map: map('lib.ts', 'one\n  two()', 'AACE'), resolve: () => '/a/lib.ts' },
  }

  it('goes through the map a minified dependency ships', () => {
    expect(resolvePosition('/a/chunk.js', 1, 1, (f) => maps[f] ?? null)).toEqual({
      file: '/a/lib.ts',
      line: 2,
      column: 3,
      code: 'two()',
    })
  })

  it('stops at the chunk map when the dependency has none', () => {
    const only = (f) => (f === '/a/chunk.js' ? maps[f] : null)
    expect(resolvePosition('/a/chunk.js', 1, 1, only)).toMatchObject({ file: '/a/lib.mjs' })
    expect(resolvePosition('/a/none.js', 1, 1, only)).toBeNull()
  })
})

it('shortens paths to the package or to the frontend directory', () => {
  expect(shortPath('/t/node_modules/.pnpm/x@1/node_modules/x/src/a.ts', '/t')).toBe('x/src/a.ts')
  expect(shortPath('/t/src/a.ts', '/t')).toBe('src/a.ts')
})
