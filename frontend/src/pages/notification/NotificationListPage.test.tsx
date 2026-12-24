import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { NotificationDto } from '@/api/dto'
import { NotificationChange, NotificationSubjectType, NotificationType } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))

const state = vi.hoisted(() => ({ items: [] as unknown[] }))

vi.mock('./notificationListData', () => ({
  useNotificationListData: () => ({
    filters: { page: 0, unreadOnly: false },
    setFilters: vi.fn(),
    totalPages: 1,
    notifications: {
      data: { items: state.items, total: state.items.length, unreadCount: 0 },
      refetch: vi.fn(),
      isPlaceholderData: false,
      isLoading: false,
      isError: false,
      isSuccess: true,
      isFetching: false,
      error: null,
      fetchStatus: 'idle',
      status: 'success',
    },
  }),
}))
vi.mock('@/hooks/useNotifications', () => ({
  useNotificationActions: () => ({
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    isMarkingAllRead: false,
  }),
}))
// The menu itself is the moderation's: a stand-in saying what it was given.
vi.mock('@/components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: (props: { targetId: string; notificationId?: string }) => (
    <button
      type="button"
      data-testid="message-menu"
      data-target={props.targetId}
      data-notification={props.notificationId}
    />
  ),
}))

import { NotificationListPage } from './NotificationListPage'

const notification = (overrides: Partial<NotificationDto>): NotificationDto => ({
  id: 'n1',
  type: NotificationType.RIDE_UPDATED,
  read: false,
  expired: false,
  createdAt: '2026-10-07T10:00:00Z',
  teamSlug: 'np',
  teamName: 'Nantes Pédale',
  subjectType: NotificationSubjectType.RIDE,
  subjectSlug: 'sortie',
  subjectName: 'Sortie du dimanche',
  changes: [],
  ...overrides,
})

describe('NotificationListPage, a message (NOTIF-33)', () => {
  afterEach(cleanup)

  it('offers to report it, beside the row and never inside its link', () => {
    state.items = [
      notification({
        id: 'msg',
        changes: [NotificationChange.MESSAGE],
        actorId: 'u1',
        actorName: 'Léa',
        excerpt: 'Côté parking.',
      }),
      notification({ id: 'other', changes: [NotificationChange.DATE_TIME] }),
    ]
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <NotificationListPage />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    const [menu, ...more] = screen.getAllByTestId('message-menu')
    expect(more).toHaveLength(0)
    expect(menu?.getAttribute('data-target')).toBe('u1')
    expect(menu?.getAttribute('data-notification')).toBe('msg')
    expect(menu?.closest('a')).toBeNull()
  })
})
