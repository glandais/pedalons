import { afterEach, describe, expect, it, vi } from 'vitest'
import { focusSoon } from './focusSoon'

describe('focusSoon', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('focuses by id without letting the browser scroll', () => {
    vi.useFakeTimers()
    document.body.innerHTML = '<button id="b">b</button>'
    const button = document.getElementById('b') as HTMLButtonElement
    const focus = vi.spyOn(button, 'focus')
    focusSoon('b')
    expect(focus).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('does nothing for an id that is gone', () => {
    vi.useFakeTimers()
    expect(() => {
      focusSoon('nope')
      vi.runAllTimers()
    }).not.toThrow()
  })
})
