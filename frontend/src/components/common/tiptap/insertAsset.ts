import type { Editor, EditorEvents } from '@tiptap/react'
import { posInTableCell } from './tables'

export type ImageUploadHandler = (file: File) => Promise<{ id: string; fileName: string } | null>

/**
 * Inserts an uploaded image at `pos` as an asset node, and returns the position right after it.
 *
 * Insert *at a position*, never over the selection: an asset node is an atom, and inserting one
 * leaves it selected. `insertContent` replaces the selection, so a second upload would silently
 * swap out the image the first one just added.
 */
export function insertAsset(
  editor: Editor,
  pos: number,
  asset: { id: string; fileName: string }
): number {
  editor
    .chain()
    .focus()
    .insertContentAt(pos, {
      type: 'asset',
      attrs: {
        id: asset.id,
        alt: asset.fileName.replace(/\.[^/.]+$/, ''), // Remove extension
        size: 'medium',
      },
    })
    .run()
  return editor.state.selection.to
}

/**
 * The images among dropped or pasted files — what the toolbar's file picker would have accepted
 * (`image/*`, plus HEIC/HEIF, which some systems hand over without a MIME type).
 */
export function imageFiles(files: FileList | null | undefined): File[] {
  return Array.from(files ?? []).filter(
    (file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name)
  )
}

/**
 * Uploads `files` one after the other and inserts each image where the previous one ended, so a
 * multi-image drop keeps its order. Sequential on purpose: each upload appends to the form's asset
 * list, and parallel writes would race on it. A failed upload is skipped; the handler reports it.
 *
 * The person goes on editing while a file uploads, so the place is followed through every change of
 * the text; what is typed at that very place goes after the image. Should it end up in a table cell,
 * which cannot hold an image, nothing more is inserted nor uploaded and `onRefused` tells the
 * person (docs/LEDGER_*.md WEB-315).
 */
export async function uploadAndInsert(
  editor: Editor,
  pos: number,
  files: File[],
  onImageUpload: ImageUploadHandler,
  onRefused: () => void
): Promise<void> {
  let at = pos
  const follow = ({ transaction, appendedTransactions }: EditorEvents['transaction']) => {
    for (const tr of [transaction, ...appendedTransactions]) at = tr.mapping.map(at, -1)
  }
  const inCell = () => posInTableCell(editor.state.doc, at)

  editor.on('transaction', follow)
  try {
    for (const file of files) {
      if (inCell()) return onRefused()
      const result = await onImageUpload(file)
      if (!result || editor.isDestroyed) continue
      if (inCell()) return onRefused()
      at = insertAsset(editor, at, result)
    }
  } finally {
    editor.off('transaction', follow)
  }
}
