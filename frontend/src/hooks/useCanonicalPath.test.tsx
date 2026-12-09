import { describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom'
import { useCanonicalPath } from './useCanonicalPath'

let current = ''
let go: NavigateFunction = () => {}

function Page({ canonical }: { canonical: string | undefined }) {
  useCanonicalPath(canonical)
  const location = useLocation()
  current = location.pathname
  go = useNavigate()
  return null
}

const mount = (path: string, canonical: string | undefined) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Page canonical={canonical} />
    </MemoryRouter>
  )

describe('useCanonicalPath', () => {
  it('moves an old address to the canonical one on the first data', () => {
    mount('/sorties/ancienne', '/sorties/nouvelle')
    expect(current).toBe('/sorties/nouvelle')
  })

  it('moves the open page when its object gets a new address under it (API-260)', () => {
    const view = mount('/sorties/r', '/sorties/r')
    expect(current).toBe('/sorties/r')
    view.rerender(
      <MemoryRouter initialEntries={['/sorties/r']}>
        <Page canonical="/sorties/r-nouvelle" />
      </MemoryRouter>
    )
    expect(current).toBe('/sorties/r-nouvelle')
  })

  it('does not send the visitor back when the URL moved before the data', () => {
    const view = mount('/sorties/a', '/sorties/a')
    act(() => {
      void go('/sorties/b')
    })
    // The data still describes « a » for a moment.
    view.rerender(
      <MemoryRouter initialEntries={['/sorties/a']}>
        <Page canonical="/sorties/a" />
      </MemoryRouter>
    )
    expect(current).toBe('/sorties/b')
  })
})
