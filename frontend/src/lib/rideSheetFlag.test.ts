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
  it('is off without a key', () => {
    expect(isRideSheetEnabled()).toBe(false)
  })

  it('writes the key and tells subscribers when switched on', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeRideSheetFlag(listener)
    setRideSheetEnabled(true)
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBe('1')
    expect(isRideSheetEnabled()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    setRideSheetEnabled(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('removes the key when switched off', () => {
    setRideSheetEnabled(true)
    setRideSheetEnabled(false)
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBeNull()
    expect(isRideSheetEnabled()).toBe(false)
  })

  it('is off when the storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied')
      },
    })
    expect(isRideSheetEnabled()).toBe(false)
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
