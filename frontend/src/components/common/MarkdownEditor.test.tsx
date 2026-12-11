import { describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { Editor } from '@tiptap/core'
import { MarkdownEditor } from './MarkdownEditor'

// docs/LEDGER_*.md WEB-308: on the site too, Enter in a cell no longer turns the table into a raw
// `<table>` that `MarkdownDisplay` does not render.

const TABLE = '| a | b |\n| --- | --- |\n| c | d |'

async function openEditor(value: string) {
  const onChange = vi.fn()
  const { container } = render(
    <MantineProvider>
      <MarkdownEditor value={value} onChange={onChange} />
    </MantineProvider>
  )
  const editor = await waitFor(() => {
    const dom = container.querySelector('.ProseMirror') as
      (HTMLElement & { editor?: Editor }) | null
    expect(dom?.editor).toBeTruthy()
    return dom!.editor!
  })
  return { editor, onChange }
}

const markdownOf = (editor: Editor): string =>
  (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown
    .getMarkdown()
    .trimEnd()

function caretAfter(editor: Editor, text: string) {
  let at = -1
  editor.state.doc.descendants((node, pos) => {
    const index = node.isText ? node.text!.indexOf(text) : -1
    if (at < 0 && index >= 0) at = pos + index + text.length
  })
  expect(at).toBeGreaterThan(0)
  editor.commands.setTextSelection(at)
}

/** As the browser does: the plugins first, ProseMirror's own split when none takes it. */
function key(editor: Editor, name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  const handled = editor.view.someProp('handleKeyDown', (f) => f(editor.view, event)) ?? false
  if (!handled && name === 'Enter') editor.commands.splitBlock()
}

function typeText(editor: Editor, text: string) {
  for (const char of text) {
    const { from, to } = editor.state.selection
    const insert = () => editor.state.tr.insertText(char, from, to)
    const handled = editor.view.someProp('handleTextInput', (f) =>
      f(editor.view, from, to, char, insert)
    )
    if (!handled) editor.view.dispatch(insert())
  }
}

describe('MarkdownEditor tables (WEB-308)', () => {
  it('Enter goes to the next cell, the text stays a markdown table', async () => {
    const { editor, onChange } = await openEditor(TABLE)
    caretAfter(editor, 'c')
    typeText(editor, 'x | y')
    key(editor, 'Enter')
    typeText(editor, '!')
    const expected = '| a | b |\n| --- | --- |\n| cx \\| y | d! |'
    expect(markdownOf(editor)).toBe(expected)
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(onChange.mock.lastCall?.[0].trimEnd()).toBe(expected)
  })

  it('Shift-Enter does not break the cell either', async () => {
    const { editor } = await openEditor(TABLE)
    caretAfter(editor, 'c')
    key(editor, 'Enter', { shiftKey: true })
    expect(markdownOf(editor)).not.toContain('<t')
  })

  it('pasting several lines in a cell writes one', async () => {
    const { editor } = await openEditor(TABLE)
    caretAfter(editor, 'c')
    const event = {
      clipboardData: {
        files: null,
        getData: (mime: string) => (mime === 'text/plain' ? 'un\n\ndeux' : ''),
      },
    } as unknown as ClipboardEvent
    editor.view.someProp('handlePaste', (f) => f(editor.view, event, editor.state.doc.slice(0, 0)))
    expect(markdownOf(editor)).toBe(TABLE.replace('| c |', '| cun deux |'))
  })
})
