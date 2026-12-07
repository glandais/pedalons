import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findMatchingRoute } from '@/config/routeUtils'
import { HELP_PAGES } from './helpCatalog'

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

function labels(locale: string): string[] {
  return [
    `frontend/src/locales/${locale}/common.json`,
    `mobile/assets/l10n/${locale}.json`,
  ].flatMap((file) => values(JSON.parse(readFileSync(path.join(repoDir, file), 'utf8'))))
}

/** A label ending in « … » stands for one whose end is a variable (« Changer pour {{group}} »). */
function isLabel(text: string, catalogue: string[]): boolean {
  if (catalogue.includes(text)) return true
  return text.endsWith('…') && catalogue.some((value) => value.startsWith(`${text.slice(0, -1)} {`))
}

it('has a French text for every page of the catalogue, and no orphan file', () => {
  const ids = HELP_PAGES.map((page) => page.id as string)
  expect(ids.filter((id) => !files.includes(`${id}.fr.md`))).toEqual([])
  expect(files.filter((file) => !ids.includes(file.replace(/\.(fr|en)\.md$/, '')))).toEqual([])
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

  it('leaves the level-1 heading to the page', () => {
    expect(markdown).not.toMatch(/^# /m)
  })
})
