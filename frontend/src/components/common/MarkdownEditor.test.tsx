import { describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { Editor } from '@tiptap/core'
import { MarkdownEditor } from './MarkdownEditor'
import fr from '@/locales/fr/common.json'
import en from '@/locales/en/common.json'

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

// docs/LEDGER_*.md WEB-313: the placeholder of an empty editor follows the current text, including
// a language change with the form open, without the form ever hearing of an edit.
describe('MarkdownEditor placeholder (WEB-313)', () => {
  const placeholderOf = (container: HTMLElement) =>
    container.querySelector('.ProseMirror p')?.getAttribute('data-placeholder')
  // Past the debounce of onChange (150 ms).
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)))

  it('follows a new placeholder prop', async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(
      <MantineProvider>
        <MarkdownEditor value="" onChange={onChange} placeholder="Avant" />
      </MantineProvider>
    )
    await waitFor(() => expect(placeholderOf(container)).toBe('Avant'))
    // A fresh editor already hands back its (empty) markdown once; only what follows matters.
    await settle()
    const callsBefore = onChange.mock.calls.length

    rerender(
      <MantineProvider>
        <MarkdownEditor value="" onChange={onChange} placeholder="Après" />
      </MantineProvider>
    )

    await waitFor(() => expect(placeholderOf(container)).toBe('Après'))
    await settle()
    expect(onChange).toHaveBeenCalledTimes(callsBefore)
  })

  it('follows a language change', async () => {
    const { default: i18n, i18nReady } = await import('@/i18n')
    await i18nReady
    await act(() => i18n.changeLanguage('fr'))
    try {
      const onChange = vi.fn()
      const { container } = render(
        <MantineProvider>
          <MarkdownEditor value="" onChange={onChange} />
        </MantineProvider>
      )
      await waitFor(() => expect(placeholderOf(container)).toBe(fr['editor.placeholder']))
      await settle()
      const callsBefore = onChange.mock.calls.length

      await act(() => i18n.changeLanguage('en'))

      await waitFor(() => expect(placeholderOf(container)).toBe(en['editor.placeholder']))
      await settle()
      expect(onChange).toHaveBeenCalledTimes(callsBefore)
    } finally {
      await act(() => i18n.changeLanguage('fr'))
    }
  })
})
