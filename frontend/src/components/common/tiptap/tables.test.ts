import { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { TextSelection } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import { afterEach, describe, expect, it } from 'vitest'
import { AssetNodeBase } from '@/components/common/tiptap/AssetNodeBase'
import { markdownEditorExtensions } from '@/components/common/tiptap/markdownExtensions'
import { markdownToEditor } from '@/components/common/tiptap/markdownUtils'
import {
  TableRails,
  afterTable,
  posInTableCell,
  runTableCommand,
  selectionTouchesTable,
  tableState,
} from './tables'

// docs/LEDGER_*.md MOB-161: whatever the gesture, the text stays markdown both clients render.

let editor: Editor

afterEach(() => editor.destroy())

function load(markdown: string) {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: [
      ...markdownEditorExtensions({ placeholder: '', resizableTables: false }),
      AssetNodeBase,
      TableRails,
    ],
  })
  // Like the page's `load`: the extension's `setContent` reads markdown.
  editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  // A gesture right after the load is undone with it: not what these tests look at.
  editor.view.dispatch(closeHistory(editor.state.tr))
}

const markdown = (): string =>
  (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown.getMarkdown()

/** The markdown, once read back identical — what every command must leave. */
function written(): string {
  const text = markdown()
  const doc = editor.getJSON()
  const back = new Editor({
    extensions: [
      ...markdownEditorExtensions({ placeholder: '', resizableTables: false }),
      AssetNodeBase,
    ],
  })
  back.commands.setContent(markdownToEditor(text), { emitUpdate: false })
  const tables = (json: typeof doc) => (json.content ?? []).filter((n) => n.type === 'table')
  expect(tables(back.getJSON())).toEqual(tables(doc))
  back.destroy()
  expect(text).not.toContain('<t')
  return text.trimEnd()
}

/** The caret after [text], wherever it is. */
function caretAfter(text: string) {
  let at = -1
  editor.state.doc.descendants((node, pos) => {
    const index = node.isText ? node.text!.indexOf(text) : -1
    if (at < 0 && index >= 0) at = pos + index + text.length
  })
  expect(at).toBeGreaterThan(0)
  editor.commands.setTextSelection(at)
}

const cmd = (name: string) => runTableCommand(editor, name)

function key(name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  return editor.view.someProp('handleKeyDown', (f) => f(editor.view, event)) ?? false
}

/** Types as ProseMirror does: the plugins first, the text itself when none takes it. */
function type(text: string) {
  for (const char of text) {
    const { from, to } = editor.state.selection
    const insert = () => editor.state.tr.insertText(char, from, to)
    const handled = editor.view.someProp('handleTextInput', (f) =>
      f(editor.view, from, to, char, insert)
    )
    if (!handled) editor.view.dispatch(insert())
  }
}

function paste(data: { text?: string; html?: string }) {
  const event = {
    clipboardData: {
      getData: (mime: string) =>
        (mime === 'text/html' ? data.html : mime === 'text/plain' ? data.text : '') ?? '',
    },
  } as unknown as ClipboardEvent
  return (
    editor.view.someProp('handlePaste', (f) =>
      f(editor.view, event, editor.state.doc.slice(0, 0))
    ) ?? false
  )
}

const TABLE = '| a | b |\n| --- | --- |\n| c | d |\n| e | f |'
const EMPTY = '|  |  |\n| --- | --- |\n|  |  |\n|  |  |'

describe('insertTable', () => {
  it('replaces an empty paragraph, the caret in the first cell', () => {
    load('')
    expect(cmd('insertTable')).toBe(true)
    expect(written()).toBe(EMPTY)
    type('Lieu')
    expect(written()).toBe(EMPTY.replace('|  |', '| Lieu |'))
  })

  it('goes after the paragraph, even in the middle of a word', () => {
    load('bonjour\n\nsuite')
    caretAfter('bon')
    cmd('insertTable')
    expect(written()).toBe(`bonjour\n\n${EMPTY}\n\nsuite`)
  })

  it('keeps what is selected', () => {
    load('bonjour')
    editor.commands.selectAll()
    cmd('insertTable')
    expect(written()).toBe(`bonjour\n\n${EMPTY}`)
  })

  it('goes after a list, or after a quote', () => {
    load('- un\n- deux\n\nsuite')
    caretAfter('un')
    cmd('insertTable')
    expect(written()).toBe(`- un\n- deux\n\n${EMPTY}\n\nsuite`)
    editor.destroy()

    load('> cité')
    caretAfter('cité')
    cmd('insertTable')
    expect(written()).toBe(`> cité\n\n${EMPTY}`)
  })

  it('goes after a selected image', () => {
    load('::asset{id="a1" size="medium"}')
    editor.commands.setNodeSelection(0)
    cmd('insertTable')
    expect(written()).toContain('::asset{id="a1"')
    expect(written()).toContain(EMPTY)
  })

  it('is refused in a table', () => {
    load(TABLE)
    caretAfter('c')
    expect(cmd('insertTable')).toBe(false)
    expect(written()).toBe(TABLE)
  })

  it('leaves a paragraph after it, to go on writing', () => {
    load('')
    cmd('insertTable')
    editor.commands.focus('end')
    expect(tableState(editor.state).table).toBe(false)
  })
})

describe('rows and columns', () => {
  it.each([
    ['rowBefore', 'c', '| a | b |\n| --- | --- |\n|  |  |\n| c | d |\n| e | f |'],
    ['rowAfter', 'c', '| a | b |\n| --- | --- |\n| c | d |\n|  |  |\n| e | f |'],
    ['rowAfter', 'a', '| a | b |\n| --- | --- |\n|  |  |\n| c | d |\n| e | f |'],
    ['rowAfter', 'f', '| a | b |\n| --- | --- |\n| c | d |\n| e | f |\n|  |  |'],
    ['columnBefore', 'c', '|  | a | b |\n| --- | --- | --- |\n|  | c | d |\n|  | e | f |'],
    ['columnAfter', 'c', '| a |  | b |\n| --- | --- | --- |\n| c |  | d |\n| e |  | f |'],
    ['columnAfter', 'b', '| a | b |  |\n| --- | --- | --- |\n| c | d |  |\n| e | f |  |'],
    ['deleteRow', 'c', '| a | b |\n| --- | --- |\n| e | f |'],
    ['deleteColumn', 'c', '| b |\n| --- |\n| d |\n| f |'],
    ['deleteTable', 'c', ''],
  ])('%s from « %s »', (name, from, expected) => {
    load(TABLE)
    caretAfter(from)
    expect(cmd(name)).toBe(true)
    expect(written()).toBe(expected)
    // One gesture, one undo.
    editor.commands.undo()
    expect(written()).toBe(TABLE)
  })

  it('deleteRow on the header makes the next row the header', () => {
    load(TABLE)
    caretAfter('a')
    expect(cmd('deleteRow')).toBe(true)
    expect(written()).toBe('| c | d |\n| --- | --- |\n| e | f |')
    editor.commands.undo()
    expect(written()).toBe(TABLE)
  })

  it('deleting the last row or column keeps the caret in the table', () => {
    load(TABLE)
    caretAfter('f')
    cmd('deleteRow')
    expect(tableState(editor.state).table).toBe(true)
    type('!')
    expect(written()).toBe('| a | b |\n| --- | --- |\n| c | d! |')
    cmd('deleteColumn')
    type('?')
    expect(written()).toBe('| a |\n| --- |\n| c? |')
  })

  it('a table of a header alone keeps it when a column is added', () => {
    load('| a | b |\n| --- | --- |')
    for (const [name, from] of [
      ['columnBefore', 'a'],
      ['columnAfter', 'b'],
    ]) {
      caretAfter(from)
      expect(cmd(name)).toBe(true)
    }
    expect(written()).toBe('|  | a | b |  |\n| --- | --- | --- | --- |')
  })

  it('outside a table, nothing', () => {
    load('texte')
    for (const name of ['rowBefore', 'rowAfter', 'columnAfter', 'deleteRow', 'deleteTable']) {
      expect(cmd(name)).toBe(false)
    }
    expect(written()).toBe('texte')
  })

  it('leaves the other commands to the page, but refuses what a cell cannot hold', () => {
    load(`texte\n\n${TABLE}`)
    caretAfter('texte')
    expect(cmd('bold')).toBeNull()
    expect(cmd('heading')).toBeNull()
    caretAfter('c')
    expect(cmd('bold')).toBeNull()
    for (const name of ['heading', 'bulletList', 'orderedList', 'blockquote']) {
      expect(cmd(name)).toBe(false)
    }
  })
})

describe('tableState', () => {
  it('outside a table', () => {
    load('texte')
    expect(tableState(editor.state)).toEqual({
      table: false,
      canRowBefore: false,
      canDeleteRow: false,
      canDeleteColumn: false,
    })
  })

  it('on the header, then in the body', () => {
    load(TABLE)
    caretAfter('a')
    expect(tableState(editor.state)).toMatchObject({ table: true, canRowBefore: false })
    caretAfter('c')
    expect(tableState(editor.state)).toEqual({
      table: true,
      canRowBefore: true,
      canDeleteRow: true,
      canDeleteColumn: true,
    })
  })

  it('refuses before the header, the last row, the last column — and says so', () => {
    load('| a |\n| --- |')
    caretAfter('a')
    expect(tableState(editor.state)).toEqual({
      table: true,
      canRowBefore: false,
      canDeleteRow: false,
      canDeleteColumn: false,
    })
    for (const name of ['rowBefore', 'deleteRow', 'deleteColumn']) {
      cmd(name)
      expect(written()).toBe('| a |\n| --- |')
    }
  })

  it('all the rows selected', () => {
    load(TABLE)
    const cells: number[] = []
    editor.state.doc.descendants((node, pos) => {
      if (/^table(Cell|Header)$/.test(node.type.name)) cells.push(pos)
    })
    editor.view.dispatch(
      editor.state.tr.setSelection(CellSelection.create(editor.state.doc, cells[0], cells[4]))
    )
    expect(tableState(editor.state)).toMatchObject({ canDeleteRow: false, canDeleteColumn: true })
  })
})

// docs/LEDGER_*.md WEB-315: what greys the site's block buttons and refuses an image in a cell.
describe('selectionTouchesTable and posInTableCell', () => {
  const textPos = (text: string) => {
    let at = -1
    editor.state.doc.descendants((node, pos) => {
      if (at < 0 && node.isText && node.text === text) at = pos + 1
    })
    return at
  }

  it('a caret in a cell, then in a paragraph', () => {
    load(`texte\n\n${TABLE}`)
    caretAfter('c')
    expect(selectionTouchesTable(editor.state)).toBe(true)
    expect(posInTableCell(editor.state.doc, editor.state.selection.to)).toBe(true)
    caretAfter('texte')
    expect(selectionTouchesTable(editor.state)).toBe(false)
    expect(posInTableCell(editor.state.doc, editor.state.selection.to)).toBe(false)
  })

  it('a cell selection', () => {
    load(TABLE)
    const cells: number[] = []
    editor.state.doc.descendants((node, pos) => {
      if (/^table(Cell|Header)$/.test(node.type.name)) cells.push(pos)
    })
    editor.view.dispatch(
      editor.state.tr.setSelection(CellSelection.create(editor.state.doc, cells[0], cells[3]))
    )
    expect(selectionTouchesTable(editor.state)).toBe(true)
  })

  it('a selection running from a paragraph into a cell, or across a whole table', () => {
    load(`avant\n\n${TABLE}\n\naprès`)
    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, textPos('c')))
    )
    expect(selectionTouchesTable(editor.state)).toBe(true)
    editor.view.dispatch(
      editor.state.tr.setSelection(
        TextSelection.create(editor.state.doc, 1, editor.state.doc.content.size - 1)
      )
    )
    expect(posInTableCell(editor.state.doc, editor.state.selection.from)).toBe(false)
    expect(posInTableCell(editor.state.doc, editor.state.selection.to)).toBe(false)
    expect(selectionTouchesTable(editor.state)).toBe(true)
  })
})

describe('Enter in a cell', () => {
  it('goes to the next cell, the caret after its text', () => {
    load(TABLE)
    caretAfter('a')
    expect(key('Enter')).toBe(true)
    type('!')
    expect(key('Enter')).toBe(true)
    type('?')
    expect(written()).toBe('| a | b! |\n| --- | --- |\n| c? | d |\n| e | f |')
  })

  it('adds a row from the last cell', () => {
    load(TABLE)
    caretAfter('f')
    key('Enter')
    type('g')
    expect(written()).toBe(`${TABLE}\n| g |  |`)
  })

  it('adds a row under a header alone', () => {
    load('| a | b |\n| --- | --- |')
    caretAfter('b')
    key('Enter')
    type('c')
    expect(written()).toBe('| a | b |\n| --- | --- |\n| c |  |')
  })

  it('Shift-Enter too: a cell holds one line', () => {
    load(TABLE)
    caretAfter('a')
    expect(key('Enter', { shiftKey: true })).toBe(true)
    expect(written()).toBe(TABLE)
  })

  it('outside a table, a new paragraph as before', () => {
    load('texte')
    caretAfter('tex')
    key('Enter')
    expect(written()).toBe('tex\n\nte')
  })
})

describe('typing and pasting in a cell', () => {
  it.each(['- x', '* x', '+ x', '1. x', '> x', '# x', '---'])('« %s » stays text', (text) => {
    load('')
    cmd('insertTable')
    type(text)
    expect(editor.state.selection.$from.parent.textContent).toBe(text)
    expect(editor.state.selection.$from.parent.type.name).toBe('paragraph')
    written()
  })

  it('a « | » stays in its cell (WEB-308)', () => {
    load(TABLE)
    caretAfter('c')
    type(' | x')
    expect(written()).toBe(TABLE.replace('| c |', '| c \\| x |'))
  })

  it('outside a table, « - » still makes a list', () => {
    load('')
    type('- x')
    expect(written()).toBe('- x')
  })

  it('several lines become one', () => {
    load(TABLE)
    caretAfter('c')
    expect(
      paste({ text: ' un\r\n\r\n deux\ntrois ', html: '<p>un</p><ul><li>deux</li></ul>' })
    ).toBe(true)
    expect(written()).toBe(TABLE.replace('c', 'cun deux trois'))
  })

  it('in selected cells, the last one takes the text', () => {
    load(TABLE)
    const cells: number[] = []
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'tableCell') cells.push(pos)
    })
    editor.view.dispatch(
      editor.state.tr.setSelection(CellSelection.create(editor.state.doc, cells[0], cells[1]))
    )
    paste({ text: 'x\ny' })
    expect(written()).toBe(TABLE.replace('d', 'dx y'))
  })

  it('outside a table, pasting is left alone', () => {
    load('texte')
    caretAfter('texte')
    expect(paste({ text: 'un\ndeux' })).toBe(false)
  })
})

describe('the net', () => {
  it('refuses a list in a cell, and leaves the text alone', () => {
    load(TABLE)
    caretAfter('c')
    editor.commands.toggleBulletList()
    expect(written()).toBe(TABLE)
    editor.commands.splitBlock()
    expect(written()).toBe(TABLE)
    editor.commands.insertContent({ type: 'asset', attrs: { id: 'a1', size: 'medium' } })
    expect(written()).toBe(TABLE)
  })

  it('keeps inline marks', () => {
    load(TABLE)
    caretAfter('c')
    editor.commands.setTextSelection({
      from: editor.state.selection.from - 1,
      to: editor.state.selection.from,
    })
    editor.commands.toggleBold()
    expect(written()).toBe(TABLE.replace('c', '**c**'))
  })

  const LEGACY =
    '<table>\n<tbody><tr><td><p>un</p><p>deux</p></td><td><p>trois</p></td></tr></tbody>\n</table>'

  it('opens a text that already holds a raw table, without loss, and lets it be edited', () => {
    load(`avant\n\n${LEGACY}`)
    const opened = markdown()
    for (const text of ['avant', 'un', 'deux', 'trois']) expect(opened).toContain(text)

    caretAfter('deux')
    type(' et demi')
    expect(markdown()).toContain('deux et demi')
    editor.commands.splitBlock()
    type('encore')
    expect(markdown()).toContain('encore')
    caretAfter('trois')
    expect(cmd('rowAfter')).toBe(true)
    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.atStart(editor.state.doc)).insertText('Bien ')
    )
    expect(markdown()).toContain('Bien avant')
  })

  it('a raw table elsewhere does not disarm it', () => {
    load(`${LEGACY}\n\n${TABLE}`)
    caretAfter('c')
    const before = markdown()
    editor.commands.toggleBulletList()
    expect(markdown()).toBe(before)
  })
})

// docs/LEDGER_*.md WEB-315: where an image already uploaded goes when its place has become a cell.
describe('afterTable', () => {
  const textPos = (text: string) => {
    let at = -1
    editor.state.doc.descendants((node, pos) => {
      if (at < 0 && node.isText && node.text === text) at = pos + 1
    })
    return at
  }

  it('right after the table a cell position is in, before what follows', () => {
    load(`avant\n\n${TABLE}\n\naprès`)
    const at = afterTable(editor.state.doc, textPos('c'))
    expect(at).not.toBeNull()
    const $at = editor.state.doc.resolve(at!)
    expect($at.depth).toBe(0)
    expect($at.nodeBefore?.type.name).toBe('table')
    expect($at.nodeAfter?.textContent).toBe('après')
  })

  it('null outside a table', () => {
    load(`avant\n\n${TABLE}`)
    expect(afterTable(editor.state.doc, textPos('avant'))).toBeNull()
  })
})
