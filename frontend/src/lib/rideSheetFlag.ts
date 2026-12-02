/**
 * Whether this browser uses the ride sheet instead of the previous ride form. Temporary: it goes
 * with the previous form (docs/LEDGER_*.md WEB-256).
 *
 * Kept in this browser's storage only, no account setting, no route. Touches no browser global at
 * import: the SSR bundle imports it.
 */

export const RIDE_SHEET_FLAG_KEY = 'pedalons-ride-sheet'

const listeners = new Set<() => void>()

/** The choice kept in memory when the storage refused it: it then lasts until the page is left. */
let memory: boolean | null = null

export function isRideSheetEnabled(): boolean {
  if (memory !== null) return memory
  try {
    return localStorage.getItem(RIDE_SHEET_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

export function setRideSheetEnabled(on: boolean): void {
  try {
    if (on) localStorage.setItem(RIDE_SHEET_FLAG_KEY, '1')
    else localStorage.removeItem(RIDE_SHEET_FLAG_KEY)
    memory = null
  } catch {
    // Storage refused (private mode, quota): the choice lasts until the page is left.
    memory = on
  }
  for (const listener of listeners) listener()
}

/**
 * `useSyncExternalStore` subscription to this tab's changes. The `storage` event is deliberately
 * not listened to: another tab switching would remount the form under the typing hands, and what
 * was typed would be lost.
 */
export function subscribeRideSheetFlag(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
