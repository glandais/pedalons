/**
 * Sends the queued ticks of a roll call (`rollCallQueue`, docs/LEDGER_*.md API-348). Outside React:
 * a send and its retries outlive the dialog that made the ticks. One send at a time per group, and
 * only under the account that made them.
 */
import type { QueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import {
  getGetRideQueryKey,
  getGetRollCallQueryKey,
  markRollCall,
} from '@/api/endpoints/rides/rides'
import type { RollCallDto } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import {
  confirmRollCallMarks,
  dropRollCallGroup,
  onRollCallExpired,
  purgeExpiredRollCalls,
  readRollCallQueue,
} from '@/lib/rollCallQueue'
import { useAuthStore } from '@/store/authStore'

export const ROLL_CALL_DEBOUNCE_MS = 300
export const ROLL_CALL_RETRY_MS = [5_000, 15_000, 60_000]
/** `RollCallRequest.marks` takes no more at once. */
const MAX_MARKS = 200

interface Sender {
  timer?: ReturnType<typeof setTimeout>
  sending: boolean
  failures: number
}

const senders = new Map<string, Sender>()
/** The names of the people ticked since the page was loaded, never stored. */
const names = new Map<string, string>()

export function rememberRollCallName(userId: string, name: string) {
  names.set(userId, name)
}

export function resetRollCallSync() {
  senders.forEach((sender) => clearTimeout(sender.timer))
  senders.clear()
  names.clear()
}

/** Sends the group's queue in `delay` ms, in place of what was planned. */
export function scheduleRollCall(
  queryClient: QueryClient,
  userId: string,
  groupId: string,
  delay: number
) {
  const key = `${userId}/${groupId}`
  const sender = senders.get(key) ?? { sending: false, failures: 0 }
  senders.set(key, sender)
  clearTimeout(sender.timer)
  sender.timer = setTimeout(() => void send(queryClient, userId, groupId, sender), delay)
}

/**
 * A refusal that sending again would not change. Only the API's own, which carries a code: a 4xx
 * page from a proxy says nothing of the ticks.
 */
const isFinal = (error: unknown) =>
  error instanceof ApiClientError &&
  !!error.error.code &&
  error.status >= 400 &&
  error.status < 500 &&
  ![401, 408, 429].includes(error.status)

const warn = (message: string) => notifications.show({ message, color: 'orange', autoClose: false })

onRollCallExpired((count) => {
  if (count > 0) warn(i18next.t('rides.rollCall.lost', { count }))
})

const isSignedIn = (userId: string) => useAuthStore.getState().user?.id === userId

/**
 * For the whole visit, whatever the page: what has expired is purged and said, and the signed-in
 * account's queue is sent at startup, at sign-in and when the network comes back. Returns the stop.
 */
export function startRollCallSync(queryClient: QueryClient): () => void {
  purgeExpiredRollCalls()
  let userId = useAuthStore.getState().user?.id
  const flush = () => {
    if (!userId) return
    for (const groupId of Object.keys(readRollCallQueue(userId))) {
      scheduleRollCall(queryClient, userId, groupId, 0)
    }
  }
  flush()
  const unsubscribe = useAuthStore.subscribe((state) => {
    if (state.user?.id === userId) return
    userId = state.user?.id
    flush()
  })
  window.addEventListener('online', flush)
  return () => {
    unsubscribe()
    window.removeEventListener('online', flush)
  }
}

async function send(queryClient: QueryClient, userId: string, groupId: string, sender: Sender) {
  // The send under way looks at the queue again once it is over.
  if (sender.sending || !isSignedIn(userId)) return
  const entry = readRollCallQueue(userId)[groupId]
  if (!entry) return
  const marks = Object.entries(entry.marks)
    .slice(0, MAX_MARKS)
    .map(([id, present]) => ({ userId: id, present }))
  const { teamSlug, rideSlug } = entry
  const queryKey = getGetRollCallQueryKey(teamSlug, rideSlug, groupId)
  sender.sending = true
  let next: number | undefined
  try {
    const answer = await markRollCall(
      teamSlug,
      rideSlug,
      groupId,
      { marks },
      { skipErrorToast: true, timeout: 30_000, asUser: userId }
    )
    // Another account signed in meanwhile: the queue waits for its own.
    if (!isSignedIn(userId)) return
    sender.failures = 0
    // An older read still on its way would put the previous ticks back.
    await queryClient.cancelQueries({ queryKey, exact: true })
    queryClient.setQueryData<RollCallDto>(queryKey, answer)
    const listed = new Set(answer.people.map((person) => person.user.id))
    const gone = marks.filter((mark) => !listed.has(mark.userId))
    for (const mark of gone) {
      const name = names.get(mark.userId)
      warn(
        name
          ? i18next.t('rides.rollCall.gone', { name })
          : i18next.t('rides.rollCall.lost', { count: 1 })
      )
    }
    // The person gone is taken out whatever was ticked since.
    const current = readRollCallQueue(userId)[groupId]?.marks ?? {}
    confirmRollCallMarks(userId, groupId, [
      ...marks,
      ...gone.map((mark) => ({ userId: mark.userId, present: current[mark.userId]! })),
    ])
    next = ROLL_CALL_DEBOUNCE_MS
  } catch (error) {
    if (!isSignedIn(userId)) return
    if (isFinal(error)) {
      const count = Object.keys(readRollCallQueue(userId)[groupId]?.marks ?? {}).length
      dropRollCallGroup(userId, groupId)
      sender.failures = 0
      if (count > 0) warn(i18next.t('rides.rollCall.lost', { count }))
      // What offered the roll call is out of date.
      void queryClient.invalidateQueries({
        queryKey: getGetRideQueryKey(teamSlug, rideSlug),
        exact: true,
      })
      void queryClient.invalidateQueries({ queryKey, exact: true })
    } else {
      next = ROLL_CALL_RETRY_MS[Math.min(sender.failures, ROLL_CALL_RETRY_MS.length - 1)]
      sender.failures += 1
    }
  } finally {
    sender.sending = false
  }
  if (next !== undefined && readRollCallQueue(userId)[groupId]) {
    scheduleRollCall(queryClient, userId, groupId, next)
  }
}
