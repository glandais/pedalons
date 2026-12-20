import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import type { AuthorizedApplicationDto } from '@/api/dto'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) =>
      options && 'application' in options ? `${key}:${options.application}` : key,
    i18n: { language: 'fr' },
  }),
}))

const state = vi.hoisted(() => ({ list: [] as AuthorizedApplicationDto[], mutate: vi.fn() }))

vi.mock('@/api/endpoints/oauth-applications/oauth-applications', () => ({
  getListMyAuthorizedApplicationsQueryKey: () => ['/api/users/me/authorized-applications'],
  useListMyAuthorizedApplications: () => ({ data: state.list, isLoading: false }),
  useRevokeMyAuthorizedApplicationByClientId: () => ({ mutate: state.mutate, isPending: false }),
}))
vi.mock('@/api/endpoints/users/users', () => ({
  getListPairedDevicesQueryKey: () => ['/api/users/me/devices'],
}))

import { AuthorizedApplicationsManager } from './AuthorizedApplicationsManager'

const APP: AuthorizedApplicationDto = {
  clientId: 'pdl_0123',
  applicationName: 'Carnet',
  scopes: ['OPENID', 'READ'],
  remembered: true,
  authorizedAt: '2026-12-01T08:00:00Z',
  lastUsedAt: '2026-12-10T08:00:00Z',
  activeSessions: 2,
  clientKind: 'REGISTERED',
}

function renderManager() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <AuthorizedApplicationsManager />
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('AuthorizedApplicationsManager', () => {
  beforeEach(() => {
    state.list = []
    state.mutate.mockReset()
  })
  afterEach(cleanup)

  it('says no application has access when none does', () => {
    renderManager()
    expect(screen.getByTestId('oauth-authorized-empty')).toBeInTheDocument()
  })

  it('lists the application, its identifier and one badge per scope', () => {
    state.list = [APP]
    renderManager()
    expect(screen.getByText('Carnet')).toBeInTheDocument()
    expect(screen.getByText('pdl_0123')).toBeInTheDocument()
    expect(screen.getByText('oauth.scopes.OPENID.short')).toBeInTheDocument()
    expect(screen.getByText('oauth.scopes.READ.short')).toBeInTheDocument()
    expect(screen.queryByText('oauth.authorized.notRemembered')).toBeNull()
  })

  it("names the built-in client as the platform's own", () => {
    state.list = [{ ...APP, clientId: 'pedalons:mcp', clientKind: 'BUILTIN', remembered: false }]
    renderManager()
    expect(screen.getByText('oauth.authorized.builtin')).toBeInTheDocument()
  })

  it('says who describes a metadata-document application', () => {
    state.list = [
      {
        ...APP,
        clientId: 'https://client.example.org/c.json',
        clientKind: 'METADATA_DOCUMENT',
        clientHost: 'client.example.org',
        remembered: false,
      },
    ]
    renderManager()
    expect(screen.getByText('oauth.authorized.describedBy')).toBeInTheDocument()
  })

  it('says when the consent is not remembered', () => {
    state.list = [{ ...APP, remembered: false }]
    renderManager()
    expect(screen.getByText('oauth.authorized.notRemembered')).toBeInTheDocument()
  })

  it('withdraws the access only once confirmed, for the application chosen', async () => {
    state.list = [APP, { ...APP, clientId: 'pdl_other', applicationName: 'Autre' }]
    renderManager()
    fireEvent.click(screen.getByLabelText('oauth.authorized.revokeLabel:Autre'))
    expect(state.mutate).not.toHaveBeenCalled()
    fireEvent.click(
      await screen.findByText('oauth.authorized.revoke', { selector: 'button *, button' })
    )
    expect(state.mutate).toHaveBeenCalledWith({ params: { clientId: 'pdl_other' } })
  })
})
