import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useTraceHighlight } from './useTraceHighlight'

// g1 and g2 ride the route item « a », g3 rides « b », g4 has no trace.
const ITEMS: Record<string, string> = { g1: 'a', g2: 'a', g3: 'b' }
const itemIdOf = (id: string) => ITEMS[id]

const setup = () =>
  renderHook(({ view }: { view?: string }) => useTraceHighlight(itemIdOf, view), {
    initialProps: { view: undefined as string | undefined },
  })

describe('useTraceHighlight (WEB-328)', () => {
  it("lights the map's hover without losing the choice", () => {
    const { result } = setup()
    act(() => result.current.chooseItem('a'))
    act(() => result.current.hoverItem('b'))
    expect(result.current.litItemId).toBe('b')
    expect(result.current.selectedItemId).toBe('a')
    act(() => result.current.hoverItem(null))
    expect(result.current.litItemId).toBe('a')
  })

  it('chooses on a click and drops the hover', () => {
    const { result } = setup()
    act(() => result.current.hoverItem('b'))
    act(() => result.current.chooseItem('a'))
    expect(result.current.highlightedItemId).toBeNull()
    expect(result.current.selectedItemId).toBe('a')
    expect(result.current.litItemId).toBe('a')
  })

  it("lights a child's trace through itemIdOf and drops the choice", () => {
    const { result } = setup()
    act(() => result.current.chooseItem('a'))
    act(() => result.current.hoverChild('g3'))
    expect(result.current.highlightedItemId).toBe('b')
    expect(result.current.selectedItemId).toBeNull()
    act(() => result.current.hoverChild(null))
    expect(result.current.litItemId).toBeNull()
  })

  it('lights nothing for a child without a trace, and keeps the choice', () => {
    const { result } = setup()
    act(() => result.current.chooseItem('a'))
    act(() => result.current.hoverChild('g4'))
    expect(result.current.highlightedItemId).toBeNull()
    expect(result.current.selectedItemId).toBe('a')
    expect(result.current.isChildLit('g4')).toBe(false)
  })

  it('lights together the children on the same item', () => {
    const { result } = setup()
    act(() => result.current.hoverChild('g1'))
    expect(result.current.isChildLit('g1')).toBe(true)
    expect(result.current.isChildLit('g2')).toBe(true)
    expect(result.current.isChildLit('g3')).toBe(false)
  })

  it('drops the hover and keeps the choice when the view changes', () => {
    const { result, rerender } = setup()
    rerender({ view: 'g1' })
    act(() => result.current.chooseItem('a'))
    act(() => result.current.hoverItem('b'))
    rerender({ view: 'g2' })
    expect(result.current.highlightedItemId).toBeNull()
    expect(result.current.selectedItemId).toBe('a')
  })

  it('clears nothing when no view is given', () => {
    const { result, rerender } = setup()
    act(() => result.current.hoverItem('b'))
    rerender({ view: undefined })
    expect(result.current.highlightedItemId).toBe('b')
  })
})
