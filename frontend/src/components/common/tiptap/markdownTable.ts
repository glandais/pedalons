/**
 * The table node, with a markdown writer that escapes « | » in a cell (docs/LEDGER_*.md WEB-308).
 *
 * `tiptap-markdown` 0.9.0 (`src/extensions/nodes/table.js`) writes a cell's inline content as is: a
 * « | » typed in it ends the cell when the text is read back, on the site as in the app. Its writer
 * is recopied here, output for output — same rows, same `| --- |` line, an empty cell as a space, the
 * same raw `<table>` for a table markdown cannot hold (`src/extensions/nodes/html.js`) — with one
 * change: each cell's output is post-processed, « | » becoming `\|` and a stray line break a space.
 *
 * Post-processed rather than escaped in the text node: the text of a `code` mark and a link's address
 * do not go through it, and GFM asks for the escape « even inside other inline spans ». Every reader
 * the clients use (markdown-it, remark-gfm, the Dart `markdown` package) reads `\|` back as « | »,
 * so nothing changes on the reading side.
 *
 * `getMarkdownSpec` lets an extension's own `storage.markdown` win over the library's.
 */
import { getHTMLFromFragment, type Editor } from '@tiptap/core'
import { Table } from '@tiptap/extension-table'
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * A mark `tiptap-markdown` will trim (bold, italic, strike): where it opened and closed in `out`.
 * Its serializer state records it and applies the trim at its next `render()`.
 */
interface PendingInline {
  start?: number
  end?: number
  delimiter: string
}

/** The part of `tiptap-markdown`'s serializer state this writer uses. */
interface SerializerState {
  out: string
  inTable: boolean
  inlines?: PendingInline[]
  write(content?: string): void
  ensureNewLine(): void
  closeBlock(node: ProseMirrorNode): void
  renderInline(parent: ProseMirrorNode): void
}

/** What a cell's markdown becomes so that it stays in its cell. */
export function escapeCell(markdown: string): string {
  return markdown.replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '\\|')
}

function hasSpan(node: ProseMirrorNode): boolean {
  return node.attrs.colspan > 1 || node.attrs.rowspan > 1
}

/** The first row all header cells, the others none, no span, one block per cell. */
function isMarkdownSerializable(node: ProseMirrorNode): boolean {
  let serializable = true
  node.forEach((row, _offset, rowIndex) => {
    row.forEach((cell) => {
      const header = cell.type.name === 'tableHeader'
      if (header !== (rowIndex === 0) || hasSpan(cell) || cell.childCount > 1) {
        serializable = false
      }
    })
  })
  return serializable
}

/** A block of html as CommonMark wants it: its content on lines of its own. */
function formatBlock(html: string): string {
  const body = new window.DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body
  const element = body.firstElementChild!
  element.innerHTML = element.innerHTML.trim() ? `\n${element.innerHTML}\n` : '\n'
  return element.outerHTML
}

/** `tiptap-markdown`'s html fallback, for a table only (a block). */
function writeHtml(
  editor: Editor,
  state: SerializerState,
  node: ProseMirrorNode,
  parent: ProseMirrorNode | Fragment
) {
  if ((editor.storage as { markdown?: { options?: { html?: boolean } } }).markdown?.options?.html) {
    const schema = node.type.schema
    const html = getHTMLFromFragment(Fragment.from(node), schema)
    const topLevel = parent instanceof Fragment || parent.type.name === schema.topNodeType.name
    state.write(topLevel ? formatBlock(html) : html)
  } else {
    state.write(`[${node.type.name}]`)
  }
  state.closeBlock(node)
}

/**
 * Moves the positions of the marks still to be trimmed past the escapes of a cell.
 *
 * A mark closing at the end of a cell is trimmed only at the serializer's next `render()`, with the
 * positions it recorded in `out` before the cell was escaped: left as they were, every `\|`
 * inserted ahead of them shifts the trim and it cuts into the text (`**x | y**` lost « y »). A
 * position inside the cell is mapped through `escapeCell` of the text before it; one before the cell
 * is unchanged.
 */
function remapInlines(state: SerializerState, start: number, before: string) {
  const map = (position: number | undefined) =>
    position === undefined || position <= start
      ? position
      : start + escapeCell(before.slice(0, position - start)).length
  for (const inline of state.inlines ?? []) {
    inline.start = map(inline.start)
    inline.end = map(inline.end)
  }
}

export const MarkdownTable = Table.extend({
  addStorage() {
    return {
      ...this.parent?.(),
      markdown: {
        serialize(
          this: { editor: Editor },
          state: SerializerState,
          node: ProseMirrorNode,
          parent: ProseMirrorNode | Fragment
        ) {
          if (!isMarkdownSerializable(node)) {
            writeHtml(this.editor, state, node, parent)
            return
          }
          state.inTable = true
          node.forEach((row, _rowOffset, rowIndex) => {
            state.write('| ')
            row.forEach((cell, _cellOffset, cellIndex) => {
              if (cellIndex) state.write(' | ')
              const content = cell.firstChild
              if (content?.textContent.trim()) {
                const start = state.out.length
                state.renderInline(content)
                const before = state.out.slice(start)
                state.out = state.out.slice(0, start) + escapeCell(before)
                remapInlines(state, start, before)
              }
            })
            state.write(' |')
            state.ensureNewLine()
            if (!rowIndex) {
              const delimiterRow = Array.from({ length: row.childCount }, () => '---').join(' | ')
              state.write(`| ${delimiterRow} |`)
              state.ensureNewLine()
            }
          })
          state.closeBlock(node)
          state.inTable = false
        },
        parse: {
          // Read by markdown-it, as before.
        },
      },
    }
  },
})
