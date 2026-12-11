import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  captureAnchor,
  focusAndReveal,
  revealNearest,
  REVEAL_TOP,
  withKeptScroll,
  withScrollToTop,
} from './reveal'

/** An element whose viewport rect is whatever the test says. */
function at(top: number, bottom: number) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  el.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) as DOMRect
  return el
}

describe('reveal', () => {
  let scrollBy: ReturnType<typeof vi.fn>
  beforeEach(() => {
    window.innerHeight = 800
    scrollBy = vi.fn()
    window.scrollBy = scrollBy as unknown as typeof window.scrollBy
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('does nothing when the target is in the band', () => {
    revealNearest(at(100, 300))
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('scrolls the least to bring a target above, or below, into the band', () => {
    revealNearest(at(10, 60))
    expect(scrollBy).toHaveBeenLastCalledWith({
      top: 10 - REVEAL_TOP,
      left: 0,
      behavior: 'instant',
    })
    revealNearest(at(700, 900))
    expect(scrollBy).toHaveBeenLastCalledWith({
      top: 900 - (800 - 16),
      left: 0,
      behavior: 'instant',
    })
  })

  it('takes the union of several elements', () => {
    revealNearest([at(150, 200), at(700, 850)])
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 850 - 784, left: 0, behavior: 'instant' })
  })

  it('aligns the first element, or the last one, when the union is taller than the band', () => {
    revealNearest([at(300, 400), at(1500, 1600)])
    expect(scrollBy).toHaveBeenLastCalledWith({
      top: 300 - REVEAL_TOP,
      left: 0,
      behavior: 'instant',
    })
    revealNearest([at(300, 400), at(1500, 1600)], { priority: 'last' })
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 1600 - 784, left: 0, behavior: 'instant' })
  })

  it('never calls scrollIntoView', () => {
    const spy = vi.fn()
    Element.prototype.scrollIntoView = spy
    const el = at(900, 1000)
    focusAndReveal(el)
    revealNearest(el)
    expect(spy).not.toHaveBeenCalled()
  })

  it('focuses without scrolling, then reveals', () => {
    const el = at(900, 1000)
    const focus = vi.spyOn(el, 'focus')
    focusAndReveal(el)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(scrollBy).toHaveBeenCalledTimes(1)
  })

  it('keeps an element where it was on the screen', () => {
    let top = 400
    const el = at(0, 0)
    el.getBoundingClientRect = () => ({ top, bottom: top + 40, height: 40 }) as DOMRect
    const anchor = captureAnchor(el)
    top = 520
    anchor.restore(el)
    expect(scrollBy).toHaveBeenCalledWith({ top: 120, left: 0, behavior: 'instant' })
  })

  it('merges the state of a navigation with the request to start at the top', () => {
    expect(withScrollToTop()).toEqual({ scrollToTop: true })
    expect(withScrollToTop({ a: 1 })).toEqual({ a: 1, scrollToTop: true })
  })

  it('merges the state of a navigation with the request to keep the scroll', () => {
    expect(withKeptScroll()).toEqual({ keepScroll: true })
    expect(withKeptScroll({ a: 1 })).toEqual({ a: 1, keepScroll: true })
  })
})
