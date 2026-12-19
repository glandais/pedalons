import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AXIOS_INSTANCE } from '@/lib/axiosInstance'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { AppsPage } from './AppsPage'

const calls: string[] = []
let linkSent = false

beforeEach(() => {
  calls.length = 0
  linkSent = false
  AXIOS_INSTANCE.defaults.adapter = async (config) => {
    calls.push(`${config.method?.toUpperCase()} ${config.url}`)
    return {
      data: { signedUp: linkSent || config.method === 'post', linkSent },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }
})

afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false, accessToken: null, user: null })
})

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <AppsPage />
      </MantineProvider>
    </QueryClientProvider>
  )

describe('the Android beta on the apps page (docs/LEDGER_*.md API-299)', () => {
  it('a visitor sees no button and nothing is asked of the API', () => {
    renderPage()
    expect(screen.queryByRole('button', { name: 'Télécharger sur le Play Store' })).toBeNull()
    expect(calls).toEqual([])
  })

  it('a member signs up with the button, which gives way to the confirmation', async () => {
    useAuthStore.setState({ isInitialized: true, isAuthenticated: true, accessToken: 'at' })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Télécharger sur le Play Store' }))
    await waitFor(() => expect(screen.getByText('Demande enregistrée')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Télécharger sur le Play Store' })).toBeNull()
    expect(calls.filter((c) => c.startsWith('POST'))).toHaveLength(1)
  })

  it('once the link was sent, the button is the Play Store link', async () => {
    linkSent = true
    useAuthStore.setState({ isInitialized: true, isAuthenticated: true, accessToken: 'at' })
    renderPage()
    expect(
      await screen.findByRole('link', { name: 'Télécharger sur le Play Store' })
    ).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=fr.pedalons.mobile')
    expect(screen.queryByText('Demande enregistrée')).toBeNull()
  })
})
