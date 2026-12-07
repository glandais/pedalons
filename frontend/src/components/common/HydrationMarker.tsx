import { useEffect } from 'react'

declare global {
  interface Window {
    /**
     * Set by the inline script of index.html: stops holding early presses and returns the button last
     * pressed, if any.
     */
    __releaseEarlyClick?: () => HTMLElement | null
  }
}

/**
 * Marks `<html data-hydrated>` once the first client render is committed (docs/LEDGER_*.md WEB-35).
 *
 * The last sibling of the tree, so its effect runs after every other effect of that commit: from
 * then on the server markup is React's, and a click reaches its handler. Before it, a node can
 * already carry React's `__reactProps` (set while the hydration render is still in progress) and a
 * click on it is lost — which is what the e2e helper `hydrated()` waits past. Client-side only: an
 * effect never runs on the server, so the SSR document cannot claim it. Rendering without
 * hydration (`createRoot`, no dehydrated state) sets it too, after its first commit.
 *
 * It then presses the button that was pressed too early, if any (docs/LEDGER_*.md WEB-36): the
 * inline script of index.html held that click back. Only the last one, so that tapping a menu button
 * twice while nothing answers does not open and close it. A button React has replaced or disabled
 * meanwhile is left alone.
 */
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true'
    const pressed = window.__releaseEarlyClick?.()
    if (pressed?.isConnected) pressed.click()
  }, [])
  return null
}
