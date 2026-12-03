/**
 * Puts the focus back on an element by its id once React has put the screen right: a panel that
 * closes takes the focus it held with it, and the element that opened it may be gone.
 */
export function focusSoon(id: string) {
  setTimeout(() => document.getElementById(id)?.focus(), 0)
}
