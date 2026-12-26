import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useGetRollCall } from '@/api/endpoints/rides/rides'
import type { RollCallPersonDto } from '@/api/dto'
import {
  queueRollCallMark,
  retargetRollCall,
  rollCallQueueInMemory,
  rollCallQueueSnapshot,
  subscribeRollCallQueue,
  type RollCallQueue,
} from '@/lib/rollCallQueue'
import { rememberRollCallName, ROLL_CALL_DEBOUNCE_MS, scheduleRollCall } from '@/lib/rollCallSync'
import { useAuthStore } from '@/store/authStore'

const NOTHING = '{}'

/** The signed-in account's queue, live. Empty on the server and while hydrating. */
function useRollCallQueue() {
  const userId = useAuthStore((state) => state.user?.id)
  const snapshot = useSyncExternalStore(
    subscribeRollCallQueue,
    () => (userId ? rollCallQueueSnapshot(userId) : NOTHING),
    () => NOTHING
  )
  const queue = useMemo(() => JSON.parse(snapshot) as RollCallQueue, [snapshot])
  return { userId, queue, inMemory: !!userId && rollCallQueueInMemory(userId) }
}

/**
 * What a ride's page does for its queued ticks: they are sent when it opens, when the network or
 * the window comes back, and on « Envoyer ».
 */
export function useRollCallSync(teamSlug: string, rideSlug: string, groupIds: string[]) {
  const queryClient = useQueryClient()
  const { userId, queue, inMemory } = useRollCallQueue()
  const ids = groupIds.join()

  const sendNow = useCallback(() => {
    if (!userId || !ids) return
    const rideGroups = ids.split(',')
    retargetRollCall(userId, rideGroups, teamSlug, rideSlug)
    for (const groupId of rideGroups) scheduleRollCall(queryClient, userId, groupId, 0)
  }, [queryClient, userId, ids, teamSlug, rideSlug])

  useEffect(() => {
    sendNow()
    const onVisible = () => {
      if (document.visibilityState === 'visible') sendNow()
    }
    window.addEventListener('online', sendNow)
    window.addEventListener('focus', sendNow)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', sendNow)
      window.removeEventListener('focus', sendNow)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [sendNow])

  const pending = groupIds.reduce(
    (total, id) => total + Object.keys(queue[id]?.marks ?? {}).length,
    0
  )
  return { pending, inMemory, sendNow }
}

/** One group's roll call: the server's list, the ticks not confirmed yet laid over it. */
export function useRollCall(teamSlug: string, rideSlug: string, groupId: string) {
  const queryClient = useQueryClient()
  const { userId, queue, inMemory } = useRollCallQueue()
  const query = useGetRollCall(teamSlug, rideSlug, groupId, {
    query: {
      // Other people tick too: read again on each opening and each return, never on a timer.
      staleTime: 0,
      refetchOnWindowFocus: true,
      retry: false,
      networkMode: 'always',
      // The last list stays in memory, to be ticked again where there is no network.
      gcTime: Infinity,
      meta: { keepDataWithoutVerdict: true },
    },
    request: { skipErrorToast: true },
  })
  const marks = queue[groupId]?.marks
  const people = query.data?.people.map((person) => ({
    ...person,
    present: marks?.[person.user.id] ?? person.present,
  }))

  const tick = (person: RollCallPersonDto, present: boolean) => {
    if (!userId) return
    rememberRollCallName(person.user.id, person.user.displayName)
    queueRollCallMark(userId, groupId, { teamSlug, rideSlug }, person.user.id, present)
    scheduleRollCall(queryClient, userId, groupId, ROLL_CALL_DEBOUNCE_MS)
  }

  return {
    people,
    presentCount: people?.filter((person) => person.present).length ?? 0,
    pending: Object.keys(marks ?? {}).length,
    inMemory,
    tick,
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
  }
}
