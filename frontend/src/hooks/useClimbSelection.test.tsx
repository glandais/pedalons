import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useClimbSelection } from './useClimbSelection'

afterEach(cleanup)

function setup(url: string, count: number, openAt?: (n: number) => string | undefined) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  )
  return renderHook(
    () => ({ selection: useClimbSelection(count, { openAt }), location: useLocation() }),
    { wrapper }
  )
}

describe('useClimbSelection (WEB-339, WEB-340)', () => {
  it('writes ?montee in place and keeps the other parameters', () => {
    const { result } = setup('/p?color=grade', 3)
    act(() => result.current.selection.openClimb(2, 'list'))
    expect(result.current.location.search).toBe('?color=grade&montee=2')
    expect(result.current.selection.open).toBe(2)
    act(() => result.current.selection.close())
    expect(result.current.location.search).toBe('?color=grade')
    expect(result.current.selection.open).toBeNull()
  })

  it('opens at the path openAt gives, as a replace', () => {
    const { result } = setup('/p?color=grade', 3, () => '/p/groupes/g1?montee=2')
    act(() => result.current.selection.openClimb(2, 'map'))
    expect(result.current.location.pathname).toBe('/p/groupes/g1')
    expect(result.current.location.search).toBe('?montee=2')
    expect(result.current.location.key).not.toBe('default')
  })

  it('writes in place when openAt has no path to give', () => {
    const { result } = setup('/p', 3, () => undefined)
    act(() => result.current.selection.openClimb(1, 'map'))
    expect(result.current.location.pathname).toBe('/p')
    expect(result.current.location.search).toBe('?montee=1')
  })

  it('reads a number beyond the climbs as none', () => {
    expect(setup('/p?montee=4', 3).result.current.selection.open).toBeNull()
    expect(setup('/p?montee=3', 3).result.current.selection.open).toBe(3)
    expect(setup('/p?montee=1', 0).result.current.selection.open).toBeNull()
  })

  it('reads the origin a followed link carries, once per history entry', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter
        initialEntries={[{ pathname: '/p', search: '?montee=1', state: { climbOrigin: 'list' } }]}
      >
        {children}
      </MemoryRouter>
    )
    const { result } = renderHook(() => useClimbSelection(3), { wrapper })
    expect(result.current.origin.current).toBe('list')
    act(() => result.current.close())
    expect(result.current.origin.current).toBeNull()
  })
})
