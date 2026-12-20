import { afterEach, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { TFunction } from 'i18next'
import fr from '@/locales/fr/common.json'
import en from '@/locales/en/common.json'
import type { Locale } from '@/config/paths'
import { MarkdownDisplay } from '@/components/common/MarkdownDisplay'
import { HELP_PAGES } from './helpCatalog'
import { helpContent } from './helpContent'
import { getHelpIndex } from './helpSearch'

/**
 * The search links to `#section-…`: every anchor of its index must be an id the page really
 * renders (docs/LEDGER_*.md WEB-370), for every page and both languages.
 */

afterEach(cleanup)

const catalogues: Record<Locale, Record<string, string>> = { fr, en }

it.each(['fr', 'en'] as const)(
  'every indexed anchor is a heading id of its page (%s)',
  (locale) => {
    const t = ((key: string) => catalogues[locale][key] ?? key) as unknown as TFunction
    const index = getHelpIndex(locale, t)
    expect(index.pages).toHaveLength(HELP_PAGES.length)
    for (const { page, sections } of index.pages) {
      const { container, unmount } = render(
        <MantineProvider>
          <MarkdownDisplay markdown={helpContent(page.id, locale)} headingAnchors />
        </MantineProvider>
      )
      const ids = [...container.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => h.id)
      expect(new Set(ids).size, `${page.id}.${locale} has a duplicate id`).toBe(ids.length)
      for (const s of sections) {
        if (s.anchor) expect(ids, `${page.id}.${locale}`).toContain(s.anchor)
      }
      unmount()
    }
  }
)

it('leaves the headings without id unless asked', () => {
  const { container } = render(
    <MantineProvider>
      <MarkdownDisplay markdown={'## Un titre\n\nTexte'} />
    </MantineProvider>
  )
  expect(container.querySelector('h2')?.id).toBe('')
})

it('numbers a heading met twice, folds accents and prefixes the ids', () => {
  const { container } = render(
    <MantineProvider>
      <MarkdownDisplay
        markdown={'## Météo **prévue**\n\n### Météo prévue\n\n## [Lien](/x) !\n\n## ???'}
        headingAnchors
      />
    </MantineProvider>
  )
  expect([...container.querySelectorAll('h2,h3')].map((h) => h.id)).toEqual([
    'section-meteo-prevue',
    'section-meteo-prevue-2',
    'section-lien',
    'section-titre',
  ])
})
