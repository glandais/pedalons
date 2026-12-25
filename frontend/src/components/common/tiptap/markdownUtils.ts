import { ASSET_DIRECTIVE_REGEX, parseDirectiveAttributes } from '@/lib/assetMarkdown'

/** A line that starts with a directive, after quote and list markers, and the start of the next. */
const ASSET_LINE_REGEX =
  /^((?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*)(::asset\{[^}]+\}[^\r\n]*)(\r?\n)(?=([ \t>]*)([^\s>]\S*))/gm

const LIST_MARKER_REGEX = /^(?:[-*+]|\d+[.)])$/

/**
 * Adds a blank line between an image and the text right under it (docs/LEDGER_*.md WEB-416). The
 * `<div>` that stands for the image opens an html block, which runs to the next blank line: the
 * text would lose its line breaks and its formatting.
 */
function separateAssets(markdown: string): string {
  return markdown.replace(
    ASSET_LINE_REGEX,
    (line, before: string, _directive, newline: string, nextIndent: string, nextWord: string) => {
      // The quotes the image is in, as the next line writes them
      const depth = before.split('>').length - 1
      const nextQuotes = nextIndent.split('>')
      if (nextQuotes.length - 1 < depth) return line // out of the quote: the block ends there
      const quotes = nextQuotes
        .slice(0, depth)
        .map((part) => `${part}>`)
        .join('')
      // The next item of the list the image is in: the block ends there, and a blank line would
      // space the whole list out
      const column = before.length - (before.lastIndexOf('>') + 1)
      const nextColumn = nextIndent.length - quotes.length
      if (nextColumn < column && LIST_MARKER_REGEX.test(nextWord)) return line
      return `${line}${quotes}${newline}`
    }
  )
}

/**
 * Convert ::asset{} directives to HTML for Tiptap parsing.
 * Input: ::asset{id="abc123" size="medium" alt="description"}
 * Output: <div data-type="asset" data-id="abc123" data-size="medium" data-alt="description"></div>
 *
 * We use a <div> with data attributes because markdown-it handles standard HTML
 * elements more reliably than custom elements like <asset-node>.
 */
export function markdownToEditor(markdown: string): string {
  return separateAssets(markdown).replace(ASSET_DIRECTIVE_REGEX, (_, attributeString: string) => {
    const attrs = parseDirectiveAttributes(attributeString)
    const dataAttrs = Object.entries(attrs)
      .map(([key, value]) => `data-${key}="${value}"`)
      .join(' ')
    return `<div data-type="asset" ${dataAttrs}></div>`
  })
}
