import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// mcp/LICENSE is the copy that ships in the npm archive and the image (the Docker context is mcp/):
// it must stay byte for byte the root LICENSE (PolyForm requires the text and the Required Notice).
describe('LICENSE', () => {
  it('is the root LICENSE, and the package ships it', () => {
    const root = readFileSync(new URL('../../LICENSE', import.meta.url), 'utf8')
    expect(readFileSync(new URL('../LICENSE', import.meta.url), 'utf8')).toBe(root)
    expect(root).toContain('Required Notice: Copyright')
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(pkg.files).toContain('LICENSE')
  })
})
