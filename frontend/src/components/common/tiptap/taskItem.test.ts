import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { AssetNodeBase } from './AssetNodeBase'
import { markdownEditorExtensions } from './markdownExtensions'
import { markdownToEditor } from './markdownUtils'
import { TableRails } from './tables'

// docs/LEDGER_*.md WEB-374: « - [ ] » is read, typed and written as a task.

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy()
})

function open(markdown: string): Editor {
  const editor = new Editor({
    extensions: [
      ...markdownEditorExtensions({ placeholder: '', resizableTables: false }),
      AssetNodeBase,
      TableRails,
    ],
  })
  editors.push(editor)
  editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  return editor
}

const markdownOf = (editor: Editor): string =>
  (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown
    .getMarkdown()
    .trimEnd()

/** Types [text] character by character, as the input rules hear it. */
function type(editor: Editor, text: string) {
  for (const char of text) {
    const { from, to } = editor.state.selection
    const handled = editor.view.someProp('handleTextInput', (f) =>
      f(editor.view, from, to, char, () => editor.state.tr.insertText(char, from, to))
    )
    if (!handled) editor.view.dispatch(editor.state.tr.insertText(char, from, to))
  }
}

describe('tasks', () => {
  it.each([
    ['a list of tasks', '- [ ] Pompe\n- [x] Chambre à air'],
    ['a nested one', '- [ ] Vélo\n  - [x] Pneus'],
    ['a loose list', '- [ ] Pompe\n\n- [x] Chambre à air'],
    ['a list without tasks', '- Pompe\n- Chambre à air'],
  ])('writes back %s as it read it', (_, markdown) => {
    expect(markdownOf(open(markdown))).toBe(markdown)
  })

  it.each([
    ['- [ ] Pompe', '- [ ] Pompe'],
    ['[x] Pompe', '- [x] Pompe'],
    ['- Pompe', '- Pompe'],
  ])('typed « %s », writes « %s »', (typed, written) => {
    const editor = open('')
    type(editor, typed)
    expect(markdownOf(editor)).toBe(written)
  })

  it('makes a task of the item typed in, and leaves the ones before it', () => {
    const editor = open('- Pompe\n- a')
    editor.commands.setTextSelection({
      from: editor.state.doc.content.size - 4,
      to: editor.state.doc.content.size - 3,
    })
    editor.commands.deleteSelection()
    type(editor, '[ ] Clés')
    expect(markdownOf(editor)).toContain('- Pompe')
    expect(markdownOf(editor)).toContain('- [ ] Clés')
  })

  it('makes no task in a table cell, which markdown cannot hold', () => {
    const editor = open('| a | b |\n| --- | --- |\n| c | d |')
    let cell = 0
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'tableCell' && !cell) cell = pos
    })
    editor.commands.setTextSelection(cell + 2)
    type(editor, '[ ] ')
    expect(editor.state.doc.textContent).toContain('[ ] c')
    expect(editor.state.doc.toString()).not.toContain('taskList')
  })

  it('names the box by the task', () => {
    const editor = open('- [ ] Pompe')
    expect(editor.view.dom.querySelector('input')?.getAttribute('aria-label')).toBe('Pompe')
  })
})
