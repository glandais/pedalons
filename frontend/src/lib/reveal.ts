import { HEADER_OFFSET } from '@/hooks/useScrollToListTop'

/** The top of the band a revealed element must lie in: the AppShell header plus a little air. */
export const REVEAL_TOP = HEADER_OFFSET
/** The sheet's footer is inline and Layout has no fixed bottom bar: only a little air. */
export const REVEAL_BOTTOM = 16

type Targets = Element | (Element | null)[] | null | undefined

function rectOf(
  els: Targets
): { top: number; bottom: number; first: DOMRect; last: DOMRect } | null {
  const list = (Array.isArray(els) ? els : [els]).filter((e): e is Element => !!e && e.isConnected)
  if (!list.length) return null
  const rects = list.map((e) => e.getBoundingClientRect())
  return {
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
    first: rects[0],
    last: rects[rects.length - 1],
  }
}

/**
 * The least vertical window scroll that brings the union of the elements into the band
 * [REVEAL_TOP, innerHeight - REVEAL_BOTTOM]. Nothing when already inside. When the union is taller
 * than the band, the first element's top is aligned at REVEAL_TOP (`priority: 'last'` aligns the
 * last element's bottom instead). Only the window moves: `scrollIntoView` and a plain `focus()`
 * can also scroll an `overflow: hidden` ancestor (each block's Paper) or the page sideways.
 */
export function revealNearest(els: Targets, opts?: { priority?: 'first' | 'last' }): void {
  const r = rectOf(els)
  if (!r) return
  const bandTop = REVEAL_TOP
  const bandBottom = window.innerHeight - REVEAL_BOTTOM
  let dy = 0
  if (r.bottom - r.top > bandBottom - bandTop) {
    dy = opts?.priority === 'last' ? r.last.bottom - bandBottom : r.first.top - bandTop
  } else if (r.top < bandTop) {
    dy = r.top - bandTop
  } else if (r.bottom > bandBottom) {
    dy = r.bottom - bandBottom
  }
  if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, left: 0, behavior: 'instant' })
}

/** Focus without letting the browser scroll, then reveal the target (or the element itself). */
export function focusAndReveal(el: HTMLElement | null, reveal?: Targets): void {
  if (!el) return
  el.focus({ preventScroll: true })
  revealNearest(reveal ?? el)
}

/**
 * Records an element's viewport top before a change; `restore(next)` scrolls the window so that
 * `next` is back at the same screen position (vertical only), then reveals it.
 */
export function captureAnchor(el: Element | null): { restore(next: Element | null): void } {
  const top = el?.getBoundingClientRect().top
  return {
    restore(next) {
      if (top === undefined || !next || !next.isConnected) return
      const dy = next.getBoundingClientRect().top - top
      if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, left: 0, behavior: 'instant' })
      revealNearest(next)
    },
  }
}

/** A navigation state that asks Layout to start the new screen at the top, even on the same path. */
export function withScrollToTop(state?: object | null): { scrollToTop: true } {
  return { ...(state ?? {}), scrollToTop: true }
}

/**
 * A navigation state that asks Layout to leave the scroll where it is on a new path (docs/LEDGER_*.md
 * WEB-310): choosing a group on a ride's page changes the path, not the screen.
 */
export function withKeptScroll(state?: object | null): { keepScroll: true } {
  return { ...(state ?? {}), keepScroll: true }
}

/**
 * Keeps an element at the screen position it has now while the page settles around it (a route
 * card that loads, answers that change above): every change of the page's size scrolls back by the
 * drift. Ends after `ms`, when the element is gone, or at the first scroll, key or touch by a person.
 */
export function holdAnchor(el: Element, ms = 1500): void {
  if (typeof ResizeObserver === 'undefined') return
  const top = el.getBoundingClientRect().top
  const stop = () => {
    clearTimeout(timer)
    observer.disconnect()
    for (const type of EVENTS) window.removeEventListener(type, stop)
  }
  const observer = new ResizeObserver(() => {
    if (!el.isConnected) return stop()
    const dy = el.getBoundingClientRect().top - top
    if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, left: 0, behavior: 'instant' })
  })
  const timer = setTimeout(stop, ms)
  observer.observe(document.body)
  for (const type of EVENTS) window.addEventListener(type, stop, { once: true, passive: true })
}

const EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
