import { useRef } from 'react'

/**
 * The hidden `.gpx` input of a route form, opened by a button rather than shown as a field: the
 * « Importer un fichier GPX… » button and the chosen file's « Changer » share it, so the form
 * carries one GPX input whatever the state (docs/LEDGER_*.md WEB-236). A dialog dismissed without a
 * file calls nothing: the form stays as it was.
 */
export function useGpxFilePicker(onPick: (file: File) => void) {
  const inputRef = useRef<HTMLInputElement>(null)
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".gpx"
      hidden
      data-testid="gpx-file-input"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0]
        // Emptied, or choosing the same file again after removing it would fire nothing
        event.currentTarget.value = ''
        if (file) onPick(file)
      }}
    />
  )
  return { input, open: () => inputRef.current?.click() }
}
