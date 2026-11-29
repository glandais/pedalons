import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveRouterProfile, useRoutePlanner } from './useRoutePlanner'
import { RouterProfile } from '@/api/dto'

vi.mock('@/api/endpoints/router/router', () => ({ route: vi.fn(), lineElevation: vi.fn() }))
vi.mock('@/hooks/useRouterEngineOffers', () => ({ useRouterEngineOffers: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

const KEY = 'pedalons-router-profile'

describe('resolveRouterProfile', () => {
  it('prefers the session, then a valid stored value, then FASTBIKE', () => {
    expect(resolveRouterProfile(RouterProfile.GRAVEL, RouterProfile.MTB)).toBe(RouterProfile.GRAVEL)
    expect(resolveRouterProfile(undefined, RouterProfile.MTB)).toBe(RouterProfile.MTB)
    expect(resolveRouterProfile(undefined, 'nope')).toBe(RouterProfile.FASTBIKE)
  })
})

describe('useRoutePlanner initialProfile', () => {
  beforeEach(() => {
    // The shared setup stubs localStorage with no storage behind it: back it with a map.
    const store = new Map<string, string>([[KEY, JSON.stringify(RouterProfile.FASTBIKE)]])
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    })
  })

  it('uses the session profile without touching the remembered one', () => {
    const { result } = renderHook(() => useRoutePlanner({ initialProfile: RouterProfile.GRAVEL }))
    expect(result.current.routerProfile).toBe(RouterProfile.GRAVEL)
    expect(window.localStorage.getItem(KEY)).toBe(JSON.stringify(RouterProfile.FASTBIKE))
  })

  it('a choice replaces the session profile and is remembered', () => {
    const { result } = renderHook(() => useRoutePlanner({ initialProfile: RouterProfile.GRAVEL }))
    act(() => result.current.setRouterProfile(RouterProfile.MTB))
    expect(result.current.routerProfile).toBe(RouterProfile.MTB)
    expect(window.localStorage.getItem(KEY)).toBe(JSON.stringify(RouterProfile.MTB))
  })

  it('falls back to the remembered profile', () => {
    const { result } = renderHook(() => useRoutePlanner())
    expect(result.current.routerProfile).toBe(RouterProfile.FASTBIKE)
  })
})
