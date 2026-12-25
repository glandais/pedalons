import { Extension, type AnyExtension } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import Placeholder from '@tiptap/extension-placeholder'
import { Markdown } from 'tiptap-markdown'
import { MarkdownTable } from './markdownTable'
import { MarkdownTaskItem, MarkdownTaskList } from './taskItem'

/**
 * A heading fits on one line of markdown (`# …`), but its underlined form may run over several: a
 * line break read there is a space, or the next save would leave its second line out of the heading.
 */
const HeadingLineBreaks = Extension.create({
  name: 'headingLineBreaks',
  addStorage() {
    return {
      markdown: {
        parse: {
          updateDOM(element: HTMLElement) {
            element
              .querySelectorAll('h1 br, h2 br, h3 br, h4 br, h5 br, h6 br')
              .forEach((br) => br.replaceWith(' '))
          },
        },
      },
    }
  },
})

/**
 * The extensions that decide which markdown an editor reads and writes, `::asset{}` aside (each
 * editor adds its own view of `AssetNodeBase`).
 *
 * The site's editor and the one the mobile app embeds both take them from here: a schema or a
 * serializer option that differs between the two would have one client rewrite what the other
 * wrote, every time a member opens the text.
 */
export function markdownEditorExtensions(options: {
  /** A function is read at each render, for a text the embedder only knows later. */
  placeholder: string | (() => string)
  resizableTables: boolean
}): AnyExtension[] {
  return [
    StarterKit.configure({
      // Disable code block (not in original editor)
      codeBlock: false,
    }),
    // « - [ ] »: without them the brackets come back escaped (docs/LEDGER_*.md WEB-374).
    MarkdownTaskList,
    MarkdownTaskItem,
    // Escapes « | » in a cell (docs/LEDGER_*.md WEB-308).
    MarkdownTable.configure({ resizable: options.resizableTables }),
    TableRow,
    TableHeader,
    TableCell,
    Placeholder.configure({ placeholder: options.placeholder }),
    Markdown.configure({
      // html: true is needed to parse <div data-type="asset"> tags from markdownToEditor()
      html: true,
      tightLists: true,
      bulletListMarker: '-',
      // A single line break is one, as `MarkdownDisplay` and the app show it: a text written
      // elsewhere (MCP, API, import) had its lines joined at the first edit (docs/LEDGER_*.md
      // WEB-416). It is written back as « \ » and a line break.
      breaks: true,
    }),
    HeadingLineBreaks,
  ]
}
