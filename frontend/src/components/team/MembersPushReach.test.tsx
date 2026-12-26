import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PushReachDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const locale = vi.hoisted(() => ({ current: 'fr' as 'fr' | 'en' }))
vi.mock('@/config/locale-context', () => ({ getCurrentLocale: () => locale.current }))
const http = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('@/lib/axiosInstance', () => ({ axiosMutator: http.request }))

import { MembersPushReach } from './MembersPushReach'

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

async function renderBlock(reach: () => Promise<PushReachDto>) {
  http.request.mockImplementation(reach)
  const view = render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <MembersPushReach teamSlug="club" />
      </MantineProvider>
    </QueryClientProvider>
  )
  await vi.waitFor(() => expect(client.isFetching()).toBe(0))
  return view
}

describe('MembersPushReach (NOTIF-34)', () => {
  const writeText = vi.fn()
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

  beforeEach(() => {
    client.clear()
    http.request.mockReset()
    locale.current = 'fr'
    writeText.mockReset().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })
  afterEach(() => {
    cleanup()
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('says how many members get push notifications, and why the others do not', async () => {
    await renderBlock(() => Promise.resolve({ available: true, total: 60, reachable: 40 }))
    expect(
      screen.getByRole('heading', {
        name: 'Au moins 40 membres sur 60 reçoivent les notifications push',
      })
    ).toBeInTheDocument()
    expect(screen.getByText(/^Les autres n'ont pas activé le push/)).toBeInTheDocument()
    expect(http.request.mock.calls[0][0]).toMatchObject({
      url: '/api/teams/club/members/push-reach',
    })
  })

  it.each([
    ['a withheld number', () => Promise.resolve({ available: true, total: 6 })],
    ['push unavailable', () => Promise.resolve({ available: false, total: 60 })],
    ['a failed read', () => Promise.reject(new Error('500'))],
  ])('shows no block at all with %s', async (_, reach) => {
    await renderBlock(reach)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    ['fr', '/aide/regler-ses-notifications'],
    ['en', '/help/set-up-notifications'],
  ] as const)('copies the address of the help article in %s', async (language, path) => {
    locale.current = language
    await renderBlock(() => Promise.resolve({ available: true, total: 60, reachable: 40 }))
    await act(async () => {
      screen.getByRole('button', { name: "Copier le lien d'aide" }).click()
    })
    expect(writeText).toHaveBeenCalledWith(window.location.origin + path)
    expect(screen.getByRole('button', { name: 'Lien copié' })).toBeInTheDocument()
  })
})
