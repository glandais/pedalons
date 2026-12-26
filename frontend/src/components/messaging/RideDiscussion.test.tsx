import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  ConversationDto,
  MessageDto,
  MessagesResponse,
  RideConversationsDto,
  RideDto,
  RideGroupDto,
} from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/store/authStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/store/authStore')>()),
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'me', displayName: 'Moi' }, isAuthenticated: true }),
}))

const api = vi.hoisted(() => ({
  ride: null as RideConversationsDto | null,
  open: vi.fn(),
  listMessages: vi.fn(),
  sendMessage: vi.fn(),
}))
vi.mock('@/api/endpoints/messaging/messaging', async (importOriginal) => {
  const { useMutation } = await import('@tanstack/react-query')
  return {
    ...(await importOriginal<typeof import('@/api/endpoints/messaging/messaging')>()),
    useGetRideConversations: () => ({ data: api.ride }),
    useOpenRideConversation: () => useMutation({ mutationFn: api.open }),
    listMessages: api.listMessages,
    sendMessage: api.sendMessage,
    markConversationRead: vi.fn().mockResolvedValue(undefined),
  }
})

import { ApiClientError } from '@/lib/apiError'
import { useMessagingStore } from '@/store/messagingStore'
import { RideDiscussion } from './RideDiscussion'

const conversation = (more: Partial<ConversationDto> = {}): ConversationDto => ({
  id: 'c1',
  teamSlug: 'np',
  teamName: 'N-Peloton',
  rideSlug: 'dimanche',
  rideName: 'Dimanche',
  rideDateTime: '2026-12-27T08:00:00Z',
  audience: 'TEAM',
  readerCount: 42,
  state: 'OPEN',
  canWrite: true,
  canModerate: false,
  lastSeq: 0,
  lastRev: 0,
  lastReadSeq: 0,
  unread: 0,
  followed: true,
  notifyLevel: 'MENTIONS',
  ...more,
})
const message = (seq: number, author: string, more: Partial<MessageDto> = {}): MessageDto => ({
  id: `m${seq}`,
  seq,
  rev: seq,
  kind: 'TEXT',
  author: { id: author, displayName: author },
  text: `texte ${seq}`,
  createdAt: '2026-12-26T18:00:00Z',
  ...more,
})
const page = (messages: MessageDto[]): MessagesResponse => ({
  messages: [...messages].reverse(),
  rev: messages.at(-1)?.rev ?? 0,
  firstSeq: 1,
  lastSeq: messages.at(-1)?.seq ?? 0,
  reset: false,
})

const GROUP = { id: 'g1', name: 'B' } as RideGroupDto
const RIDE = { slug: 'dimanche', groups: [GROUP] } as unknown as RideDto

function show(shown?: RideGroupDto) {
  return render(
    <MantineProvider>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RideDiscussion
          teamSlug="np"
          ride={RIDE}
          shown={shown}
          joinActions={<button>Rejoindre</button>}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}
const field = () => screen.findByRole('textbox')
const write = async (text: string) => {
  fireEvent.change(await field(), { target: { value: text } })
  fireEvent.keyDown(await field(), { key: 'Enter' })
}

beforeEach(() => {
  vi.clearAllMocks()
  useMessagingStore.setState({ pending: [], drafts: {}, live: true })
  api.listMessages.mockResolvedValue(page([message(1, 'Léa')]))
})
afterEach(cleanup)

/** The discussion of a ride in place of its comments, and the channel of the group shown (MSG-2). */
describe('RideDiscussion', () => {
  it('says above the field who will read', async () => {
    api.ride = {
      discussion: conversation(),
      canOpenDiscussion: true,
      readerCount: 42,
      groups: [],
    }
    show()
    expect(await screen.findByText('texte 1')).toBeInTheDocument()
    expect(screen.getByTestId('message-readers')).toHaveTextContent(
      'Lisible par toute l’équipe (42 personnes)'.replace('’', "'")
    )
  })

  it('shows a message at once, then as the server has it', async () => {
    api.ride = { discussion: conversation(), canOpenDiscussion: true, readerCount: 42, groups: [] }
    let answer!: (sent: MessageDto) => void
    api.sendMessage.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    show()
    await screen.findByText('texte 1')
    await write('Bonjour')
    expect(screen.getByTestId('pending-message')).toHaveTextContent('Bonjour')
    expect(await field()).toHaveValue('')
    const sent = message(2, 'me', { text: 'Bonjour' })
    api.listMessages.mockResolvedValue(page([sent]))
    answer(sent)
    await waitFor(() => expect(screen.queryByTestId('pending-message')).toBeNull())
    expect(screen.getAllByTestId('message')).toHaveLength(2)
  })

  it('keeps a message the network held back, and sends it again under the same id', async () => {
    api.ride = { discussion: conversation(), canOpenDiscussion: true, readerCount: 42, groups: [] }
    api.sendMessage.mockRejectedValueOnce(new Error('Network Error'))
    show()
    await screen.findByText('texte 1')
    await write('Bonjour')
    expect(await screen.findByText(/Hors réseau/)).toBeInTheDocument()
    api.sendMessage.mockResolvedValue(message(2, 'me', { text: 'Bonjour' }))
    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(screen.queryByTestId('pending-message')).toBeNull())
    const [first, second] = api.sendMessage.mock.calls.map((call) => call[1].clientId)
    expect(second).toBe(first)
  })

  it('says why a message was refused, and does not send it again by itself', async () => {
    api.ride = { discussion: conversation(), canOpenDiscussion: true, readerCount: 42, groups: [] }
    api.sendMessage.mockRejectedValue(
      new ApiClientError(429, {
        code: 'MESSAGE_RATE_LIMITED',
        message: 'Too many',
      } as ApiClientError['error'])
    )
    show()
    await screen.findByText('texte 1')
    await write('Bonjour')
    expect(await screen.findByText(/Beaucoup de messages en peu de temps/)).toBeInTheDocument()
    expect(api.sendMessage).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Abandonner' }))
    expect(screen.queryByTestId('pending-message')).toBeNull()
  })

  it('opens the channel of the group shown with its first message', async () => {
    api.ride = {
      canOpenDiscussion: true,
      readerCount: 42,
      groups: [{ groupId: 'g1', readable: true, canOpen: true, readerCount: 9 }],
    }
    api.open.mockResolvedValue(conversation({ id: 'c2', groupId: 'g1', groupName: 'B' }))
    api.sendMessage.mockResolvedValue(message(1, 'me'))
    show(GROUP)
    expect(screen.getByTestId('message-readers')).toHaveTextContent("l'organisation (9 personnes)")
    await write('On part à 8 h')
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalled())
    expect(api.open.mock.calls[0][0]).toEqual({
      teamSlug: 'np',
      rideSlug: 'dimanche',
      data: { groupId: 'g1' },
    })
    expect(api.sendMessage.mock.calls[0][0]).toBe('c2')
  })

  it('shows nothing of a channel one is not in, only the way in; the team’s stays at hand', async () => {
    api.ride = {
      discussion: conversation(),
      canOpenDiscussion: true,
      readerCount: 42,
      groups: [{ groupId: 'g1', readable: false, canOpen: false }],
    }
    show(GROUP)
    expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(api.listMessages).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: "Toute l'équipe" }))
    expect(await screen.findByText('texte 1')).toBeInTheDocument()
  })

  it('takes no message once closed, and still reads', async () => {
    api.ride = {
      discussion: conversation({ canWrite: false, state: 'LOCKED' }),
      canOpenDiscussion: false,
      readerCount: 42,
      groups: [],
    }
    show()
    expect(await screen.findByText('texte 1')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText(/L'organisation a fermé cette discussion/)).toBeInTheDocument()
  })

  it('names what is masked without its text or its author', async () => {
    api.listMessages.mockResolvedValue(
      page([message(1, 'x', { text: undefined, author: undefined, mask: 'DELETED' })])
    )
    api.ride = { discussion: conversation(), canOpenDiscussion: true, readerCount: 42, groups: [] }
    show()
    expect(await screen.findByText('Message supprimé')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions sur/ })).toBeNull()
  })

  it('renders nothing for who the server tells nothing', () => {
    api.ride = null
    show()
    expect(screen.queryByTestId('ride-discussion')).toBeNull()
  })
})
