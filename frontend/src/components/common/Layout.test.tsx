import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
const session = vi.hoisted(() => ({ signedIn: false, platformAdmin: false }))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: session.signedIn ? { displayName: 'Camille Durand' } : null,
    isAuthenticated: session.signedIn,
    logout: vi.fn(),
  }),
}))
vi.mock('@/store/authStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/store/authStore')>()),
  selectIsPlatformAdmin: () => session.platformAdmin,
}))
vi.mock('@/api/endpoints/server-version/server-version', () => ({
  useGetVersion: () => ({ data: undefined }),
}))
vi.mock('@/hooks/useNotifications', () => ({ useUnreadNotificationCount: () => 0 }))
vi.mock('@/lib/install/useInstallOffer', () => ({
  useInstallOffer: () => ({ offer: { kind: 'prompt' } }),
}))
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
  session.signedIn = false
  session.platformAdmin = false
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

// The burger's dot announces notifications: their entry comes before what is set once, and signing
// out closes the list (docs/LEDGER_*.md WEB-358).
describe('the phone drawer', () => {
  /** The drawer's entries after the main navigation, in order; the language field stands for the preferences. */
  function entries(after: string): string[] {
    const drawer = document.querySelector('.mantine-AppShell-navbar')!
    const all = Array.from(drawer.querySelectorAll('a, button, select')).map((e) =>
      e.tagName === 'SELECT' ? 'Langue' : (e.textContent ?? '')
    )
    return all.slice(all.indexOf(after) + 1).filter((label) => label !== '')
  }

  it('a member: the account first, installing and preferences after, signing out last', () => {
    session.signedIn = true
    session.platformAdmin = true
    renderLayout()
    expect(entries('Outils GPX')).toEqual([
      expect.stringContaining('Voir mon profil'),
      'Notifications',
      'Administration',
      'Signaler un problème',
      "Installer l'application",
      'Langue',
      'Se déconnecter',
    ])
  })

  it('a visitor: signing in right after the main navigation', () => {
    renderLayout()
    expect(entries('Fonctionnalités')).toEqual([
      'Se connecter',
      "Installer l'application",
      'Langue',
    ])
  })
})
