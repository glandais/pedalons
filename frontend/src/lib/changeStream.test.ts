import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChangeEventDto } from '@/api/dto'

const auth = vi.hoisted(() => ({
  state: { isAuthenticated: true, accessToken: 'tok' as string | null },
  listeners: new Set<() => void>(),
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: {
    getState: () => ({ ...auth.state, getToken: () => auth.state.accessToken }),
    subscribe: (l: () => void) => {
      auth.listeners.add(l)
      return () => auth.listeners.delete(l)
    },
  },
}))
vi.mock('@/lib/axiosInstance', () => ({ refreshAccessToken: vi.fn() }))

import { abortableSleep, createChangeStream, retryAfterMs, startChangeStream } from './changeStream'
import { reconnectDelayMs } from '@/lib/reconnectDelay'
import { refreshAccessToken } from '@/lib/axiosInstance'
import { QueryClient } from '@tanstack/react-query'

/** A response whose body the test feeds by hand. */
function liveResponse() {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) })
  return {
    response: new Response(body, { status: 200 }),
    send: (text: string) => controller.enqueue(encoder.encode(text)),
    end: () => controller.close(),
  }
}

const CHANGE: ChangeEventDto = { type: 'RIDE', team: 't', slug: 'r', id: '1', natures: ['EDITED'] }
const frame = (event: string, data: string) =>
  `content-type:text/plain\nevent:${event}\nid:1\ndata:${data}\n\n`

beforeEach(() => {
  vi.useFakeTimers()
  auth.state = { isAuthenticated: true, accessToken: 'tok' }
  auth.listeners.clear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup(fetchImpl: ReturnType<typeof vi.fn>, refresh = vi.fn(), batchWindowMs?: number) {
  const onChanges = vi.fn()
  const onResync = vi.fn()
  const onOpen = vi.fn()
  const stream = createChangeStream({
    getToken: () => auth.state.accessToken,
    refreshToken: refresh,
    onChanges,
    onResync,
    onOpen,
    fetch: fetchImpl as unknown as typeof fetch,
    random: () => 0,
    batchWindowMs,
  })
  return { stream, onChanges, onResync, onOpen, refresh }
}

describe('createChangeStream', () => {
  it('opens with the bearer token, reports the connection and hands over changes and resyncs', async () => {
    const live = liveResponse()
    const fetchImpl = vi.fn().mockResolvedValue(live.response)
    const { stream, onChanges, onResync, onOpen } = setup(fetchImpl, vi.fn(), 0)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/me/changes',
      expect.objectContaining({
        headers: { Authorization: 'Bearer tok', Accept: 'text/event-stream' },
      })
    )
    expect(onOpen).toHaveBeenCalledTimes(1)
    live.send(':ok\n\n')
    live.send(frame('change', JSON.stringify(CHANGE)))
    live.send(frame('resync', '{}'))
    live.send('event:change\ndata:not json\n\n')
    await vi.advanceTimersByTimeAsync(0)
    expect(onChanges).toHaveBeenCalledTimes(1)
    expect(onChanges).toHaveBeenCalledWith([CHANGE])
    expect(onResync).toHaveBeenCalledTimes(1)
    stream.close()
  })

  it('gathers a burst for 400 ms and hands each signal over once', async () => {
    const live = liveResponse()
    const { stream, onChanges } = setup(vi.fn().mockResolvedValue(live.response))
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    const other = { ...CHANGE, slug: 'r2', id: '2' }
    live.send(frame('change', JSON.stringify(CHANGE)))
    live.send(frame('change', JSON.stringify(other)))
    live.send(frame('change', JSON.stringify(CHANGE)))
    await vi.advanceTimersByTimeAsync(399)
    expect(onChanges).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(onChanges).toHaveBeenCalledTimes(1)
    expect(onChanges).toHaveBeenCalledWith([CHANGE, other])
    stream.close()
  })

  it('hands over the messages of a burst apart from the changes, and says whether it is up (MSG-2)', async () => {
    const live = liveResponse()
    const onChanges = vi.fn()
    const onMessages = vi.fn()
    const onLive = vi.fn()
    const stream = createChangeStream({
      getToken: () => 'tok',
      refreshToken: vi.fn(),
      onChanges,
      onMessages,
      onLive,
      onResync: vi.fn(),
      onOpen: vi.fn(),
      fetch: vi.fn().mockResolvedValue(live.response) as unknown as typeof fetch,
      random: () => 0,
    })
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(onLive).toHaveBeenLastCalledWith(true)
    live.send(frame('message', '{"conversationId":"c1","rev":4}'))
    live.send(frame('message', '{"conversationId":"c1","rev":5}'))
    await vi.advanceTimersByTimeAsync(400)
    expect(onChanges).not.toHaveBeenCalled()
    expect(onMessages).toHaveBeenCalledTimes(1)
    expect(onMessages.mock.calls[0][0]).toContainEqual({ conversationId: 'c1', rev: 5 })
    live.end()
    await vi.advanceTimersByTimeAsync(0)
    expect(onLive).toHaveBeenLastCalledWith(false)
    stream.close()
  })

  it('drops the pending signals on a resync and on close: everything is read again anyway', async () => {
    const live = liveResponse()
    const { stream, onChanges, onResync } = setup(vi.fn().mockResolvedValue(live.response))
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    live.send(frame('change', JSON.stringify(CHANGE)))
    live.send(frame('resync', '{}'))
    await vi.advanceTimersByTimeAsync(400)
    expect(onResync).toHaveBeenCalledTimes(1)
    expect(onChanges).not.toHaveBeenCalled()

    live.send(frame('change', JSON.stringify(CHANGE)))
    await vi.advanceTimersByTimeAsync(0)
    stream.close()
    await vi.advanceTimersByTimeAsync(400)
    expect(onChanges).not.toHaveBeenCalled()
  })

  it('opens only once however many times it is asked', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(liveResponse().response)
    const { stream } = setup(fetchImpl)
    stream.open()
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    stream.close()
  })

  it('on a 401 refreshes the token, then opens again at once with the new one', async () => {
    const live = liveResponse()
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(live.response)
    const refresh = vi.fn().mockImplementation(async () => {
      auth.state.accessToken = 'fresh'
      return { status: 'ok', token: 'fresh' }
    })
    const { stream, onOpen } = setup(fetchImpl, refresh)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(fetchImpl.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh')
    expect(onOpen).toHaveBeenCalledTimes(1)
    stream.close()
  })

  it('stops, without a second attempt, when the refresh is refused', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    const { stream, refresh } = setup(fetchImpl, vi.fn().mockResolvedValue({ status: 'refused' }))
    stream.open()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('retries after a delay when the refresh fails for want of a network, then reconnects', async () => {
    const live = liveResponse()
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(live.response)
    const refresh = vi
      .fn()
      .mockResolvedValueOnce({ status: 'failed' })
      .mockImplementationOnce(async () => {
        auth.state.accessToken = 'fresh'
        return { status: 'ok', token: 'fresh' }
      })
    const { stream, onOpen } = setup(fetchImpl, refresh)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenCalledTimes(1)
    stream.close()
  })

  it('treats a 401 right after a refresh as a failure to retry later, not a loop', async () => {
    const fetchImpl = vi.fn().mockImplementation(async () => new Response(null, { status: 401 }))
    const { stream, refresh } = setup(
      fetchImpl,
      vi.fn().mockResolvedValue({ status: 'ok', token: 'fresh' })
    )
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(refresh).toHaveBeenCalledTimes(1)
    stream.close()
  })

  it('waits Retry-After on a 503', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503, headers: { 'Retry-After': '30' } }))
      .mockResolvedValue(liveResponse().response)
    const { stream } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(29_000)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    stream.close()
  })

  it('tries again after a delay on a 429 of the rate limiter', async () => {
    const live = liveResponse()
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(live.response)
    const { stream, onOpen, refresh } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(999)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(refresh).not.toHaveBeenCalled()
    stream.close()
  })

  it('reconnects when the stream ends, and again after a network error, with growing delays', async () => {
    const first = liveResponse()
    const second = liveResponse()
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(first.response)
      .mockResolvedValueOnce(second.response)
    const { stream, onOpen } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(onOpen).toHaveBeenLastCalledWith(false)
    first.end()
    await vi.advanceTimersByTimeAsync(999)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenLastCalledWith(true)

    // The connection was accepted: the delay starts again from 1 s. A network error then doubles it.
    fetchImpl
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockRejectedValueOnce(new TypeError('offline'))
    second.end()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchImpl).toHaveBeenCalledTimes(4)
    stream.close()
  })

  it('reconnects when the connection falls silent', async () => {
    const fetchImpl = vi.fn().mockImplementation(async () => liveResponse().response)
    const { stream } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(70_000)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    stream.close()
  })

  it('close() aborts the request and cancels the reconnection', async () => {
    const fetchImpl = vi.fn().mockImplementation(async (_u: string, init: RequestInit) => {
      expect(init.signal).toBeDefined()
      return liveResponse().response
    })
    const { stream } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    const signal = fetchImpl.mock.calls[0][1].signal as AbortSignal
    stream.close()
    expect(signal.aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // Reopening starts a fresh connection.
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    stream.close()
  })

  it('does not open without a token', async () => {
    auth.state.accessToken = null
    const fetchImpl = vi.fn()
    const { stream } = setup(fetchImpl)
    stream.open()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('abortableSleep', () => {
  it('removes its abort listener when the delay runs out', async () => {
    const controller = new AbortController()
    const remove = vi.spyOn(controller.signal, 'removeEventListener')
    const done = vi.fn()
    void abortableSleep(1_000, controller.signal).then(done)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(done).toHaveBeenCalled()
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
  })

  it('ends at once, without a timer, on a signal already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const done = vi.fn()
    void abortableSleep(30_000, controller.signal).then(done)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toHaveBeenCalled()
  })

  it('ends when the signal aborts', async () => {
    const controller = new AbortController()
    const done = vi.fn()
    void abortableSleep(30_000, controller.signal).then(done)
    controller.abort()
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('delays', () => {
  it('grows from 1 s to 30 s with randomness, and reads Retry-After', () => {
    expect(reconnectDelayMs(0, () => 0)).toBe(1_000)
    expect(reconnectDelayMs(0, () => 0.999)).toBeLessThan(2_000)
    expect(reconnectDelayMs(2, () => 0)).toBe(4_000)
    expect(reconnectDelayMs(20, () => 0.5)).toBe(30_000)
    expect(retryAfterMs('7')).toBe(7_000)
    expect(retryAfterMs(null)).toBe(30_000)
    expect(retryAfterMs('soon')).toBe(30_000)
  })
})

describe('startChangeStream', () => {
  const setVisibility = (state: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  afterEach(() => setVisibility('visible'))

  it('closes when the tab is hidden, reopens when visible, closes on sign-out, never anonymous', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => liveResponse().response)
    )
    vi.mocked(refreshAccessToken).mockResolvedValue({ status: 'refused' })
    const fetchMock = vi.mocked(fetch)
    const stop = startChangeStream(new QueryClient())
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const signal = (fetchMock.mock.calls[0][1] as RequestInit).signal as AbortSignal

    setVisibility('hidden')
    expect(signal.aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const second = (fetchMock.mock.calls[1][1] as RequestInit).signal as AbortSignal

    auth.state = { isAuthenticated: false, accessToken: null }
    auth.listeners.forEach((l) => l())
    expect(second.aborted).toBe(true)

    // Signing in again reopens it
    auth.state = { isAuthenticated: true, accessToken: 'tok2' }
    auth.listeners.forEach((l) => l())
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    stop()
    vi.unstubAllGlobals()
  })

  it('spares the queries hydrated from the server render on the first connection, invalidates on the next', async () => {
    const first = liveResponse()
    const second = liveResponse()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(first.response).mockResolvedValue(second.response)
    )
    const client = new QueryClient()
    // Seeded before the stream starts, as `hydrate` does with the server's data
    client.setQueryData(['/api/teams/t/rides/r'], 1)
    client.setQueryData(['/api/auth/refresh'], 1)
    const stop = startChangeStream(client)
    await vi.advanceTimersByTimeAsync(0)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(false)

    first.end()
    // The delay is random (1 s to 2 s for the first reconnection)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['/api/auth/refresh'])?.isInvalidated).toBe(false)
    stop()
    vi.unstubAllGlobals()
  })

  it('reads a tab loaded in the background again when it is first looked at', async () => {
    // Loaded hidden at 9 h: the stream waits for the tab to show.
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    const fetchMock = vi.fn().mockImplementation(async () => liveResponse().response)
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient()
    client.setQueryData(['/api/teams/t/rides/r'], 1)
    client.setQueryData(['/api/auth/refresh'], 1)
    const stop = startChangeStream(client)
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).not.toHaveBeenCalled()

    // Looked at two hours later: its first connection is not fresh.
    vi.setSystemTime(Date.now() + 2 * 3600_000)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['/api/auth/refresh'])?.isInvalidated).toBe(false)
    stop()
    vi.unstubAllGlobals()
  })

  it('spares a tab loaded in the background and shown within seconds', async () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => liveResponse().response)
    )
    const client = new QueryClient()
    client.setQueryData(['/api/teams/t/rides/r'], 1)
    const stop = startChangeStream(client)
    await vi.advanceTimersByTimeAsync(1_000)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(false)
    stop()
    vi.unstubAllGlobals()
  })

  it('invalidates what a change names, and a resync invalidates every computed query', async () => {
    const live = liveResponse()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(live.response))
    const client = new QueryClient()
    client.setQueryData(['/api/teams/t/rides/r'], 1)
    client.setQueryData(['/api/teams/t/rides/r/weather'], 1)
    const stop = startChangeStream(client)
    await vi.advanceTimersByTimeAsync(0)
    live.send(frame('change', JSON.stringify({ ...CHANGE, natures: ['WEATHER'] })))
    await vi.advanceTimersByTimeAsync(400)
    expect(client.getQueryState(['/api/teams/t/rides/r/weather'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(false)
    live.send(frame('resync', '{}'))
    await vi.advanceTimersByTimeAsync(0)
    expect(client.getQueryState(['/api/teams/t/rides/r'])?.isInvalidated).toBe(true)
    stop()
    vi.unstubAllGlobals()
  })
})
