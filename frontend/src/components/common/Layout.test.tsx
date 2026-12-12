import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, logout: vi.fn() }),
}))
vi.mock('@/api/endpoints/server-version/server-version', () => ({
  useGetVersion: () => ({ data: undefined }),
}))
vi.mock('@/hooks/useNotifications', () => ({ useUnreadNotificationCount: () => 0 }))
vi.mock('@/lib/install/useInstallOffer', () => ({ useInstallOffer: () => ({ offer: null }) }))
vi.mock('@/components/install/InstallBanner', () => ({ InstallBanner: () => null }))
vi.mock('@/components/install/InstallInstructionsModal', () => ({
  InstallInstructionsModal: () => null,
}))
vi.mock('@/components/notification/NotificationBell', () => ({ NotificationBell: () => null }))
vi.mock('./Breadcrumb', () => ({ Breadcrumb: () => null }))

import { Layout } from './Layout'

/** AppShell collapses its header through an inline `--app-shell-header-transform`. */
function headerCollapsed(): boolean {
  return Array.from(document.querySelectorAll('style[data-mantine-styles="inline"]')).some(
    (style) =>
      style.textContent?.includes('translateY(calc(var(--app-shell-header-height) * -1))') ?? false
  )
}

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true })
    window.dispatchEvent(new Event('scroll'))
  })
}

/** Down or up to `to` by steps, as a finger or a wheel would. */
function scrollBy(from: number, to: number, step = 20) {
  const sign = to > from ? 1 : -1
  for (let y = from + sign * step; sign * (to - y) > 0; y += sign * step) scrollTo(y)
  scrollTo(to)
}

function renderLayout() {
  const router = createMemoryRouter(
    [{ path: '/', element: <Layout />, children: [{ index: true, element: <div /> }] }],
    { initialEntries: ['/'] }
  )
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>
  )
}

afterEach(() => {
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true })
})

// Mantine 9 made useHeadroom return an object: `!pinned` on it kept the header on screen on
// every page (docs/LEDGER_*.md WEB-311).
describe('the site header', () => {
  it('folds away on scrolling down and comes back on scrolling up', () => {
    renderLayout()
    expect(headerCollapsed()).toBe(false)

    scrollBy(0, 150)
    expect(headerCollapsed()).toBe(false)

    scrollBy(150, 400)
    expect(headerCollapsed()).toBe(true)

    scrollBy(400, 300)
    expect(headerCollapsed()).toBe(false)
  })

  // With Mantine's default offset, folding dropped the main's padding: the page jumped 60 px up.
  it('folds away without moving the page; what sticks under it follows its visible height', () => {
    renderLayout()
    const main = document.querySelector('main')!
    const shell = main.parentElement!
    const padding = main.style.paddingTop
    expect(padding).toContain('--app-shell-header-height')
    expect(shell.style.getPropertyValue('--pdl-header-offset')).toBe(
      'var(--app-shell-header-height)'
    )

    scrollBy(0, 400)
    expect(headerCollapsed()).toBe(true)
    expect(main.style.paddingTop).toBe(padding)
    expect(shell.style.getPropertyValue('--pdl-header-offset')).toBe('0px')
  })
})
