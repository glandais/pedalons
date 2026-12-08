import type { Locale } from '@/config/paths'
import type { HelpPage } from './helpCatalog'

const files = import.meta.glob<string>('./content/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** The Markdown of a help page; `helpPages.test.ts` checks that every page has both languages. */
export function helpContent(id: HelpPage['id'], locale: Locale): string {
  return files[`./content/${id}.${locale}.md`] ?? ''
}
