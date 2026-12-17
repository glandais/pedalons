/**
 * Tables in the rich editors: the commands of the app's toolbar, and the rails that keep a table
 * writable in markdown (docs/LEDGER_*.md MOB-161). Both editors add `TableRails` — the app's embedded
 * one and the site's `MarkdownEditor`, where Enter in a cell used to save a raw `<table>`
 * (docs/LEDGER_*.md WEB-308).
 *
 * `tiptap-markdown` writes a markdown table only when its first row is all header cells, the others
 * none, and every cell holds a single paragraph; anything else comes out as a raw `<table>`, or as
 * a broken markdown table, that neither the site nor the app renders. Plain Tiptap gets there in one
 * gesture — Enter in a cell, deleting the header row, « - » and a space. Hence everything here but
 * the commands themselves.
 *
 * The rules stay out of `markdownEditorExtensions` — each editor adds them beside it: narrowing the
 * shared schema would also rewrite the tables already stored.
 */
import { Extension, type Editor } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import {
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from '@tiptap/pm/state'
import {
  CellSelection,
  TableMap,
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  deleteTable,
  isInTable,
  selectedRect,
} from '@tiptap/pm/tables'

const ROWS = 3
const COLUMNS = 2

// ── What markdown can hold ──────────────────────────────────────────────────────────────────────

/** True when `tiptap-markdown` writes this table as a markdown table, and losslessly. */
export function isWritableTable(table: ProseMirrorNode): boolean {
  let writable = true
  table.forEach((row, _offset, rowIndex) => {
    row.forEach((cell) => {
      const paragraph = cell.firstChild
      if (
        cell.type.name !== (rowIndex === 0 ? 'tableHeader' : 'tableCell') ||
        cell.attrs.colspan > 1 ||
        cell.attrs.rowspan > 1 ||
        cell.childCount !== 1 ||
        paragraph?.type.name !== 'paragraph'
      ) {
        writable = false
        return
      }
      paragraph.forEach((inline) => {
        if (!inline.isText) writable = false
      })
    })
  })
  return writable
}

function unwritableTables(doc: ProseMirrorNode): number {
  let count = 0
  doc.descendants((node) => {
    if (node.type.name === 'table' && !isWritableTable(node)) count++
  })
  return count
}

/**
 * The safety net: an edit that would leave one more table markdown cannot hold is refused. Not a
 * load (`preventUpdate`), nor an undo or redo: a stored `<table>` must open, or it would be lost
 * when the text is saved.
 */
function keepsTablesWritable(tr: Transaction): boolean {
  if (!tr.docChanged || tr.getMeta('preventUpdate') || tr.getMeta('history$')) return true
  const after = unwritableTables(tr.doc)
  return after === 0 || after <= unwritableTables(tr.before)
}

// ── Commands ────────────────────────────────────────────────────────────────────────────────────

/** The first row all header cells, the others none. */
function restoreHeader(tr: Transaction, tablePos: number) {
  const table = tr.doc.nodeAt(tablePos)
  if (table?.type.name !== 'table') return
  const { tableHeader, tableCell } = tr.doc.type.schema.nodes
  table.forEach((row, rowOffset, rowIndex) => {
    const type = rowIndex === 0 ? tableHeader : tableCell
    row.forEach((cell, cellOffset) => {
      // Same size whatever its type: the positions after it hold.
      if (cell.type !== type) {
        tr.setNodeMarkup(tablePos + 1 + rowOffset + 1 + cellOffset, type, cell.attrs)
      }
    })
  })
}

/** Runs [command], the header row put back in the same transaction: one undo takes it all back. */
function withHeader(command: Command): Command {
  return (state, dispatch) => {
    if (!isInTable(state)) return false
    const { table, tableStart } = selectedRect(state)
    const writable = isWritableTable(table)
    return command(
      state,
      dispatch &&
        ((tr) => {
          if (writable) restoreHeader(tr, tableStart - 1)
          dispatch(tr)
        })
    )
  }
}

/**
 * A deletion, the caret kept in the table, where the row or the column was: deleting the last one
 * would send it below the table, and take the table's actions away from the toolbar.
 */
function deleting(command: Command): Command {
  return (state, dispatch) => {
    if (!isInTable(state)) return false
    const { tableStart, top, left } = selectedRect(state)
    return withHeader(command)(
      state,
      dispatch &&
        ((tr) => {
          const table = tr.doc.nodeAt(tableStart - 1)
          if (table?.type.name === 'table') {
            const map = TableMap.get(table)
            const row = Math.min(top, map.height - 1)
            const column = Math.min(left, map.width - 1)
            caretInCell(tr, tableStart + map.map[row * map.width + column])
          }
          dispatch(tr)
        })
    )
  }
}

/** After the block the selection ends in — in place of it when it is an empty paragraph. */
const insertTable: Command = (state, dispatch) => {
  if (isInTable(state)) return false
  const { $from, $to, to } = state.selection
  const { table, tableRow, tableHeader, tableCell } = state.schema.nodes
  const rows = Array.from({ length: ROWS }, (_, row) =>
    tableRow.create(
      null,
      Array.from({ length: COLUMNS }, () => (row === 0 ? tableHeader : tableCell).createAndFill()!)
    )
  )
  const empty =
    $to.depth === 1 &&
    $from.sameParent($to) &&
    $to.parent.type.name === 'paragraph' &&
    $to.parent.content.size === 0
  const end = $to.depth === 0 ? to : $to.after(1)
  const start = empty ? $to.before(1) : end
  const tr = state.tr.replaceWith(start, end, table.create(null, rows))
  // Into the table, its first row, its first cell, its paragraph.
  tr.setSelection(TextSelection.create(tr.doc, start + 4))
  dispatch?.(tr.scrollIntoView())
  return true
}

/** No row before the header: it would become the header, and the header a plain row. */
const rowBefore: Command = (state, dispatch) =>
  isInTable(state) && selectedRect(state).top > 0 && withHeader(addRowBefore)(state, dispatch)

const TABLE_COMMANDS: Record<string, Command> = {
  insertTable,
  rowBefore,
  rowAfter: withHeader(addRowAfter),
  columnBefore: withHeader(addColumnBefore),
  columnAfter: withHeader(addColumnAfter),
  // On the header, the next row becomes the header.
  deleteRow: deleting(deleteRow),
  deleteColumn: deleting(deleteColumn),
  deleteTable,
}

/** What a cell cannot hold in markdown. */
const REFUSED_IN_TABLE = new Set(['heading', 'bulletList', 'orderedList', 'blockquote'])

/** Runs a table command, or refuses one a cell cannot take; `null` for any other name. */
export function runTableCommand(editor: Editor, name: string): boolean | null {
  if (Object.hasOwn(TABLE_COMMANDS, name)) {
    const done = TABLE_COMMANDS[name](editor.state, editor.view.dispatch)
    editor.commands.focus()
    return done
  }
  return REFUSED_IN_TABLE.has(name) && isInTable(editor.state) ? false : null
}

const isCell = (node: ProseMirrorNode) =>
  node.type.name === 'tableCell' || node.type.name === 'tableHeader'

/** True when the position resolved in [doc] lies inside a table cell. */
export function posInTableCell(doc: ProseMirrorNode, pos: number): boolean {
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)))
  for (let depth = $pos.depth; depth > 0; depth--) {
    if (isCell($pos.node(depth))) return true
  }
  return false
}

/**
 * The position right after the outermost table [pos] lies in, before what follows it; `null` when
 * [pos] is in no table. Where an image already uploaded goes once its place has become a cell,
 * which cannot hold it (docs/LEDGER_*.md WEB-315).
 */
export function afterTable(doc: ProseMirrorNode, pos: number): number | null {
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)))
  for (let depth = 1; depth <= $pos.depth; depth++) {
    if ($pos.node(depth).type.name === 'table') return $pos.after(depth)
  }
  return null
}

/**
 * True when the selection touches a cell — one end in it, or a cell between both ends (a selection
 * running from a paragraph into a table, a `CellSelection`). A block a cell cannot hold would then
 * reach that cell too, and the net would refuse it: the site's toolbar greys those buttons
 * (docs/LEDGER_*.md WEB-315).
 */
export function selectionTouchesTable(state: EditorState): boolean {
  const { doc, selection } = state
  if (posInTableCell(doc, selection.from) || posInTableCell(doc, selection.to)) return true
  let found = false
  doc.nodesBetween(selection.from, selection.to, (node) => {
    if (found) return false
    if (isCell(node)) found = true
    return !found
  })
  return found
}

/** What the app's toolbar needs to know of the table under the caret. */
export function tableState(state: EditorState) {
  if (!isInTable(state)) {
    return { table: false, canRowBefore: false, canDeleteRow: false, canDeleteColumn: false }
  }
  const { top, bottom, left, right, map } = selectedRect(state)
  return {
    table: true,
    canRowBefore: top > 0,
    canDeleteRow: bottom - top < map.height,
    canDeleteColumn: right - left < map.width,
  }
}

// ── Typing in a cell ────────────────────────────────────────────────────────────────────────────

/** The caret at the end of the next cell; from the last one, in a new row. */
const nextCell: Command = (state, dispatch, view) => {
  if (!isInTable(state)) return false
  const { table, tableStart, map, right, bottom } = selectedRect(state)
  if (right === map.width && bottom === map.height) {
    return withHeader(addRowAfter)(
      state,
      dispatch &&
        ((tr) => {
          const end = tr.doc.nodeAt(tableStart - 1)!
          const lastRow = end.lastChild!
          const row = tableStart + end.content.size - lastRow.nodeSize
          dispatch(caretInCell(tr, row + 1))
        }),
      view
    )
  }
  const next = map.map[(bottom - 1) * map.width + right]
  const cell = table.nodeAt(next)
  if (!cell) return true
  dispatch?.(caretInCell(state.tr, tableStart + next))
  return true
}

/** The caret at the end of the cell that starts at [pos]. */
function caretInCell(tr: Transaction, pos: number): Transaction {
  const end = tr.doc.resolve(pos + tr.doc.nodeAt(pos)!.nodeSize - 1)
  return tr.setSelection(Selection.near(end, -1)).scrollIntoView()
}

/** The cell both ends of the selection are in, or `null`. */
function cellOf({ selection }: EditorState): ProseMirrorNode | null {
  const { $from, $to } = selection
  for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
    const node = $from.node(depth)
    if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') return node
  }
  return null
}

/** What a paragraph starts with to become a list, a quote, a heading or a rule. */
const BLOCK_MARKER = /^\s*(?:[-+*>]|\d+\.|#{1,6}|-{3}|—-|_{3}|\*{3})\s*$/

export const TableRails = Extension.create({
  name: 'tableRails',
  // Before the table's own paste, the hard break's Shift-Enter and the input rules.
  priority: 1000,

  addKeyboardShortcuts() {
    const enter = () => nextCell(this.editor.state, this.editor.view.dispatch, this.editor.view)
    return { Enter: enter, 'Shift-Enter': enter, 'Mod-Enter': enter }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('tableRails'),
        filterTransaction: keepsTablesWritable,
        props: {
          /**
           * « - » and a space in a cell stay text. The net would refuse the list, but the input
           * rule would still have eaten the space.
           */
          handleTextInput(view, from, to, text) {
            const { state } = view
            if (!cellOf(state)) return false
            const $from = state.doc.resolve(from)
            const before = $from.parent.textBetween(0, $from.parentOffset, null, '￼')
            if (!BLOCK_MARKER.test(before + text)) return false
            view.dispatch(state.tr.insertText(text, from, to).scrollIntoView())
            return true
          },
          /** One line of text: a cell holds neither a second paragraph nor a list. */
          handlePaste(view, event) {
            const { state } = view
            const inCells = state.selection instanceof CellSelection
            if (!inCells && !cellOf(state)) return false
            const raw = event.clipboardData?.getData('text/plain') ?? ''
            const html = event.clipboardData?.getData('text/html') ?? ''
            // A plain word, an address: nothing to flatten.
            if (!inCells && raw && !html && !/[\r\n]/.test(raw)) return false
            const text = raw.replace(/\s*[\r\n]+\s*/g, ' ').trim()
            if (!text) return true
            const tr = state.tr
            if (state.selection instanceof CellSelection) {
              caretInCell(tr, state.selection.$headCell.pos)
            }
            view.dispatch(tr.insertText(text).setMeta('paste', true).scrollIntoView())
            return true
          },
        },
      }),
    ]
  },
})
