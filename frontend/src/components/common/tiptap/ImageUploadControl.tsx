import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { RichTextEditor, useRichTextEditorContext } from '@mantine/tiptap'
import { IconPhoto } from '@tabler/icons-react'
import { Loader } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useEditorState } from '@tiptap/react'
import { uploadAndInsert, type ImageUploadHandler } from './insertAsset'
import { posInTableCell, selectionTouchesTable } from './tables'

export interface ImageUploadControlProps {
  onImageUpload: ImageUploadHandler
  isUploading?: boolean
}

export function ImageUploadControl({ onImageUpload, isUploading }: ImageUploadControlProps) {
  const { t } = useTranslation()
  const { editor } = useRichTextEditorContext()
  const inputRef = useRef<HTMLInputElement>(null)

  const handleClick = () => {
    inputRef.current?.click()
  }

  // A cell cannot hold an image: the button is greyed there (docs/LEDGER_*.md WEB-315).
  const inTable =
    useEditorState({
      editor,
      selector: ({ editor }) => !!editor && selectionTouchesTable(editor.state),
    }) ?? false

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !editor) return
    const refuse = () => notifications.show({ message: t('editor.imageInTable'), color: 'yellow' })
    // The caret may have moved into a table while the file picker was open: upload nothing,
    // the net would refuse the image and the file would stay orphaned on the server.
    if (posInTableCell(editor.state.doc, editor.state.selection.to)) {
      refuse()
      e.target.value = ''
      return
    }

    const moved = () =>
      notifications.show({ message: t('editor.imageAfterTable'), color: 'yellow' })
    await uploadAndInsert(editor, editor.state.selection.to, [file], onImageUpload, moved)
    // Reset input to allow selecting the same file again
    e.target.value = ''
  }

  return (
    <>
      <RichTextEditor.Control
        onClick={handleClick}
        disabled={isUploading || inTable}
        aria-label={t('editor.image')}
        title={t('editor.image')}
      >
        {isUploading ? <Loader size={16} /> : <IconPhoto size={16} />}
      </RichTextEditor.Control>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />
    </>
  )
}
