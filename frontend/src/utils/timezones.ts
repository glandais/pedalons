import { useSyncExternalStore } from 'react'
import { supportedZone } from './zoneLabel'

/** Every IANA zone the browser knows, canonical names only (no aliases such as Asia/Calcutta). */
export const TIMEZONE_OPTIONS: readonly string[] = Intl.supportedValuesOf('timeZone')

/**
 * The browser's own zone, or `null` when it does not know it: Chrome then answers `Etc/Unknown`, a
 * name its own `Intl` refuses, and formatting any date in it throws (docs/LEDGER_*.md WEB-430).
 * The one place that reads the browser's zone to format with.
 */
export function browserTimezone(): string | null {
  return supportedZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? null
}

const noSubscription = () => () => {}
const noZoneOnServer = () => null

/**
 * The browser's own zone, read only once hydrated (null on the server, on the hydration render
 * and in a browser that does not know its zone): the server rendering the page has its own zone, not the visitor's, and a field
 * prefilled with it would not match the markup the client hydrates.
 */
export function useBrowserTimezone(): string | null {
  return useSyncExternalStore(noSubscription, browserTimezone, noZoneOnServer)
}
