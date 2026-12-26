import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ConversationDto, ConversationListResponse } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const state = vi.hoisted(() => ({ list: null as ConversationListResponse | null }))
vi.mock('@/hooks/useConversationList', () => ({
  useConversationList: () => ({ data: state.list, isLoading: false, isError: false }),
}))
vi.mock('@/api/endpoints/messaging/messaging', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/messaging/messaging')>()),
  useGetConversation: (id: string) => ({
    data: state.list?.items.find((item) => item.id === id),
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('@/components/messaging/ConversationThread', () => ({
  ConversationThread: () => <div data-testid="thread" />,
}))
vi.mock('@/components/messaging/ConversationMenu', () => ({ ConversationMenu: () => null }))

import { MessagesPage } from './MessagesPage'

const conversation = (id: string, more: Partial<ConversationDto>): ConversationDto => ({
  id,
  teamSlug: 'np',
  teamName: 'N-Peloton',
  rideSlug: id,
  rideName: `Sortie ${id}`,
  rideDateTime: '2026-12-27T08:00:00Z',
  audience: 'TEAM',
  state: 'OPEN',
  canWrite: true,
  canModerate: false,
  lastSeq: 3,
  lastRev: 3,
  lastReadSeq: 0,
  unread: 0,
  followed: false,
  notifyLevel: 'MENTIONS',
  lastMessageAt: '2026-12-26T18:00:00Z',
  lastMessage: {
    id: `m-${id}`,
    seq: 3,
    rev: 3,
    kind: 'TEXT',
    author: { id: 'u', displayName: 'Léa' },
    text: 'On part à 8 h',
    createdAt: '2026-12-26T18:00:00Z',
  },
  ...more,
})

function open(path: string, items: ConversationDto[]) {
  state.list = { items, unread: 0, otherUnread: false, available: true }
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/messages/:conversationId" element={<MessagesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

/** Every conversation by place, what one takes part in first (MSG-2). */
describe('MessagesPage', () => {
  afterEach(cleanup)

  it('lists the followed rides first, then the others by team', () => {
    open('/messages', [
      conversation('a', { teamName: 'Gravel' }),
      conversation('b', { followed: true, unread: 3, groupId: 'g', groupName: 'B' }),
    ])
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Mes sorties',
      'Gravel',
    ])
    const links = within(screen.getByRole('navigation')).getAllByRole('link')
    expect(links[0]).toHaveTextContent('Groupe B · Sortie b')
    expect(within(links[0]).getByLabelText('3 messages non lus')).toBeInTheDocument()
    expect(links[1]).toHaveTextContent('Léa : On part à 8 h')
    expect(screen.queryByTestId('thread')).toBeNull()
  })

  it('opens the conversation of the address, with the way to its ride', () => {
    open('/messages/a', [conversation('a', {})])
    expect(screen.getByTestId('thread')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir la sortie' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/np\/(sorties|rides)\/a$/)
    )
  })

  it('says a conversation one may not read is not available, without its name', () => {
    open('/messages/zz', [conversation('a', {})])
    expect(screen.queryByTestId('thread')).toBeNull()
    expect(screen.getByText('Conversation inaccessible')).toBeInTheDocument()
  })
})
