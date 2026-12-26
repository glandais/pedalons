import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorCode, type TeamDetailDto, type UserDto } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { useAuthStore } from '@/store/authStore'
import {
  getGetTeamDashboardQueryKey,
  getGetTeamQueryKey,
  getListTeamsQueryKey,
} from '@/api/endpoints/teams/teams'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  const actual = await importOriginal<typeof import('i18next')>()
  return { ...actual, default: Object.assign(Object.create(actual.default), { t: frenchT }) }
})
type Callbacks = {
  onSuccess?: () => void
  onError?: (error: unknown) => void
  onSettled?: () => void
}

const state = vi.hoisted(() => ({
  request: vi.fn(),
  withdraw: vi.fn(),
  accept: vi.fn(),
  decline: vi.fn(),
  report: vi.fn(),
  list: {} as { data?: unknown; isError?: boolean; refetch: () => void },
  listCalls: 0,
}))

vi.mock('@/api/endpoints/team-join-requests/team-join-requests', () => ({
  useRequestToJoin: () => ({ mutate: state.request, isPending: false }),
  useWithdrawJoinRequest: () => ({ mutate: state.withdraw, isPending: false }),
  useAcceptJoinRequest: () => ({ mutate: state.accept, isPending: false }),
  useDeclineJoinRequest: () => ({ mutate: state.decline, isPending: false }),
  useListJoinRequests: () => {
    state.listCalls += 1
    return state.list
  },
  getListJoinRequestsQueryKey: (slug: string) => ['join-requests', slug],
}))
vi.mock('@/api/endpoints/moderation/moderation', () => ({
  useReportContent: () => ({ mutate: state.report, isPending: false }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))

import { JoinRequestAction } from './JoinRequestAction'
import { TeamJoinRequestList } from './TeamJoinRequestList'

const team = (over: Record<string, unknown> = {}) =>
  ({
    id: 't1',
    slug: 'club',
    name: 'Les Vélos',
    visibility: 'PUBLIC',
    joinable: false,
    memberCount: 10,
    ...over,
  }) as unknown as TeamDetailDto

function wrap(node: ReactNode, client = new QueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <MemoryRouter>{node}</MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

function signIn(platformAdmin = false) {
  useAuthStore.setState({
    isInitialized: true,
    isAuthenticated: true,
    accessToken: 'at',
    user: {
      id: 'u1',
      displayName: 'Camille',
      platformRole: platformAdmin ? 'PLATFORM_ADMIN' : undefined,
    } as UserDto,
  })
}

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  signIn()
  for (const mock of [state.request, state.withdraw, state.accept, state.decline, state.report]) {
    mock.mockReset()
  }
  state.listCalls = 0
})
afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false, user: null, accessToken: null })
})

describe('JoinRequestAction (docs/LEDGER_*.md API-341)', () => {
  it('offers to ask when nothing was asked', () => {
    wrap(<JoinRequestAction team={team()} />)
    expect(button('Demander à rejoindre')).toBeInTheDocument()
  })

  it('sends an anonymous visitor to the sign-in page', () => {
    useAuthStore.setState({ isAuthenticated: false, user: null, accessToken: null })
    wrap(<JoinRequestAction team={team()} />)
    expect(screen.getByRole('link', { name: 'Demander à rejoindre' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says a request is pending, and withdraws it after a confirmation', async () => {
    wrap(<JoinRequestAction team={team({ joinRequest: { status: 'PENDING', createdAt: '' } })} />)
    expect(screen.getByText('Demande envoyée, en attente de réponse')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Demander à rejoindre' })).toBeNull()

    fireEvent.click(button('Retirer ma demande'))
    expect(state.withdraw).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Retirer ma demande' }))
    expect(state.withdraw).toHaveBeenCalledWith({ teamSlug: 'club' }, expect.anything())
  })

  it('gives the date after a refusal, with no button', () => {
    wrap(
      <JoinRequestAction
        team={team({
          joinRequest: {
            status: 'DECLINED',
            createdAt: '2026-12-01T10:00:00Z',
            retryAt: '2027-01-15T10:00:00Z',
          },
        })}
      />
    )
    expect(screen.getByText(/Votre demande n'a pas été acceptée.*2027/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    ['a member', { role: 'MEMBER' }],
    ['a private team', { visibility: 'TEAM' }],
    ['a team anyone joins', { joinable: true }],
  ])('shows nothing for %s', (_, over) => {
    wrap(<JoinRequestAction team={team(over)} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('withdrawing', () => {
  const pending = team({ joinRequest: { status: 'PENDING', createdAt: '' } })

  /** Withdraws over a cached team that the reread finds with this role. */
  async function withdrawnWith(role: 'MEMBER' | undefined) {
    const show = vi.spyOn(notifications, 'show')
    const client = new QueryClient()
    client.setQueryData<unknown>(getGetTeamQueryKey('club'), { role })
    client.setQueryData<unknown>(getListTeamsQueryKey(), {})
    client.setQueryData<unknown>(getGetTeamDashboardQueryKey('club'), {})
    let answered: unknown
    state.withdraw.mockImplementation((_: unknown, callbacks: Callbacks) => {
      answered = callbacks.onSuccess?.()
    })
    wrap(<JoinRequestAction team={pending} />, client)
    fireEvent.click(button('Retirer ma demande'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Retirer ma demande' }))
    await act(async () => {
      await answered
    })
    const invalidated = [getListTeamsQueryKey(), getGetTeamDashboardQueryKey('club')].map(
      (key) => client.getQueryState(key)?.isInvalidated
    )
    return { show, invalidated }
  }

  it('says the request is withdrawn', async () => {
    const { show, invalidated } = await withdrawnWith(undefined)
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Demande retirée.' }))
    expect(invalidated).toEqual([false, false])
    show.mockRestore()
  })

  it('says nothing when it had just been accepted, and rereads the memberships', async () => {
    const { show, invalidated } = await withdrawnWith('MEMBER')
    expect(show).not.toHaveBeenCalled()
    expect(invalidated).toEqual([true, true])
    show.mockRestore()
  })
})

describe('the request dialog', () => {
  const open = async () => {
    wrap(<JoinRequestAction team={team()} />)
    fireEvent.click(button('Demander à rejoindre'))
    return (await screen.findByRole('textbox', {
      name: 'Votre message (facultatif)',
    })) as HTMLTextAreaElement
  }

  it('caps the message at 280 characters and counts them', async () => {
    const box = await open()
    expect(box.maxLength).toBe(280)
    fireEvent.change(box, { target: { value: 'Bonjour' } })
    expect(screen.getByText(/7 \/ 280/)).toBeInTheDocument()
  })

  it('keeps the text after a failure', async () => {
    state.request.mockImplementation((_: unknown, callbacks: Callbacks) =>
      callbacks.onError?.(new Error('offline'))
    )
    const box = await open()
    fireEvent.change(box, { target: { value: 'Je roule le dimanche' } })
    fireEvent.click(button('Envoyer la demande'))
    expect(state.request).toHaveBeenCalledWith(
      { teamSlug: 'club', data: { message: 'Je roule le dimanche' } },
      expect.anything()
    )
    expect(box.value).toBe('Je roule le dimanche')
  })

  it('sends a blank message as no field', async () => {
    const box = await open()
    fireEvent.change(box, { target: { value: '   ' } })
    fireEvent.click(button('Envoyer la demande'))
    expect(state.request.mock.calls[0][0]).toEqual({ teamSlug: 'club', data: {} })
  })

  it('closes when the screen was out of date', async () => {
    state.request.mockImplementation((_: unknown, callbacks: Callbacks) =>
      callbacks.onError?.(
        new ApiClientError(409, { code: ErrorCode.TEAM_JOIN_REQUEST_TOO_SOON } as never)
      )
    )
    await open()
    await act(async () => {
      fireEvent.click(button('Envoyer la demande'))
    })
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})

const request = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  user: { id: `user-${id}`, displayName: `Personne ${id}` },
  createdAt: '2026-12-20T10:00:00Z',
  ...over,
})

function listOf(...requests: unknown[]) {
  state.list = {
    data: { requests, total: requests.length, page: 0, size: 50 },
    refetch: vi.fn(),
  }
}

const administered = (over: Record<string, unknown> = {}) => team({ role: 'ADMIN', ...over })

describe('TeamJoinRequestList', () => {
  it('is hidden with no request', () => {
    listOf()
    wrap(<TeamJoinRequestList team={administered()} />)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    [25, "Il ne reste aucune place dans l'offre Essentielle."],
    [24, "Il reste 1 place dans l'offre Essentielle."],
    [22, "Il reste 3 places dans l'offre Essentielle."],
  ])('counts the places left at %i members', (memberCount, text) => {
    listOf(request('a'))
    wrap(<TeamJoinRequestList team={administered({ memberCount, memberLimit: 25 })} />)
    expect(screen.getByRole('heading', { name: '1 demande' })).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Voir l'offre" })).toBeInTheDocument()
  })

  it('says nothing about places without a cap', () => {
    listOf(request('a'), request('b'))
    wrap(<TeamJoinRequestList team={administered()} />)
    expect(screen.getByRole('region', { name: '2 demandes' })).toBeInTheDocument()
    expect(screen.queryByText(/offre Essentielle/)).toBeNull()
  })

  it('closes « Accepter » on a full team, not to a platform admin', () => {
    listOf(request('a'))
    const full = administered({ memberCount: 25, memberLimit: 25 })
    wrap(<TeamJoinRequestList team={full} />)
    expect(button('Accepter')).toBeDisabled()
    expect(button('Accepter')).toHaveAccessibleDescription(
      "Il ne reste aucune place dans l'offre Essentielle."
    )
    expect(button('Refuser')).not.toBeDisabled()
    cleanup()

    signIn(true)
    wrap(<TeamJoinRequestList team={full} />)
    fireEvent.click(button('Accepter'))
    expect(state.accept).toHaveBeenCalledWith(
      { teamSlug: 'club', requestId: 'a' },
      expect.anything()
    )
  })

  it('shows a message holding HTML as text', () => {
    listOf(request('a', { message: '<b>gras</b>\nligne' }))
    wrap(<TeamJoinRequestList team={administered()} />)
    const text = screen.getByText(/<b>gras<\/b>/)
    expect(text.textContent).toBe('<b>gras</b>\nligne')
    expect(text.querySelector('b')).toBeNull()
    expect(text).toHaveStyle({ whiteSpace: 'pre-wrap' })
  })

  it('declines only after a confirmation', async () => {
    listOf(request('a'))
    wrap(<TeamJoinRequestList team={administered()} />)
    fireEvent.click(button('Refuser'))
    expect(state.decline).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Personne a saura que sa demande/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuser' }))
    expect(state.decline).toHaveBeenCalledWith(
      { teamSlug: 'club', requestId: 'a' },
      expect.anything()
    )
  })

  it('reports a request with its id, and says who will see it', async () => {
    listOf(request('a'))
    wrap(<TeamJoinRequestList team={administered()} />)
    fireEvent.click(button("Plus d'actions"))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Signaler cette demande' }))
    expect(
      await screen.findByRole('dialog', { name: 'Signaler cette demande' })
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/Seules les personnes ayant le rôle Administrateur/)
    ).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('radio')[0])
    fireEvent.click(button('Envoyer'))
    expect(state.report.mock.calls[0][0].data).toMatchObject({
      targetType: 'MEMBER',
      targetId: 'user-a',
      joinRequestId: 'a',
    })
  })

  it('offers a retry when the requests cannot be read', () => {
    const refetch = vi.fn()
    state.list = { isError: true, refetch }
    wrap(<TeamJoinRequestList team={administered()} />)
    fireEvent.click(button('Réessayer'))
    expect(refetch).toHaveBeenCalled()
  })
})
