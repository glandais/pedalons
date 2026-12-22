import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClientProvider } from '@tanstack/react-query'
import type { NotificationDto } from '@/api/dto'
import { NotificationSubjectType, NotificationType } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))

const server = vi.hoisted(() => ({
  count: 0,
  items: [] as unknown[],
  listCalls: 0,
  /** Set: the list's answer waits for it. */
  gate: undefined as Promise<void> | undefined,
}))
vi.mock('@/lib/axiosInstance', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/axiosInstance')>()),
  axiosMutator: async ({ url }: { url: string }) => {
    if (url === '/api/notifications/unread-count') return { count: server.count }
    if (url !== '/api/notifications') throw new Error(`unexpected call: ${url}`)
    server.listCalls++
    const items = server.items
    await server.gate
    return { items, total: items.length, page: 0, size: 6 }
  },
}))

import {
  getCountMyUnreadNotificationsQueryKey,
  getListMyNotificationsQueryKey,
} from '@/api/endpoints/notifications/notifications'
import { makeQueryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/store/authStore'
import { NotificationBell } from './NotificationBell'

const notification = (id: string, subjectName: string) =>
  ({
    id,
    type: NotificationType.RIDE_REMINDER,
    read: false,
    expired: false,
    createdAt: '2026-10-07T10:00:00Z',
    teamSlug: 'np',
    teamName: 'Nantes Pédale',
    subjectType: NotificationSubjectType.RIDE,
    subjectSlug: id,
    subjectName,
    changes: [],
  }) as NotificationDto

const OLD = notification('n1', 'Sortie du dimanche')
const NEW = notification('n2', 'Sortie du mercredi')

/** The bell over the site's own client: its real three minutes of freshness. */
const renderBell = () => {
  const client = makeQueryClient()
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <NotificationBell />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  /** What the minute's poll does: the badge read again. */
  const poll = () =>
    act(() => client.refetchQueries({ queryKey: getCountMyUnreadNotificationsQueryKey() }))
  return { client, poll }
}
const bell = (unread: number) =>
  screen.findByRole('button', {
    name: unread === 1 ? 'Notifications, 1 non lue' : `Notifications, ${unread} non lues`,
  })

describe('NotificationBell (WEB-387)', () => {
  beforeEach(() => {
    Object.assign(server, { count: 1, items: [OLD], listCalls: 0, gate: undefined })
    useAuthStore.setState({ isAuthenticated: true })
  })
  afterEach(() => {
    cleanup()
    useAuthStore.setState({ isAuthenticated: false })
  })

  it('reads the list again at each opening, the former one shown meanwhile', async () => {
    renderBell()
    fireEvent.click(await bell(1))
    expect(await screen.findByText(/Sortie du dimanche/)).toBeInTheDocument()
    fireEvent.click(await bell(1))
    await waitFor(() => expect(screen.queryByText(/Sortie du dimanche/)).toBeNull())

    // One read elsewhere, one arrived: the badge does not move, so only the opening can tell
    server.items = [NEW, OLD]
    let answer!: () => void
    server.gate = new Promise((resolve) => (answer = resolve))
    fireEvent.click(await bell(1))
    expect(await screen.findByText(/Sortie du dimanche/)).toBeInTheDocument()
    expect(screen.queryByText(/Sortie du mercredi/)).toBeNull()
    answer()
    expect(await screen.findByText(/Sortie du mercredi/)).toBeInTheDocument()
  })

  it('makes the list of the notifications page stale when the badge changes', async () => {
    const { client, poll } = renderBell()
    const page = getListMyNotificationsQueryKey({ page: 0, size: 20 })
    client.setQueryData(page, { items: [OLD] } as never)
    await bell(1)
    await poll()
    expect(client.getQueryState(page)?.isInvalidated).toBe(false)

    server.count = 2
    await poll()
    await bell(2)
    expect(client.getQueryState(page)?.isInvalidated).toBe(true)
  })

  it('leaves a list just read alone when the badge gets its first value', async () => {
    const { client } = renderBell()
    const page = getListMyNotificationsQueryKey({ page: 0, size: 20 })
    client.setQueryData(page, { items: [OLD] } as never)
    await bell(1)
    expect(client.getQueryState(page)?.isInvalidated).toBe(false)
  })

  it('asks for no list while closed, even when the badge changes', async () => {
    const { poll } = renderBell()
    await bell(1)
    server.count = 2
    await poll()
    await bell(2)
    expect(server.listCalls).toBe(0)
  })
})
