import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RIDE_SHEET_FLAG_KEY,
  isRideSheetEnabled,
  setRideSheetEnabled,
  subscribeRideSheetFlag,
} from './rideSheetFlag'
import { memoryStorage } from '@/test/memoryStorage'

// The setup file replaces localStorage by inert mocks: a real in-memory one for this test.
vi.stubGlobal('localStorage', memoryStorage())

afterEach(() => {
  vi.stubGlobal('localStorage', memoryStorage())
})

describe('rideSheetFlag', () => {
  it('is on without a key, and with the key of the trial (WEB-256)', () => {
    expect(isRideSheetEnabled()).toBe(true)
    localStorage.setItem(RIDE_SHEET_FLAG_KEY, '1')
    expect(isRideSheetEnabled()).toBe(true)
  })

  it('records a browser going back to the previous form, and tells subscribers', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeRideSheetFlag(listener)
    setRideSheetEnabled(false)
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBe('0')
    expect(isRideSheetEnabled()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    setRideSheetEnabled(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('removes the key when the sheet is chosen again', () => {
    setRideSheetEnabled(false)
    setRideSheetEnabled(true)
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBeNull()
    expect(isRideSheetEnabled()).toBe(true)
  })

  it('is on when the storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied')
      },
    })
    expect(isRideSheetEnabled()).toBe(true)
  })

  it('keeps the choice in memory when the storage refuses the write', () => {
    const denied = () => {
      throw new Error('denied')
    }
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: denied, removeItem: denied })
    setRideSheetEnabled(true)
    expect(isRideSheetEnabled()).toBe(true)
    setRideSheetEnabled(false)
    expect(isRideSheetEnabled()).toBe(false)
  })
})
