import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const auth = vi.hoisted(() => ({ value: {} }))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => auth.value }))
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { ProtectedRoute } from './ProtectedRoute'

function renderRoute(requireAuth: boolean) {
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={['/page']}>
        <Routes>
          <Route
            path="/page"
            element={
              <ProtectedRoute requireAuth={requireAuth} redirectTo="/elsewhere">
                content
              </ProtectedRoute>
            }
          />
          <Route path="/elsewhere" element="elsewhere" />
        </Routes>
      </MemoryRouter>
    </MantineProvider>
  )
}

/** The server gave no verdict on the session when the page loaded (docs/LEDGER_*.md WEB-392). */
describe('ProtectedRoute while the session is unreachable', () => {
  afterEach(cleanup)

  it('keeps a guarded page waiting, and says why, rather than going to the login', () => {
    auth.value = { isAuthenticated: false, isLoading: true, isSessionUnreachable: true }
    renderRoute(true)
    expect(screen.getByText('status.sessionUnreachable')).toBeTruthy()
    expect(screen.queryByText('elsewhere')).toBeNull()
  })

  it('leaves the login page usable', () => {
    auth.value = { isAuthenticated: false, isLoading: true, isSessionUnreachable: true }
    renderRoute(false)
    expect(screen.getByText('content')).toBeTruthy()
  })

  it('goes to the login once the server says there is no session', () => {
    auth.value = { isAuthenticated: false, isLoading: false, isSessionUnreachable: false }
    renderRoute(true)
    expect(screen.getByText('elsewhere')).toBeTruthy()
  })
})
