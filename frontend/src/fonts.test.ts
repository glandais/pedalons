// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Inter served by the site (src/fonts.css, docs/LEDGER_*.md WEB-170). A renamed file or a preload
 * out of step with fonts.css fails silently in the browser — the font is downloaded twice, or not
 * preloaded — so the three are checked together here.
 */
const root = process.cwd()
const template = fs.readFileSync(path.resolve(root, 'index.html'), 'utf8')
const fontsCss = fs.readFileSync(path.resolve(root, 'src/fonts.css'), 'utf8')

const fontPreloads = [...template.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/g)]
  .map((m) => m[0])
  .filter((tag) => /\bas="font"/.test(tag) || /\.woff2"/.test(tag))

const faces = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1])

const prop = (face: string, name: string) =>
  new RegExp(`(?:^|[\\s;])${name}:\\s*([^;]+);`).exec(face)?.[1].trim()

const urlOf = (face: string) => /url\('([^']+)'\)/.exec(face)?.[1]

describe('Inter font files', () => {
  it('declares the latin and latin-ext faces, roman and italic', () => {
    expect(faces).toHaveLength(4)
    const styles = faces.map((face) => `${prop(face, 'font-style')} ${urlOf(face)}`).sort()
    expect(styles).toEqual([
      'italic ./assets/fonts/inter/inter-latin-ext-wght-italic.woff2',
      'italic ./assets/fonts/inter/inter-latin-wght-italic.woff2',
      'normal ./assets/fonts/inter/inter-latin-ext-wght-normal.woff2',
      'normal ./assets/fonts/inter/inter-latin-wght-normal.woff2',
    ])
  })

  it.each(faces.map((face) => [urlOf(face), face]))(
    '%s is an Inter face, swapped, ranged',
    (_url, face) => {
      expect(prop(face, 'font-family')).toBe('Inter')
      expect(prop(face, 'font-display')).toBe('swap')
      expect(prop(face, 'font-weight')).toBe('100 900')
      expect(prop(face, 'unicode-range')).toMatch(/^U\+/)
      expect(face).not.toMatch(/local\(/)
    }
  )

  it.each(faces.map((face) => [urlOf(face)]))('%s exists on disk', (url) => {
    expect(url).toBeDefined()
    expect(fs.existsSync(path.resolve(root, 'src', url!))).toBe(true)
  })

  it('preloads exactly one font, the latin roman face, with crossorigin', () => {
    expect(fontPreloads).toHaveLength(1)
    const [tag] = fontPreloads
    expect(tag).toMatch(/\bas="font"/)
    expect(tag).toMatch(/\btype="font\/woff2"/)
    expect(tag).toMatch(/\scrossorigin[\s/>]/)

    const href = /\bhref="([^"]+)"/.exec(tag)?.[1]
    const latinRoman = faces.find(
      (face) =>
        prop(face, 'font-style') === 'normal' &&
        prop(face, 'unicode-range')?.startsWith('U+0000-00FF')
    )
    expect(latinRoman).toBeDefined()
    // index.html is rooted at frontend/, fonts.css at frontend/src/: both must name the same file.
    expect(href).toBe(`/src/${urlOf(latinRoman!)!.replace(/^\.\//, '')}`)
  })
})
