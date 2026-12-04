import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { groupEditId } from './groupBlocks'
import { useSheetReveal } from './useSheetReveal'

function button(index: number, top: number) {
  const el = document.createElement('button')
  el.id = groupEditId(index)
  el.getBoundingClientRect = () => ({ top, bottom: top + 30, height: 30 }) as DOMRect
  document.body.appendChild(el)
  return el
}

describe('useSheetReveal', () => {
  beforeEach(() => {
    window.innerHeight = 800
    window.scrollBy = vi.fn() as unknown as typeof window.scrollBy
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('resolves a group by its key once the sheet is in order, never by a stale index', () => {
    // After the reorder the group `g2` sits at index 0 and `g0` at index 1
    const first = button(0, 100)
    const second = button(1, 200)
    const { result, rerender } = renderHook(
      ({ inOrder }) => useSheetReveal({ groupKeys: ['g2', 'g0', 'g1'], inOrder }),
      { initialProps: { inOrder: false } }
    )
    act(() => result.current.request({ key: 'g0', part: 'edit', focus: true }))
    // Out of order: nothing yet
    expect(document.activeElement).toBe(document.body)
    rerender({ inOrder: true })
    expect(document.activeElement).toBe(second)
    expect(document.activeElement).not.toBe(first)
  })

  it('waits while an import is under way, and only focuses a lost focus when asked', () => {
    const el = button(0, 100)
    const other = document.createElement('button')
    document.body.appendChild(other)
    other.focus()
    const { result, rerender } = renderHook(() =>
      useSheetReveal({ groupKeys: ['g0'], inOrder: true })
    )
    result.current.busy.current = true
    act(() =>
      result.current.request({ key: 'g0', part: 'edit', focus: true, onlyIfFocusLost: true })
    )
    expect(document.activeElement).toBe(other)
    result.current.busy.current = false
    rerender()
    // The focus is not lost: it stays where it is
    expect(document.activeElement).toBe(other)
    expect(el).not.toBe(document.activeElement)
  })
})
