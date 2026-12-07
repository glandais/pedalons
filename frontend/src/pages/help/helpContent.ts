import type { Locale } from '@/config/paths'
import type { HelpPage } from './helpCatalog'

const files = import.meta.glob<string>('./content/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/**
 * The Markdown of a help page and the language it is written in: the French text stands in for a
 * translation not written yet (docs/LEDGER_*.md WEB-289).
 */
export function helpContent(
  id: HelpPage['id'],
  locale: Locale
): { markdown: string; lang: Locale } {
  const translated = files[`./content/${id}.${locale}.md`]
  if (translated) return { markdown: translated, lang: locale }
  return { markdown: files[`./content/${id}.fr.md`] ?? '', lang: 'fr' }
}
