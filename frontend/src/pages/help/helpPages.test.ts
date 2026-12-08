import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findMatchingRoute } from '@/config/routeUtils'
import { HELP_PAGES } from './helpCatalog'
import { captureIds, helpPictures } from './helpCaptures'

/**
 * What keeps the help centre true to the interface (docs/LEDGER_*.md WEB-289): bold is reserved for
 * the labels of the site or the app, so a renamed button fails here, on the page that names it.
 */

const contentDir = path.join(import.meta.dirname, 'content')
const repoDir = path.resolve(import.meta.dirname, '../../../..')
const files = readdirSync(contentDir).filter((file) => file.endsWith('.md'))

function values(node: unknown): string[] {
  if (typeof node === 'string') return [node]
  return node && typeof node === 'object' ? Object.values(node).flatMap(values) : []
}

function readCatalogue(file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(repoDir, file), 'utf8'))
}

/** Without the help centre's own titles (`help.*`), which would vouch for a renamed button. */
function labels(locale: string): string[] {
  const site = Object.entries(readCatalogue(`frontend/src/locales/${locale}/common.json`))
    .filter(([key]) => !key.startsWith('help.'))
    .map(([, value]) => value)
  return [...values(site), ...values(readCatalogue(`mobile/assets/l10n/${locale}.json`))]
}

/** A label ending in « … » stands for one whose end is a variable (« Changer pour {{group}} »). */
function isLabel(text: string, catalogue: string[]): boolean {
  if (catalogue.includes(text)) return true
  return text.endsWith('…') && catalogue.some((value) => value.startsWith(`${text.slice(0, -1)} {`))
}

it('has a text in both languages for every page of the catalogue, and no orphan file', () => {
  const ids = HELP_PAGES.map((page) => page.id as string)
  const expected = ids.flatMap((id) => [`${id}.en.md`, `${id}.fr.md`])
  expect([...files].sort()).toEqual(expected.sort())
})

// The pictures come from scripts/help-captures.mjs (docs/LEDGER_*.md WEB-293).
describe('captures', () => {
  const idsOf = (id: string, locale: string) =>
    captureIds(readFileSync(path.join(contentDir, `${id}.${locale}.md`), 'utf8'))

  it('are the same in both languages, in the same order', () => {
    for (const { id } of HELP_PAGES) expect(idsOf(id, 'en')).toEqual(idsOf(id, 'fr'))
  })

  it('are named after their page', () => {
    for (const { id } of HELP_PAGES) {
      expect(idsOf(id, 'fr').filter((capture) => !capture.startsWith(`${id}-`))).toEqual([])
    }
  })

  it('exist on the same sides in both languages', () => {
    for (const capture of HELP_PAGES.flatMap(({ id }) => idsOf(id, 'fr'))) {
      const [fr, en] = (['fr', 'en'] as const).map((locale) =>
        helpPictures(capture, locale).map(({ view }) => view)
      )
      expect(fr, capture).not.toEqual([])
      expect(en, capture).toEqual(fr)
    }
  })

  it('are all shown: no picture is left behind', () => {
    const shown = new Set(HELP_PAGES.flatMap(({ id }) => idsOf(id, 'fr')))
    const pictures = readdirSync(path.join(import.meta.dirname, 'captures'))
      .filter((file) => file.endsWith('.webp'))
      .map((file) => file.split('.')[0])
    expect(pictures.filter((id) => !shown.has(id))).toEqual([])
  })
})

describe.each(files)('%s', (file) => {
  const markdown = readFileSync(path.join(contentDir, file), 'utf8')
  const locale = file.endsWith('.en.md') ? 'en' : 'fr'

  it('names only labels that exist, in bold', () => {
    const catalogue = labels(locale)
    const bold = [...markdown.matchAll(/\*\*(.+?)\*\*/g)].map(([, text]) => text)
    expect(bold.filter((text) => !isLabel(text, catalogue))).toEqual([])
  })

  it('links only to pages that exist', () => {
    const links = [...markdown.matchAll(/\]\((\/[^)#?]*)/g)].map(([, href]) => href)
    expect(links.filter((href) => !findMatchingRoute(href))).toEqual([])
  })

  it('says what each picture shows', () => {
    expect(markdown).not.toMatch(/!\[\s*\]/)
  })

  it('leaves the level-1 heading to the page', () => {
    expect(markdown).not.toMatch(/^# /m)
  })
})
