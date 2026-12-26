import type { QueryClient } from '@tanstack/react-query'
import type { ChangeEventDto, MessageEventDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { refreshAccessToken, type RefreshResult } from '@/lib/axiosInstance'
import { invalidateComputedQueries, invalidateForChanges } from '@/lib/changeInvalidation'
import { applyMessageEvents, invalidateMessaging } from '@/lib/messaging/messagingCache'
import { useMessagingStore } from '@/store/messagingStore'
import { reconnectDelayMs } from '@/lib/reconnectDelay'
import { createSseParser } from '@/lib/sseParser'

const CHANGES_URL = '/api/me/changes'
/** The server pings every 25 s: a connection silent for this long is dead, whatever the socket says. */
const IDLE_TIMEOUT_MS = 70_000
/** What `Retry-After` is taken for when a 503 carries none or an unreadable one. */
const BUSY_RETRY_MS = 30_000
/** How long the signals of a burst are gathered before they are applied together, as the app does. */
const BATCH_WINDOW_MS = 400
/**
 * A page that opens its first connection within this delay of its start, never hidden meanwhile,
 * shows what it just loaded: its first connection spares it.
 */
const FRESH_PAGE_MS = 5_000

export interface ChangeStreamHandlers {
  /**
   * The change signals received during a batch window, each once (same type, team, object and
   * natures): the server sends them in bursts (a catch-up of thumbnails, a weather pass).
   */
  onChanges: (changes: ChangeEventDto[]) => void
  /** The `message` events of the same window: a conversation changed, or its reading mark (MSG-2). */
  onMessages?: (events: MessageEventDto[]) => void
  /** Whether the stream is up, each time that changes. */
  onLive?: (live: boolean) => void
  /** `resync`: signals may have been lost, read everything again. */
  onResync: () => void
  /**
   * The server accepted a connection. `reconnection` is false for the first one of the stream's
   * life (the page just loaded: what it shows is as fresh as the stream), true for every later one.
   */
  onOpen: (reconnection: boolean) => void
}

export interface ChangeStreamDeps extends ChangeStreamHandlers {
  getToken: () => string | null
  /** Renews the token: renewed, refused (session over) or failed (network, server down). */
  refreshToken: () => Promise<RefreshResult>
  fetch?: typeof fetch
  random?: () => number
  /** How long signals are gathered before `onChanges`; 0 hands each over at once. */
  batchWindowMs?: number
}

export interface ChangeStream {
  /** Opens the stream; nothing happens if it is already open or opening. */
  open: () => void
  /** Closes it, and cancels any reconnection under way. */
  close: () => void
}

/** `Retry-After` in seconds, as a delay in ms; the busy default for anything else. */
export function retryAfterMs(header: string | null): number {
  const seconds = header === null ? NaN : Number(header)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : BUSY_RETRY_MS
}

/**
 * Waits `ms`, or less if `signal` aborts (at once if it already has). The abort listener is removed
 * either way: one left behind per wait would pile up on a long-lived signal.
 */
export function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve()
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done, { once: true })
  })
}

/** Two signals naming the same object with the same natures call for the same reads. */
function changeKey(change: ChangeEventDto): string {
  return [
    change.type,
    change.team,
    change.slug,
    change.id,
    [...change.natures].sort().join(','),
  ].join('|')
}

function isChange(value: unknown): value is ChangeEventDto {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.type === 'string' && typeof v.id === 'string' && Array.isArray(v.natures)
}

function isMessageEvent(value: unknown): value is MessageEventDto {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).conversationId === 'string'
  )
}

/**
 * The client of `GET /api/me/changes` (API-243, ledger `WEB-248`): a `fetch` read as a stream, not
 * an `EventSource`, which cannot send the `Authorization` header (the token lives in memory).
 *
 * - **401**: the token expired (the server closes the stream with it, at most 15 min): refresh it
 *   and open again at once. If the server refuses the refresh the stream stops without redirecting
 *   — the next request of the page goes through the axios interceptor, which signs the person out.
 *   If the refresh merely fails (network not back after a wake-up) it is retried after a delay. A
 *   second 401 right after a successful refresh is a failure like another, with a delay.
 * - **503** (server full): wait `Retry-After`.
 * - **End of the stream, network error, silence**: open again after a growing random delay (1 s to
 *   30 s), back to zero as soon as a connection is accepted — a deploy ends every stream at once.
 */
export function createChangeStream(deps: ChangeStreamDeps): ChangeStream {
  const doFetch = deps.fetch ?? ((...args) => fetch(...args))
  const random = deps.random ?? Math.random
  const batchWindowMs = deps.batchWindowMs ?? BATCH_WINDOW_MS
  let controller: AbortController | null = null
  let connectedOnce = false
  const pending = new Map<string, ChangeEventDto>()
  let pendingMessages: MessageEventDto[] = []
  let flushTimer: ReturnType<typeof setTimeout> | undefined

  const sleep = abortableSleep

  function flush() {
    clearTimeout(flushTimer)
    flushTimer = undefined
    if (pending.size > 0) {
      const batch = [...pending.values()]
      pending.clear()
      deps.onChanges(batch)
    }
    if (pendingMessages.length > 0) {
      const batch = pendingMessages
      pendingMessages = []
      deps.onMessages?.(batch)
    }
  }

  /** Pending signals are dropped: a resync or the next connection reads everything again. */
  function discardPending() {
    clearTimeout(flushTimer)
    flushTimer = undefined
    pending.clear()
    pendingMessages = []
  }

  function enqueue(change: ChangeEventDto) {
    if (batchWindowMs <= 0) return deps.onChanges([change])
    const key = changeKey(change)
    if (!pending.has(key)) pending.set(key, change)
    // One timer, armed by the first signal: a steady burst is applied every window, never put off.
    flushTimer ??= setTimeout(flush, batchWindowMs)
  }

  function enqueueMessage(event: MessageEventDto) {
    if (batchWindowMs <= 0) return deps.onMessages?.([event])
    pendingMessages.push(event)
    flushTimer ??= setTimeout(flush, batchWindowMs)
  }

  /** Reads the body until it ends, fails or falls silent. */
  async function read(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    const parser = createSseParser((message) => {
      if (message.event === 'resync') {
        discardPending()
        return deps.onResync()
      }
      if (message.event !== 'change' && message.event !== 'message') return
      try {
        const change: unknown = JSON.parse(message.data)
        if (message.event === 'message') {
          if (isMessageEvent(change)) enqueueMessage(change)
        } else if (isChange(change)) enqueue(change)
      } catch {
        // A payload we cannot read is a signal we cannot act on; the next resync covers it.
      }
    })
    let idle: ReturnType<typeof setTimeout> | undefined
    const armIdle = () => {
      clearTimeout(idle)
      idle = setTimeout(() => void reader.cancel().catch(() => {}), IDLE_TIMEOUT_MS)
    }
    const onAbort = () => void reader.cancel().catch(() => {})
    signal.addEventListener('abort', onAbort, { once: true })
    try {
      armIdle()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        armIdle()
        parser.push(decoder.decode(value, { stream: true }))
      }
    } finally {
      clearTimeout(idle)
      signal.removeEventListener('abort', onAbort)
    }
  }

  async function run(signal: AbortSignal) {
    let attempt = 0
    let refreshedOn401 = false
    while (!signal.aborted) {
      let wait: number
      try {
        const token = deps.getToken()
        if (!token) return
        const response = await doFetch(CHANGES_URL, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          cache: 'no-store',
          signal,
        })
        if (response.status === 401 && !refreshedOn401) {
          refreshedOn401 = true
          const renewed = await deps.refreshToken()
          if (signal.aborted) return
          if (renewed.status === 'refused') return
          if (renewed.status === 'failed') {
            // The network is not back yet (a laptop waking up): try again later, 401 again included.
            refreshedOn401 = false
            wait = reconnectDelayMs(attempt++, random)
            await sleep(wait, signal)
          }
          continue
        }
        if (response.status === 503) {
          wait = retryAfterMs(response.headers.get('Retry-After'))
        } else if (!response.ok || !response.body) {
          wait = reconnectDelayMs(attempt++, random)
        } else {
          attempt = 0
          refreshedOn401 = false
          deps.onOpen(connectedOnce)
          connectedOnce = true
          deps.onLive?.(true)
          try {
            await read(response.body, signal)
          } finally {
            deps.onLive?.(false)
          }
          wait = reconnectDelayMs(attempt++, random)
        }
      } catch {
        // Network error, or the read cancelled by `close` or by the silence watchdog.
        if (signal.aborted) return
        wait = reconnectDelayMs(attempt++, random)
      }
      await sleep(wait, signal)
    }
  }

  return {
    open() {
      if (controller) return
      const own = new AbortController()
      controller = own
      void run(own.signal).finally(() => {
        if (controller === own) controller = null
      })
    },
    close() {
      controller?.abort()
      controller = null
      discardPending()
    },
  }
}

/**
 * Starts the change stream of the page (ledger `WEB-248`), for the lifetime of the page: open while
 * a person is signed in and the tab is visible, closed otherwise. Called from `entry-client.tsx`,
 * outside React, on purpose: a provider component mounted only in the browser would change the
 * tree the server rendered and shift every `useId` below it (see `AppProviders`). Never on the
 * server (no `window`), never anonymous (the endpoint answers 401).
 *
 * Every connection after the first, and every `resync`, invalidates the computed queries: the
 * stream only carries signals, and some may have been missed meanwhile. The first connection of a
 * page does not when the page was never hidden before it, or opens it within a few seconds of its
 * start: its queries were just loaded or hydrated from the server render, and reading them again
 * would double every page load (the short window before the stream opens is accepted;
 * « Réessayer » covers it). A tab loaded in the background and looked at hours later is read again
 * on its first connection (ledger `WEB-303`): nothing was listening meanwhile.
 */
export function startChangeStream(queryClient: QueryClient): () => void {
  if (typeof window === 'undefined') return () => {}
  const startedAt = Date.now()
  let hiddenSinceStart = document.visibilityState !== 'visible'
  const stream = createChangeStream({
    getToken: () => useAuthStore.getState().getToken(),
    refreshToken: refreshAccessToken,
    onChanges: (changes) => invalidateForChanges(queryClient, changes),
    onMessages: (events) => applyMessageEvents(queryClient, events),
    onLive: (live) => useMessagingStore.getState().setLive(live),
    onResync: () => {
      invalidateComputedQueries(queryClient)
      invalidateMessaging(queryClient)
    },
    onOpen: (reconnection) => {
      const fresh = !hiddenSinceStart || Date.now() - startedAt < FRESH_PAGE_MS
      if (reconnection || !fresh) {
        invalidateComputedQueries(queryClient)
        invalidateMessaging(queryClient)
      }
    },
  })
  const sync = () => {
    if (document.visibilityState !== 'visible') hiddenSinceStart = true
    const { isAuthenticated, accessToken } = useAuthStore.getState()
    if (isAuthenticated && accessToken && document.visibilityState === 'visible') stream.open()
    else stream.close()
  }
  const unsubscribe = useAuthStore.subscribe(sync)
  document.addEventListener('visibilitychange', sync)
  sync()
  return () => {
    unsubscribe()
    document.removeEventListener('visibilitychange', sync)
    stream.close()
  }
}
