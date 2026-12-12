import type { Locale } from '@/config/paths'
import type { HelpPage } from './helpCatalog'

const files = import.meta.glob<string>('./content/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/**
 * The Markdown of a help page; `helpPages.test.ts` checks that every page has both languages. Its
 * HTML comments are notes for whoever edits the text — `<!-- capture: … -->`, a picture still to
 * take (`plannedCaptureIds`) — and react-markdown would show them as text: they go here.
 */
export function helpContent(id: HelpPage['id'], locale: Locale): string {
  return withoutComments(files[`./content/${id}.${locale}.md`] ?? '')
}

/** The text without its HTML comments, a comment alone on its line taking the line with it. */
export function withoutComments(markdown: string): string {
  return markdown
    .replace(/^[ \t]*<!--[\s\S]*?-->[ \t]*\r?\n?/gm, '')
    .replace(/<!--[\s\S]*?-->/g, '')
}
