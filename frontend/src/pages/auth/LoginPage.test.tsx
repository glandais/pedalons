import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}))

const state = vi.hoisted(() => ({
  isAuthenticated: false,
  main: null as null | { name: string; url: string },
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: state.isAuthenticated }) }))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/components/auth/LoginForm', () => ({ LoginForm: () => <div data-testid="form" /> }))
vi.mock('@/config/appConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/appConfig')>()),
  getMainSite: () => state.main,
}))

import { LoginPage } from './LoginPage'

const replace = vi.fn()
const original = window.location

function renderAt(path: string, routerState?: unknown) {
  return render(
    <MantineProvider>
      <MemoryRouter
        initialEntries={[
          {
            pathname: path.split('?')[0],
            search: path.split('?')[1] ? `?${path.split('?')[1]}` : '',
            state: routerState,
          },
        ]}
      >
        <LoginPage />
      </MemoryRouter>
    </MantineProvider>
  )
}

describe('LoginPage on a team domain (docs/LEDGER_*.md API-269, WEB-317)', () => {
  beforeEach(() => {
    replace.mockReset()
    state.isAuthenticated = false
    state.main = { name: 'Pédalons', url: 'https://www.pedalons.fr' }
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, replace },
    })
  })
  afterEach(() => {
    cleanup()
    Object.defineProperty(window, 'location', { configurable: true, value: original })
  })

  it('shows the form on the main site', () => {
    state.main = null
    renderAt('/connexion')
    expect(screen.getByTestId('form')).toBeTruthy()
  })

  it('leaves for the central start with the next in browser space', async () => {
    renderAt('/connexion?next=%2Fsorties%2Fx')
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/api/auth/central/start?next=%2Fsorties%2Fx')
    )
    expect(screen.queryByTestId('form')).toBeNull()
  })

  it('comes back to the page the router came from', async () => {
    renderAt('/connexion', { from: { pathname: '/profil', search: '' } })
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/api/auth/central/start?next=%2Fprofil')
    )
  })

  it('opens the register step on request', async () => {
    renderAt('/connexion', { mode: 'register' })
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/api/auth/central/start?next=%2F&mode=register')
    )
  })

  it('a signed-in visitor goes on to its next', async () => {
    state.isAuthenticated = true
    renderAt('/connexion?next=%2Fprofil')
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/profil'))
  })

  it('shows the error card, and does not leave', () => {
    renderAt('/connexion?signin_error=expired&next=%2Fprofil')
    expect(screen.getByTestId('central-sign-in-error')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'auth.central.error.restart' }).getAttribute('href')
    ).toBe('/api/auth/central/start?next=%2Fprofil')
    expect(replace).not.toHaveBeenCalled()
  })
})
