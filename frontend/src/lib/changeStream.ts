import type { QueryClient } from '@tanstack/react-query'
import type { ChangeEventDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { refreshAccessToken, type RefreshResult } from '@/lib/axiosInstance'
import { invalidateComputedQueries, invalidateForChange } from '@/lib/changeInvalidation'
import { createSseParser } from '@/lib/sseParser'

const CHANGES_URL = '/api/me/changes'
/** The server pings every 25 s: a connection silent for this long is dead, whatever the socket says. */
const IDLE_TIMEOUT_MS = 70_000
const BACKOFF_FIRST_MS = 1_000
const BACKOFF_MAX_MS = 30_000
/** What `Retry-After` is taken for when a 503 carries none or an unreadable one. */
const BUSY_RETRY_MS = 30_000

export interface ChangeStreamHandlers {
  /** A change signal. */
  onChange: (change: ChangeEventDto) => void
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

/** Growing, random delay before the n-th (0-based) reconnection: 1 s at first, 30 s at most. */
export function reconnectDelayMs(attempt: number, random: () => number): number {
  return Math.min(BACKOFF_MAX_MS, BACKOFF_FIRST_MS * 2 ** attempt * (1 + random()))
}

function isChange(value: unknown): value is ChangeEventDto {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.type === 'string' && typeof v.id === 'string' && Array.isArray(v.natures)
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
  let controller: AbortController | null = null
  let connectedOnce = false

  const sleep = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          resolve()
        },
        { once: true }
      )
    })

  /** Reads the body until it ends, fails or falls silent. */
  async function read(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    const parser = createSseParser((message) => {
      if (message.event === 'resync') return deps.onResync()
      if (message.event !== 'change') return
      try {
        const change: unknown = JSON.parse(message.data)
        if (isChange(change)) deps.onChange(change)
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
          await read(response.body, signal)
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
 * page does not: its queries were just loaded or hydrated from the server render, and reading them
 * again would double every page load (the short window before the stream opens is accepted;
 * « Réessayer » covers it).
 */
export function startChangeStream(queryClient: QueryClient): () => void {
  if (typeof window === 'undefined') return () => {}
  const stream = createChangeStream({
    getToken: () => useAuthStore.getState().getToken(),
    refreshToken: refreshAccessToken,
    onChange: (change) => invalidateForChange(queryClient, change),
    onResync: () => invalidateComputedQueries(queryClient),
    onOpen: (reconnection) => {
      if (reconnection) invalidateComputedQueries(queryClient)
    },
  })
  const sync = () => {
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
