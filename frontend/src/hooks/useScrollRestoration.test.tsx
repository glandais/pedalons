import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollRestoration } from './useScrollRestoration'

function Page() {
  useScrollRestoration()
  return null
}

describe('useScrollRestoration', () => {
  const scrollTo = vi.fn()
  const scrolledTo = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true })
    window.dispatchEvent(new Event('scroll'))
  }
  beforeEach(() => {
    scrollTo.mockClear()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000)
  })
  afterEach(() => {
    scrolledTo(0)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  // The same component on every path, as a ride and its groups (docs/LEDGER_*.md WEB-310)
  const mount = () => {
    const router = createMemoryRouter([{ path: '*', element: <Page /> }], {
      initialEntries: ['/ride'],
    })
    render(<RouterProvider router={router} />)
    return (to: string | number) =>
      act(async () => {
        await (typeof to === 'number' ? router.navigate(to) : router.navigate(to))
      })
  }

  it('leaves the first load alone', () => {
    mount()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('brings an entry back where it was left', async () => {
    const go = mount()
    scrolledTo(900)
    await go('/ride/group')
    scrolledTo(300)
    await go(-1)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 900)
  })

  it('brings an entry left at the top back to the top', async () => {
    const go = mount()
    await go('/ride/group')
    scrolledTo(900)
    await go(-1)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })
})
