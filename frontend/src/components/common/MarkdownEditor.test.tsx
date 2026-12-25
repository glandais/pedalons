import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import type { Editor } from '@tiptap/core'
import { MarkdownEditor } from './MarkdownEditor'
import type { ImageUploadHandler } from './tiptap'
import fr from '@/locales/fr/common.json'
import en from '@/locales/en/common.json'

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))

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

// docs/LEDGER_*.md WEB-315: in a cell, the blocks it cannot hold are greyed, and an image is refused
// before it is uploaded — it used to reach the server, then be refused by the net, orphaned.

function openWithUpload(value: string) {
  const onImageUpload = vi.fn<ImageUploadHandler>(async () => null)
  const view = render(
    <MantineProvider>
      <MarkdownEditor value={value} onChange={vi.fn()} onImageUpload={onImageUpload} />
    </MantineProvider>
  )
  return { onImageUpload, view }
}

async function editorOf(container: HTMLElement): Promise<Editor> {
  return waitFor(() => {
    const dom = container.querySelector('.ProseMirror') as
      (HTMLElement & { editor?: Editor }) | null
    expect(dom?.editor).toBeTruthy()
    return dom!.editor!
  })
}

const BLOCKS = [
  'Titre 1',
  'Titre 2',
  'Titre 3',
  'Liste à puces',
  'Liste numérotée',
  'Citation',
  'Ligne de séparation',
  'Image',
]
const INLINE = ['Gras', 'Italique', 'Lien']

const png = () =>
  new File([new Uint8Array([137, 80, 78, 71])], 'capture.png', { type: 'image/png' })

/** The position just after the cell text `c`. */
function cellPos(editor: Editor): number {
  let cell = -1
  editor.state.doc.descendants((node, pos) => {
    if (cell < 0 && node.isText && node.text === 'c') cell = pos + 1
  })
  expect(cell).toBeGreaterThan(0)
  return cell
}

function paste(editor: Editor, files: File[], text = '') {
  const event = {
    clipboardData: {
      files,
      getData: (mime: string) => (mime === 'text/plain' ? text : ''),
    },
    preventDefault: vi.fn(),
  } as unknown as ClipboardEvent
  editor.view.someProp('handlePaste', (f) => f(editor.view, event, editor.state.doc.slice(0, 0)))
}

describe('MarkdownEditor in a table cell (WEB-315)', () => {
  const DOC = `texte\n\n${TABLE}`

  // The real i18n, in French: the placeholder tests above change its language.
  beforeEach(async () => {
    vi.mocked(notifications.show).mockClear()
    const { default: i18n, i18nReady } = await import('@/i18n')
    await i18nReady
    await act(() => i18n.changeLanguage('fr'))
  })

  it('greys the blocks a cell cannot hold, and only those', async () => {
    const { view } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    caretAfter(editor, 'c')
    await waitFor(() => {
      for (const label of BLOCKS) expect(screen.getByLabelText(label)).toBeDisabled()
    })
    for (const label of INLINE) expect(screen.getByLabelText(label)).not.toBeDisabled()
    caretAfter(editor, 'texte')
    await waitFor(() => {
      for (const label of [...BLOCKS, ...INLINE]) {
        expect(screen.getByLabelText(label)).not.toBeDisabled()
      }
    })
  })

  it('greys them for a selection running from a paragraph into a cell', async () => {
    const { view } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    editor.commands.setTextSelection({ from: 1, to: cellPos(editor) })
    await waitFor(() => {
      for (const label of BLOCKS) expect(screen.getByLabelText(label)).toBeDisabled()
    })
  })

  it('refuses an image pasted in a cell before uploading it, and says so', async () => {
    const { view, onImageUpload } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    caretAfter(editor, 'c')
    paste(editor, [png()])
    expect(onImageUpload).not.toHaveBeenCalled()
    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Une image ne peut pas aller dans une cellule de tableau. Placez-la hors du tableau.',
      })
    )
    expect(markdownOf(editor)).toBe(DOC)

    // Outside the table, the same paste is uploaded.
    caretAfter(editor, 'texte')
    paste(editor, [png()])
    expect(onImageUpload).toHaveBeenCalledTimes(1)
  })

  it('keeps the text of a paste mixing an image and lines, on one line', async () => {
    const { view, onImageUpload } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    caretAfter(editor, 'c')
    paste(editor, [png()], 'un\ndeux')
    expect(onImageUpload).not.toHaveBeenCalled()
    expect(markdownOf(editor)).toBe(DOC.replace('| c |', '| cun deux |'))
  })

  it('refuses an image dropped on a cell, and keeps the browser from opening it', async () => {
    const { view, onImageUpload } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    const cell = cellPos(editor)
    editor.view.posAtCoords = () => ({ pos: cell, inside: -1, affinity: 0 })
    const event = {
      clientX: 10,
      clientY: 10,
      dataTransfer: { files: [png()] },
      preventDefault: vi.fn(),
    } as unknown as DragEvent
    const handled = editor.view.someProp('handleDrop', (f) =>
      f(editor.view, event, editor.state.doc.slice(0, 0), false)
    )
    expect(handled).toBe(true)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(onImageUpload).not.toHaveBeenCalled()
    expect(notifications.show).toHaveBeenCalledTimes(1)
    expect(markdownOf(editor)).toBe(DOC)
  })

  it('uploads an image dropped outside a table (WEB-32, WEB-375)', async () => {
    const { view, onImageUpload } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    caretAfter(editor, 'texte')
    const paragraphEnd = editor.state.selection.to
    editor.view.posAtCoords = () => ({ pos: paragraphEnd, inside: -1, affinity: 0 })
    const event = {
      clientX: 10,
      clientY: 10,
      dataTransfer: { files: [png()] },
      preventDefault: vi.fn(),
    } as unknown as DragEvent
    const handled = editor.view.someProp('handleDrop', (f) =>
      f(editor.view, event, editor.state.doc.slice(0, 0), false)
    )
    expect(handled).toBe(true)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(onImageUpload).toHaveBeenCalledTimes(1)
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it('puts an image after the table when its place has become a cell while it uploaded', async () => {
    const { view, onImageUpload } = openWithUpload(DOC)
    const editor = await editorOf(view.container)
    let uploaded = (_: { id: string; fileName: string }) => {}
    onImageUpload.mockReturnValueOnce(new Promise((resolve) => (uploaded = resolve)))
    caretAfter(editor, 'texte')
    paste(editor, [png()])
    expect(onImageUpload).toHaveBeenCalledTimes(1)
    const { doc, tr, schema } = editor.state
    tr.wrap(doc.resolve(editor.state.selection.to).blockRange()!, [
      { type: schema.nodes.table },
      { type: schema.nodes.tableRow },
      { type: schema.nodes.tableHeader },
    ])
    act(() => editor.view.dispatch(tr))
    expect(notifications.show).not.toHaveBeenCalled()
    await act(async () => uploaded({ id: 'a1', fileName: 'capture.png' }))
    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({ message: fr['editor.imageAfterTable'] })
    )
    expect(notifications.show).toHaveBeenCalledTimes(1)
    const blocks: string[] = []
    editor.state.doc.forEach((node) => blocks.push(node.type.name))
    expect(blocks.slice(0, 3)).toEqual(['table', 'asset', 'table'])
    expect(markdownOf(editor)).toContain('a1')
  })
})

// docs/LEDGER_*.md WEB-409: a text written elsewhere (MCP, API, biketeam import) is not rewritten
// by the editor until the person changes something. Opening it used to mark a ride as modified.
describe('MarkdownEditor without an edit (WEB-409)', () => {
  // Not the editor's own shape: no blank line before the list, two lines of one paragraph.
  const LOOSE = 'Au programme :\n- une bosse\n- un café\n\nAppli Android\nAppli Garmin'
  // Ends with a list: Tiptap adds a paragraph after it at the first transaction.
  const LIST_LAST = 'Au programme :\n- une bosse\n- un café'
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)))

  // jsdom measures nothing: a toolbar button scrolls to the caret.
  beforeAll(() => {
    const none = () => [new DOMRect()] as unknown as DOMRectList
    const box = () => new DOMRect()
    Object.assign(Range.prototype, { getClientRects: none, getBoundingClientRect: box })
    Object.assign(Text.prototype, { getClientRects: none, getBoundingClientRect: box })
  })

  const editorElement = (value: string, onChange: (v: string) => void, disabled: boolean) => (
    <MantineProvider>
      <MarkdownEditor value={value} onChange={onChange} disabled={disabled} />
    </MantineProvider>
  )

  async function mount(value: string, disabled = false) {
    const onChange = vi.fn()
    const view = render(editorElement(value, onChange, disabled))
    const editor = await editorOf(view.container)
    await settle()
    const toggle = async (next: boolean) => {
      view.rerender(editorElement(value, onChange, next))
      await settle()
    }
    return { editor, onChange, toggle, view }
  }

  it.each([false, true])('says nothing when mounted (disabled: %s)', async (disabled) => {
    const { onChange, toggle } = await mount(LOOSE, disabled)
    expect(onChange).not.toHaveBeenCalled()
    await toggle(!disabled)
    await toggle(disabled)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('says nothing when the caret moves or the toolbar changes no text', async () => {
    const { editor, onChange } = await mount(LIST_LAST)
    act(() => {
      editor.commands.focus('start', { scrollIntoView: false })
      editor.commands.setTextSelection(3)
      editor.commands.toggleBold()
    })
    await settle()
    expect(onChange).not.toHaveBeenCalled()
  })

  // The paragraph an extension adds when the caret moves enters the history: undoing it is no edit.
  it('says nothing for an undo when nothing was written', async () => {
    const { editor, onChange } = await mount(LIST_LAST)
    act(() => void editor.commands.setTextSelection(3))
    act(() => void editor.commands.undo())
    await settle()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('says nothing for a text set from outside', async () => {
    const { editor, onChange, view } = await mount('Avant')
    view.rerender(editorElement(LIST_LAST, onChange, false))
    await settle()
    expect(markdownOf(editor)).toContain('un café')
    act(() => void editor.commands.setTextSelection(3))
    await settle()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('reports the first keystroke, then its undo', async () => {
    const { editor, onChange } = await mount(LOOSE)
    caretAfter(editor, 'bosse')
    typeText(editor, '!')
    await settle()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.lastCall?.[0]).toContain('une bosse!')
    act(() => void editor.commands.undo())
    await settle()
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange.mock.lastCall?.[0]).not.toContain('bosse!')
  })

  it('reports a toolbar action on an editor without focus', async () => {
    const { onChange } = await mount('Au programme')
    fireEvent.click(screen.getByLabelText(/Bullet list|Liste à puces|editor.toolbar.bulletList/))
    await settle()
    expect(onChange.mock.lastCall?.[0]).toBe('- Au programme')
  })

  it('reports a ticked task', async () => {
    const { view, onChange } = await mount('- [ ] pompe')
    fireEvent.click(view.container.querySelector('input[type="checkbox"]')!)
    await settle()
    expect(onChange.mock.lastCall?.[0]).toContain('[x] pompe')
  })

  it('reports an inserted image', async () => {
    const { editor, onChange } = await mount(LIST_LAST)
    act(() => void editor.commands.insertAsset({ id: 'a1', alt: 'x', size: 'medium' }))
    await settle()
    expect(onChange.mock.lastCall?.[0]).toContain('a1')
  })
})

// docs/LEDGER_*.md WEB-416: a text written elsewhere (MCP, API, biketeam import) keeps its single
// line breaks when the person changes something else in it.
describe('MarkdownEditor line breaks of a text written elsewhere (WEB-416)', () => {
  const TEXT = 'Au programme\n\nAppli Android\nAppli Garmin\n\n**un**\n**deux**'
  const BROKEN = 'Appli Android\\\nAppli Garmin\n\n**un**\\\n**deux**'
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)))

  it('keeps two lines as two after an edit elsewhere, then after its undo', async () => {
    const { editor, onChange } = await openEditor(TEXT)
    caretAfter(editor, 'programme')
    typeText(editor, '!')
    await settle()
    expect(onChange.mock.lastCall?.[0].trimEnd()).toBe(`Au programme!\n\n${BROKEN}`)
    act(() => void editor.commands.undo())
    await settle()
    expect(onChange.mock.lastCall?.[0].trimEnd()).toBe(`Au programme\n\n${BROKEN}`)
  })
})
