/** The last value of each field changed before hydration: its text, or whether it was ticked. */
export type EarlyInput = ReadonlyMap<HTMLInputElement | HTMLTextAreaElement, string | boolean>

/**
 * Gives React what was typed or ticked in the server markup before it adopted it (docs/LEDGER_*.md
 * WEB-374). By then a controlled field shows React's own state again, and React ignores an event
 * whose value is the one it last saw: the value is therefore changed to another one first through
 * the element (what React watches), then set behind it, on the prototype.
 *
 * A field React has replaced is left alone. Returns whether any field was given back.
 */
export function replayEarlyInput(early: EarlyInput): boolean {
  let replayed = false
  for (const [field, value] of early) {
    if (!field.isConnected || field.disabled || field.readOnly) continue
    if (typeof value === 'boolean') {
      const box = field as HTMLInputElement
      box.checked = !value
      box.click()
    } else {
      const prototype =
        field instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype
      const caret = field === document.activeElement
      field.value = value === '' ? ' ' : ''
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value)
      field.dispatchEvent(new Event('input', { bubbles: true }))
      // Setting a value sends the caret to the start in some browsers. Not every type has one.
      if (caret && field.selectionStart !== null)
        field.setSelectionRange(value.length, value.length)
    }
    replayed = true
  }
  return replayed
}
