import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { RideDto, RideGroupDto, RollCallDto, RollCallRequest } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  userId: 'me' as string,
  read: undefined as unknown,
  readError: null as unknown,
  sent: [] as { slug: string; groupId: string; marks: { userId: string; present: boolean }[] }[],
  answer: (() => Promise.resolve({})) as (body: unknown) => Promise<unknown>,
  warnings: [] as string[],
  reads: 0,
  signIn: (() => {}) as (userId: string) => void,
}))

vi.mock('@/store/authStore', () => ({
  selectUser: (s: { user: unknown }) => s.user,
  useAuthStore: Object.assign(
    (selector: (s: unknown) => unknown) => selector({ user: { id: state.userId } }),
    {
      getState: () => ({ user: state.userId ? { id: state.userId } : null }),
      subscribe: (listener: (s: unknown) => void) => {
        state.signIn = (userId: string) => {
          state.userId = userId
          listener({ user: { id: userId } })
        }
        return () => {}
      },
    }
  ),
}))
vi.mock('@mantine/notifications', () => ({
  notifications: { show: (n: { message: string }) => void state.warnings.push(n.message) },
}))
vi.mock('@/api/endpoints/rides/rides', () => ({
  getGetRideQueryKey: (t: string, r: string) => [`/api/teams/${t}/rides/${r}`],
  getGetRollCallQueryKey: (t: string, r: string, g: string) => [
    `/api/teams/${t}/rides/${r}/groups/${g}/roll-call`,
  ],
  markRollCall: (_team: string, slug: string, groupId: string, body: RollCallRequest) => {
    state.sent.push({ slug, groupId, marks: body.marks })
    return state.answer(body)
  },
  useGetRollCall: (t: string, r: string, g: string, options: { query: object }) =>
    useQuery({
      ...options.query,
      queryKey: [`/api/teams/${t}/rides/${r}/groups/${g}/roll-call`],
      queryFn: () => {
        state.reads += 1
        return state.readError ? Promise.reject(state.readError) : Promise.resolve(state.read)
      },
    }),
}))
vi.mock('@/components/ride/RideMessageModal', () => ({
  RideMessageModal: ({ initialGroupId }: { initialGroupId?: string }) => (
    <div data-testid="message-modal">{initialGroupId}</div>
  ),
}))

import i18next from 'i18next'
import { ApiClientError } from '@/lib/apiError'
import { frenchT } from '@/test/frenchT'
import {
  clearRollCallQueue,
  queueRollCallMark,
  readRollCallQueue,
  rollCallQueueSnapshot,
} from '@/lib/rollCallQueue'
import { makeQueryClient } from '@/lib/queryClient'
import { resetRollCallSync, startRollCallSync } from '@/lib/rollCallSync'
import { useMemoryStorage } from '@/test/memoryStorage'
import { RollCallButton } from './RollCallButton'
import { RollCallModal } from './RollCallModal'
import { useRollCallSync } from './useRollCall'

const NOW = new Date('2026-06-06T08:00:00Z')
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString()

const person = (id: string, displayName: string, present = false) => ({
  user: { id, displayName },
  present,
})
const list = (...people: ReturnType<typeof person>[]): RollCallDto => ({
  people: people as RollCallDto['people'],
  presentCount: people.filter((p) => p.present).length,
  closesAt: at(1000),
})

const GROUP = {
  id: 'g1',
  name: 'Rapide',
  startAt: at(60),
  countParticipants: 2,
  leader: { id: 'u1', displayName: 'Camille' },
  rollCall: { opensAt: at(-120), closesAt: at(1000) },
} as unknown as RideGroupDto

const RIDE = {
  slug: 'sortie',
  status: 'PUBLISHED',
  timezone: 'Europe/Paris',
  permissions: { canEdit: true },
  groups: [GROUP],
} as unknown as RideDto

const offline = () => Promise.reject(new Error('Network Error'))
const refusal = (code: string, status: number) =>
  Promise.reject(new ApiClientError(status, { code } as ApiClientError['error']))
/** The server after it took the ticks. */
const takes = (body: unknown) => {
  const marks = new Map((body as RollCallRequest).marks.map((m) => [m.userId, m.present]))
  state.read = list(
    ...(state.read as RollCallDto).people.map((p) =>
      person(p.user.id, p.user.displayName, marks.get(p.user.id) ?? p.present)
    )
  )
  return Promise.resolve(state.read)
}

let client: QueryClient
const wrap = (node: React.ReactNode) => (
  <MantineProvider>
    <QueryClientProvider client={client}>{node}</QueryClientProvider>
  </MantineProvider>
)

/** Lets the timers due in `ms` run, with what they await. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(ride = RIDE, group = GROUP) {
  const view = render(
    wrap(
      <RollCallModal teamSlug="np" rideSlug="sortie" ride={ride} group={group} onClose={() => {}} />
    )
  )
  await advance(10)
  return view
}

function Page() {
  const { pending, sendNow } = useRollCallSync('np', 'sortie', ['g1'])
  return (
    <button type="button" onClick={sendNow}>
      {pending}
    </button>
  )
}

const box = (name: string) => screen.getByRole('checkbox', { name: new RegExp(name) })
const checked = (name: string) => box(name).getAttribute('aria-checked') === 'true'
const count = () => screen.getByTestId('roll-call-count').textContent
const queued = (userId = 'me') => readRollCallQueue(userId).g1?.marks

describe('Roll call (API-348)', () => {
  let restore: () => void

  beforeEach(() => {
    restore = useMemoryStorage()
    vi.spyOn(i18next, 't').mockImplementation(frenchT as unknown as typeof i18next.t)
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    client = new QueryClient()
    state.userId = 'me'
    state.read = list(person('u1', 'Camille'), person('u2', 'Dominique'))
    state.readError = null
    state.sent = []
    state.answer = takes
    state.warnings = []
    state.reads = 0
  })

  afterEach(() => {
    cleanup()
    resetRollCallSync()
    clearRollCallQueue('me')
    clearRollCallQueue('other')
    client.clear()
    vi.useRealTimers()
    vi.restoreAllMocks()
    restore()
  })

  it('offers the button from `rollCall` and the clock, whatever the reader’s role', async () => {
    const button = () => screen.queryByRole('button', { name: 'Pointer les personnes' })
    const withWindow = (rollCall?: { opensAt: string; closesAt: string }) =>
      ({ ...GROUP, rollCall }) as RideGroupDto
    const view = render(wrap(<RollCallButton group={withWindow()} onOpen={() => {}} />))
    expect(button()).toBeNull()
    view.rerender(
      wrap(
        <RollCallButton group={withWindow({ opensAt: at(1), closesAt: at(2) })} onOpen={() => {}} />
      )
    )
    expect(button()).toBeNull()
    // The page left open sees it open, then close.
    await advance(60_000)
    expect(button()).not.toBeNull()
    await advance(60_000)
    expect(button()).toBeNull()
    expect(state.reads).toBe(0)
  })

  it('ticks and unticks, and sends the differences only', async () => {
    await open()
    expect(count()).toContain('0 / 2 personnes')
    expect(box('Camille').getAttribute('aria-label')).toBe('Camille, Capitaine')

    fireEvent.click(box('Dominique'))
    expect(checked('Dominique')).toBe(true)
    expect(count()).toContain('1 / 2 personnes')
    await advance(400)
    expect(state.sent).toEqual([
      { slug: 'sortie', groupId: 'g1', marks: [{ userId: 'u2', present: true }] },
    ])
    expect(queued()).toBeUndefined()
    expect(screen.queryByTestId('roll-call-modal-pending')).toBeNull()

    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(state.sent[1]!.marks).toEqual([{ userId: 'u2', present: false }])
    expect(checked('Dominique')).toBe(false)
  })

  it('keeps the tick offline, says it waits, and retries after 5, 15 then 60 s', async () => {
    state.answer = offline
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(state.sent).toHaveLength(1)
    expect(checked('Dominique')).toBe(true)
    expect(screen.getByTestId('roll-call-modal-pending').textContent).toBe(
      '1 pointage pas encore envoyé, gardé sur cet appareil.'
    )
    await advance(5_000)
    expect(state.sent).toHaveLength(2)
    await advance(15_000)
    expect(state.sent).toHaveLength(3)
    await advance(59_000)
    expect(state.sent).toHaveLength(3)
    state.answer = takes
    await advance(1_000)
    expect(state.sent).toHaveLength(4)
    expect(queued()).toBeUndefined()
    expect(state.warnings).toEqual([])
  })

  it('sends the queue of a reloaded page, and again when the network comes back', async () => {
    queueRollCallMark('me', 'g1', { teamSlug: 'np', rideSlug: 'ancien-nom' }, 'u2', true)
    state.answer = offline
    render(wrap(<Page />))
    await advance(10)
    // Sent to the ride's address of today.
    expect(state.sent).toEqual([
      { slug: 'sortie', groupId: 'g1', marks: [{ userId: 'u2', present: true }] },
    ])
    expect(screen.getByRole('button').textContent).toBe('1')
    state.answer = takes
    window.dispatchEvent(new Event('online'))
    await advance(10)
    expect(state.sent).toHaveLength(2)
    expect(screen.getByRole('button').textContent).toBe('0')
  })

  it('keeps a tick changed while the previous one was on its way', async () => {
    let release = () => {}
    state.answer = (body) =>
      new Promise((resolve) => {
        release = () => void resolve(takes(body))
      })
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    fireEvent.click(box('Dominique'))
    await advance(400)
    // One send at a time
    expect(state.sent).toHaveLength(1)
    state.answer = takes
    release()
    await advance(10)
    expect(checked('Dominique')).toBe(false)
    await advance(400)
    expect(state.sent[1]!.marks).toEqual([{ userId: 'u2', present: false }])
    expect(queued()).toBeUndefined()
  })

  it.each([
    ['ROLL_CALL_CLOSED', 409],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
  ])('gives up on %s, says how many ticks are lost and empties the queue', async (code, status) => {
    state.answer = () => refusal(code, status)
    await open()
    fireEvent.click(box('Camille'))
    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(state.warnings).toEqual(["2 pointages n'ont pas pu être enregistrés."])
    expect(queued()).toBeUndefined()
    await advance(120_000)
    expect(state.sent).toHaveLength(1)
  })

  it('says a person who left the group, and takes their tick out', async () => {
    state.answer = () => {
      state.read = list(person('u1', 'Camille'))
      return Promise.resolve(state.read)
    }
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(state.warnings).toEqual(['Dominique ne fait plus partie du groupe.'])
    expect(screen.queryByRole('checkbox', { name: /Dominique/ })).toBeNull()
    expect(queued()).toBeUndefined()
  })

  it('never reads nor sends another account’s queue', async () => {
    queueRollCallMark('other', 'g1', { teamSlug: 'np', rideSlug: 'sortie' }, 'u2', true)
    render(wrap(<Page />))
    await advance(10)
    expect(screen.getByRole('button').textContent).toBe('0')
    cleanup()
    await open()
    expect(checked('Dominique')).toBe(false)
    expect(state.sent).toEqual([])
    expect(queued('other')).toEqual({ u2: true })
  })

  it('drops an entry older than 30 days when read', () => {
    queueRollCallMark('me', 'g1', { teamSlug: 'np', rideSlug: 'sortie' }, 'u2', true)
    vi.setSystemTime(new Date(NOW.getTime() + 30 * 24 * 3600 * 1000 - 1000))
    expect(queued()).toEqual({ u2: true })
    vi.setSystemTime(new Date(NOW.getTime() + 31 * 24 * 3600 * 1000))
    expect(queued()).toBeUndefined()
    expect(window.localStorage.getItem('pedalons.rollCall.me')).toBeNull()
  })

  it('stores identifiers and ticks, never a name', async () => {
    state.answer = offline
    await open()
    fireEvent.click(box('Dominique'))
    await advance(10)
    const stored = window.localStorage.getItem('pedalons.rollCall.me')!
    expect(JSON.parse(stored).g1.marks).toEqual({ u2: true })
    expect(stored).not.toContain('Dominique')
    expect(rollCallQueueSnapshot('me')).not.toContain('Dominique')
  })

  it('holds the ticks in memory when the storage is refused, and says so', async () => {
    window.localStorage.setItem = () => {
      throw new DOMException('QuotaExceededError')
    }
    state.answer = offline
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(checked('Dominique')).toBe(true)
    expect(screen.getByTestId('roll-call-modal-pending').textContent).toContain(
      'Ce navigateur ne peut pas les garder : ne fermez pas la page.'
    )
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)
  })

  it('says an empty group, and offers a retry on a failed read', async () => {
    state.readError = new Error('Network Error')
    await open()
    expect(screen.queryByRole('checkbox')).toBeNull()
    state.readError = null
    state.read = list()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    await advance(10)
    expect(screen.getByText("Personne n'a rejoint ce groupe.")).toBeTruthy()
  })

  it('shows no name once the roll call is closed', async () => {
    client.setQueryData(['/api/teams/np/rides/sortie/groups/g1/roll-call'], state.read)
    state.readError = new ApiClientError(409, {
      code: 'ROLL_CALL_CLOSED',
    } as ApiClientError['error'])
    await open()
    expect(screen.getByText('Le pointage est fermé pour ce groupe.')).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('writes to the group, for who may change the ride and before the departure only', async () => {
    const write = () => screen.queryByRole('button', { name: 'Écrire au groupe' })
    await open({ ...RIDE, permissions: { canEdit: false } } as RideDto)
    expect(write()).toBeNull()
    cleanup()
    await open(RIDE, { ...GROUP, startAt: at(-1) } as RideGroupDto)
    expect(write()).toBeNull()
    cleanup()
    await open()
    fireEvent.click(write()!)
    expect(screen.getByTestId('message-modal').textContent).toBe('g1')
  })

  it('shows the last list again offline, after the dialog was closed (site’s own cache)', async () => {
    client = makeQueryClient()
    const view = await open()
    state.readError = new Error('Network Error')
    // A refetch that fails while the dialog is open, then a long while closed.
    await act(async () => void (await client.refetchQueries()))
    view.unmount()
    await advance(20 * 60_000)
    await open()
    expect(box('Dominique')).toBeTruthy()
  })

  it('drops the cached list once the server has refused it', async () => {
    client = makeQueryClient()
    const view = await open()
    state.readError = new ApiClientError(403, { code: 'FORBIDDEN' } as ApiClientError['error'])
    await act(async () => void (await client.refetchQueries()))
    view.unmount()
    await advance(10)
    expect(client.getQueryCache().getAll()).toEqual([])
  })

  it.each([
    ['answer', takes],
    ['refusal', () => refusal('FORBIDDEN', 403)],
  ])('keeps the queue when another account signs in before the %s', async (_, then) => {
    let release = () => {}
    state.answer = (body) =>
      new Promise((resolve, reject) => {
        release = () => void then(body).then(resolve, reject)
      })
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    state.userId = 'other'
    release()
    await advance(120_000)
    expect(state.sent).toHaveLength(1)
    expect(state.warnings).toEqual([])
    expect(queued('me')).toEqual({ u2: true })
    expect(queued('other')).toBeUndefined()
  })

  it('keeps the queue on a 4xx that is not the API’s (a proxy page)', async () => {
    state.answer = () =>
      Promise.reject(
        Object.assign(new Error('Request failed'), {
          isAxiosError: true,
          response: { status: 403 },
        })
      )
    await open()
    fireEvent.click(box('Dominique'))
    await advance(400)
    expect(queued()).toEqual({ u2: true })
    expect(state.warnings).toEqual([])
    await advance(5_000)
    expect(state.sent).toHaveLength(2)
  })

  it('sends the whole queue at startup and at sign-in, whatever the page', async () => {
    const ride = { teamSlug: 'np', rideSlug: 'sortie' }
    queueRollCallMark('me', 'g1', ride, 'u1', true)
    queueRollCallMark('me', 'g2', ride, 'u2', true)
    queueRollCallMark('other', 'g3', ride, 'u2', true)
    state.answer = () => Promise.resolve(list(person('u1', 'Camille'), person('u2', 'Dominique')))
    const stop = startRollCallSync(client)
    await advance(10)
    expect(state.sent.map((s) => s.groupId).sort()).toEqual(['g1', 'g2'])
    state.signIn('other')
    await advance(10)
    expect(state.sent.map((s) => s.groupId).sort()).toEqual(['g1', 'g2', 'g3'])
    stop()
  })

  it('purges at startup what is older than 30 days, of every account, and says it', async () => {
    const ride = { teamSlug: 'np', rideSlug: 'sortie' }
    queueRollCallMark('me', 'g1', ride, 'u1', true)
    queueRollCallMark('other', 'g2', ride, 'u1', true)
    queueRollCallMark('other', 'g2', ride, 'u2', false)
    vi.setSystemTime(new Date(NOW.getTime() + 31 * 24 * 3600 * 1000))
    const stop = startRollCallSync(client)
    await advance(10)
    expect(window.localStorage.length).toBe(0)
    expect(state.warnings.sort()).toEqual([
      "1 pointage n'a pas pu être enregistré.",
      "2 pointages n'ont pas pu être enregistrés.",
    ])
    expect(state.sent).toEqual([])
    stop()
  })
})
