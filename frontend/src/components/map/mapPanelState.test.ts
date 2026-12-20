import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markMenuDismissed, panelJustDismissed } from './mapPanelState'

describe('markMenuDismissed (WEB-369)', () => {
  let now = Date.now()
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(window, 'event')
  })

  /** Whether the map drops the click that follows a menu closed during an event of `type`. */
  const dropsAfter = (type: string) => {
    // Past the last mark, across the tests too.
    now += 10_000
    vi.setSystemTime(now)
    // The browser's own `window.event`, which the test environment does not keep up to date.
    Object.defineProperty(window, 'event', { configurable: true, value: new Event(type) })
    markMenuDismissed()
    return panelJustDismissed()
  }

  it('holds the click of the press that closed the menu', () => {
    expect(dropsAfter('mousedown')).toBe(true)
    expect(dropsAfter('touchstart')).toBe(true)
  })

  it('lets the next tap through when its own button or an item closed it', () => {
    expect(dropsAfter('click')).toBe(false)
  })
})
