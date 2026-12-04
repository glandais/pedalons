import { focusAndReveal } from '@/lib/reveal'

/** An element id, or a selector (starting with `#`, `.` or `[`). */
function resolve(idOrSelector: string) {
  return /^[#.[]/.test(idOrSelector)
    ? document.querySelector(idOrSelector)
    : document.getElementById(idOrSelector)
}

/**
 * Puts the focus back on an element by its id once React has put the screen right: a panel that
 * closes takes the focus it held with it, and the element that opened it may be gone. The focus
 * never scrolls by itself: the page moves the least that shows `reveal` (default the element).
 */
export function focusSoon(id: string, reveal?: string[]) {
  setTimeout(() => {
    const el = document.getElementById(id)
    focusAndReveal(el, reveal ? reveal.map(resolve) : (el ?? undefined))
  }, 0)
}
