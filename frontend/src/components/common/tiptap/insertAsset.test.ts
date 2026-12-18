import { afterEach, describe, it, expect, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import { AssetNodeBase } from './AssetNodeBase'
import { imageFiles, uploadAndInsert } from './insertAsset'
import { markdownEditorExtensions } from './markdownExtensions'
import { markdownToEditor } from './markdownUtils'
import { TableRails, posInTableCell } from './tables'

function fileList(...files: File[]): FileList {
  return files as unknown as FileList
}

/** Just enough of an Editor to record where each asset lands; each insert advances by one. */
function fakeEditor() {
  const inserted: { pos: number; id: string; alt: string }[] = []
  const doc = { content: { size: 100 }, resolve: () => ({ depth: 0 }) }
  const state = { selection: { to: 0 }, doc }
  const editor = {
    isDestroyed: false,
    state,
    on: () => {},
    off: () => {},
    chain: () => {
      const chain = {
        focus: () => chain,
        insertContentAt: (pos: number, node: { attrs: { id: string; alt: string } }) => {
          inserted.push({ pos, id: node.attrs.id, alt: node.attrs.alt })
          state.selection.to = pos + 1
          return chain
        },
        run: () => true,
      }
      return chain
    },
  }
  return { editor: editor as unknown as Editor, inserted }
}

describe('imageFiles', () => {
  it('keeps images, including a HEIC handed over without a MIME type', () => {
    const photo = new File([''], 'a.jpg', { type: 'image/jpeg' })
    const heic = new File([''], 'IMG_1.HEIC', { type: '' })
    const pdf = new File([''], 'doc.pdf', { type: 'application/pdf' })
    expect(imageFiles(fileList(photo, heic, pdf))).toEqual([photo, heic])
  })

  it('is empty for no files at all', () => {
    expect(imageFiles(undefined)).toEqual([])
  })
})

describe('uploadAndInsert', () => {
  it('inserts each image after the previous one, in the order dropped', async () => {
    const { editor, inserted } = fakeEditor()
    const upload = vi.fn(async (file: File) => ({ id: file.name, fileName: `${file.name}.jpg` }))
    await uploadAndInsert(
      editor,
      10,
      [new File([''], 'one'), new File([''], 'two')],
      upload,
      vi.fn()
    )
    expect(inserted).toEqual([
      { pos: 10, id: 'one', alt: 'one' },
      { pos: 11, id: 'two', alt: 'two' },
    ])
  })

  it('skips a failed upload and goes on with the next one', async () => {
    const { editor, inserted } = fakeEditor()
    const upload = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'ok', fileName: 'ok.png' })
    await uploadAndInsert(editor, 5, [new File([''], 'bad'), new File([''], 'ok')], upload, vi.fn())
    expect(inserted).toEqual([{ pos: 5, id: 'ok', alt: 'ok' }])
  })
})

// docs/LEDGER_*.md WEB-315: the place an image was pasted at is followed while it uploads. Frozen, it
// cut another word in two, or fell in a table cell, where the net refuses the image.
describe('uploadAndInsert while the text changes (WEB-315)', () => {
  const TABLE = '| a | b |\n| --- | --- |\n| c | d |'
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
    editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  }

  /** Where [text] starts. */
  function start(text: string): number {
    let at = -1
    editor.state.doc.descendants((node, pos) => {
      const index = node.isText ? node.text!.indexOf(text) : -1
      if (at < 0 && index >= 0) at = pos + index
    })
    expect(at).toBeGreaterThan(0)
    return at
  }
  const end = (text: string) => start(text) + text.length

  /** The text's blocks, an image as `[id]`, the empty paragraphs left out. */
  function blocks(): string[] {
    const out: string[] = []
    editor.state.doc.forEach((node) => {
      if (node.type.name === 'asset') out.push(`[${node.attrs.id}]`)
      else if (node.type.name === 'table') out.push('table')
      else if (node.textContent) out.push(node.textContent)
    })
    return out
  }

  /** An upload during which the person goes on editing. */
  const uploadWhile = (...edits: (() => void)[]) =>
    vi.fn(async (file: File) => {
      await Promise.resolve()
      edits.shift()?.()
      return { id: file.name, fileName: `${file.name}.jpg` }
    })
  const images = (...names: string[]) => names.map((name) => new File([''], name))
  const type = (text: string, pos: number) =>
    editor.view.dispatch(editor.state.tr.insertText(text, pos))
  const erase = (text: string) =>
    editor.view.dispatch(editor.state.tr.delete(start(text), end(text)))

  it('lands where it was pasted once the text before it is gone, not in the table below', async () => {
    load(`une longue introduction\n\ncible\n\n${TABLE}`)
    const pasted = end('cible')
    const upload = uploadWhile(() => {
      erase('une longue introduction')
      // The frozen position is now in a cell: the net refused the image, without a word.
      expect(posInTableCell(editor.state.doc, pasted)).toBe(true)
    })
    const onRefused = vi.fn()
    await uploadAndInsert(editor, pasted, images('photo'), upload, onRefused)
    expect(blocks()).toEqual(['cible', '[photo]', 'table'])
    expect(onRefused).not.toHaveBeenCalled()
  })

  it('cuts no other word when text is added before it', async () => {
    load('avant\n\ncible\n\naprès')
    const upload = uploadWhile(() => type(' encore', end('avant')))
    await uploadAndInsert(editor, end('cible'), images('photo'), upload, vi.fn())
    expect(blocks()).toEqual(['avant encore', 'cible', '[photo]', 'après'])
  })

  it('stays before what is typed at the very place it was pasted', async () => {
    load('cible')
    const upload = uploadWhile(() => type(' suite', end('cible')))
    await uploadAndInsert(editor, end('cible'), images('photo'), upload, vi.fn())
    expect(blocks()).toEqual(['cible', '[photo]', ' suite'])
  })

  it('keeps two images in order, the text changing during each upload', async () => {
    load('avant\n\ncible\n\naprès')
    const upload = uploadWhile(
      () => type(' encore', end('avant')),
      () => erase('avant')
    )
    await uploadAndInsert(editor, end('cible'), images('une', 'deux'), upload, vi.fn())
    expect(blocks()).toEqual([' encore', 'cible', '[une]', '[deux]', 'après'])
  })

  /** The paragraph [text] is in made the only cell of a new table. */
  const wrapInCell = (text: string) => {
    const { doc, tr, schema } = editor.state
    tr.wrap(doc.resolve(start(text)).blockRange()!, [
      { type: schema.nodes.table },
      { type: schema.nodes.tableRow },
      { type: schema.nodes.tableHeader },
    ])
    editor.view.dispatch(tr)
  }

  it('goes after the table once its place is in a cell, says so once, and keeps the order', async () => {
    load(`cible\n\n${TABLE}`)
    const pasted = end('cible')
    // The paragraph it was pasted in is made a table's cell.
    const upload = uploadWhile(() => wrapInCell('cible'))
    const onMoved = vi.fn()
    await uploadAndInsert(editor, pasted, images('une', 'deux'), upload, onMoved)
    expect(blocks()).toEqual(['table', '[une]', '[deux]', 'table'])
    expect(upload).toHaveBeenCalledTimes(2)
    expect(onMoved).toHaveBeenCalledTimes(1)
  })

  it('goes after the table, before the text that follows it', async () => {
    load('cible\n\naprès')
    const upload = uploadWhile(() => wrapInCell('cible'))
    const onMoved = vi.fn()
    await uploadAndInsert(editor, end('cible'), images('photo'), upload, onMoved)
    expect(blocks()).toEqual(['table', '[photo]', 'après'])
    expect(onMoved).toHaveBeenCalledTimes(1)
  })

  it('stops following the text once done, even when an upload throws', async () => {
    load('cible')
    const off = vi.spyOn(editor, 'off')
    const on = vi.spyOn(editor, 'on')
    const upload = vi.fn().mockRejectedValue(new Error('réseau'))
    await expect(
      uploadAndInsert(editor, end('cible'), images('photo'), upload, vi.fn())
    ).rejects.toThrow('réseau')
    expect(on).toHaveBeenCalledTimes(1)
    expect(off).toHaveBeenCalledWith(...on.mock.calls[0])
  })
})
