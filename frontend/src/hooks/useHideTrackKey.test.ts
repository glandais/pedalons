import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useHideTrackKey } from './useHideTrackKey'

function press(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }))
  })
}

describe('useHideTrackKey', () => {
  it('toggles on "h"', () => {
    const { result } = renderHook(() => useHideTrackKey())
    press('h')
    expect(result.current[0]).toBe(true)
    press('H')
    expect(result.current[0]).toBe(false)
  })

  it('ignores "h" when disabled — a finger in the fullscreen planner has no control to undo it (WEB-202)', () => {
    const { result } = renderHook(() => useHideTrackKey(false))
    press('h')
    expect(result.current[0]).toBe(false)
  })
})
