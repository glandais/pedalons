import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { onlineManager, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { AXIOS_INSTANCE } from '@/lib/axiosInstance'
import { makeQueryClient } from '@/lib/queryClient'
import { BlockedUsers } from './BlockedUsers'

/** The real hook, held back by React Query itself (docs/LEDGER_*.md WEB-395). */
const originalAdapter = AXIOS_INSTANCE.defaults.adapter

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  onlineManager.setOnline(true)
  AXIOS_INSTANCE.defaults.adapter = originalAdapter
})

describe('the blocked people read offline', () => {
  it('says « Pas de connexion », then lists them once the network is back', async () => {
    AXIOS_INSTANCE.defaults.adapter = async (config) => ({
      status: 200,
      statusText: '',
      headers: {},
      config,
      data: { users: [{ id: 'u1', displayName: 'Camille' }] },
    })
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    onlineManager.setOnline(false)
    render(
      <QueryClientProvider client={makeQueryClient()}>
        <MantineProvider>
          <BlockedUsers />
        </MantineProvider>
      </QueryClientProvider>
    )
    expect(screen.getByText('Pas de connexion')).toBeTruthy()
    expect(screen.queryByText("Vous n'avez bloqué personne.")).toBeNull()
    vi.restoreAllMocks()
    act(() => onlineManager.setOnline(true))
    expect(await screen.findByText('Camille')).toBeTruthy()
  })
})
