/**
 * The ticks of « Pointer les personnes » the server has not confirmed yet (docs/LEDGER_*.md
 * API-348, decision D9), one `localStorage` key per account: identifiers and ticks, never a name.
 * Kept on sign-out, read for the same account only, removed with the account.
 */

export interface QueuedRollCall {
  teamSlug: string
  rideSlug: string
  /** By the ticked person's id. */
  marks: Record<string, boolean>
  savedAt: number
}

/** By group id. */
export type RollCallQueue = Record<string, QueuedRollCall>

const MAX_AGE_MS = 30 * 24 * 3600 * 1000

const KEY_PREFIX = 'pedalons.rollCall.'
const storageKey = (userId: string) => `${KEY_PREFIX}${userId}`

/** Where the storage refused a write: the queue then lives here, and is lost with the page. */
const memory = new Map<string, RollCallQueue>()
const listeners = new Set<() => void>()
let announceExpired: (count: number) => void = () => {}

/** Who says that ticks have expired unsent: they never go silently (decision D9). */
export function onRollCallExpired(announce: (count: number) => void) {
  announceExpired = announce
}

function load(userId: string): RollCallQueue {
  const held = memory.get(userId)
  if (held) return held
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as RollCallQueue) : {}
  } catch {
    return {}
  }
}

const fresh = (queue: RollCallQueue): RollCallQueue =>
  Object.fromEntries(
    Object.entries(queue).filter(([, entry]) => Date.now() - entry.savedAt <= MAX_AGE_MS)
  )

const warnBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault()
}

function save(userId: string, queue: RollCallQueue) {
  try {
    if (Object.keys(queue).length === 0) window.localStorage.removeItem(storageKey(userId))
    else window.localStorage.setItem(storageKey(userId), JSON.stringify(queue))
    memory.delete(userId)
  } catch {
    // Nothing left to keep is not worth a warning.
    if (Object.keys(queue).length === 0) memory.delete(userId)
    else memory.set(userId, queue)
  }
  if (memory.size > 0) window.addEventListener('beforeunload', warnBeforeUnload)
  else window.removeEventListener('beforeunload', warnBeforeUnload)
  listeners.forEach((listener) => listener())
}

/** The account's queue; entries older than 30 days are dropped on the way. */
export function readRollCallQueue(userId: string): RollCallQueue {
  const stored = load(userId)
  const kept = fresh(stored)
  const expired = Object.keys(stored).filter((id) => !(id in kept))
  if (expired.length > 0) {
    save(userId, kept)
    announceExpired(
      expired.reduce((total, id) => total + Object.keys(stored[id]!.marks ?? {}).length, 0)
    )
  }
  return kept
}

/**
 * The entries older than 30 days of every account that used this browser: the privacy policy
 * promises no longer, whoever is signed in.
 */
export function purgeExpiredRollCalls() {
  let keys: (string | null)[]
  try {
    keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i))
  } catch {
    return
  }
  for (const key of keys) {
    if (key?.startsWith(KEY_PREFIX)) readRollCallQueue(key.slice(KEY_PREFIX.length))
  }
}

/** The queue as a string, for `useSyncExternalStore`: it writes nothing. */
export function rollCallQueueSnapshot(userId: string): string {
  return JSON.stringify(fresh(load(userId)))
}

export function rollCallQueueInMemory(userId: string): boolean {
  return memory.has(userId)
}

export function subscribeRollCallQueue(listener: () => void): () => void {
  listeners.add(listener)
  // Another tab of the same browser writes the same key.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function queueRollCallMark(
  userId: string,
  groupId: string,
  ride: { teamSlug: string; rideSlug: string },
  markedUserId: string,
  present: boolean
) {
  const queue = readRollCallQueue(userId)
  save(userId, {
    ...queue,
    [groupId]: {
      teamSlug: ride.teamSlug,
      rideSlug: ride.rideSlug,
      marks: { ...queue[groupId]?.marks, [markedUserId]: present },
      savedAt: Date.now(),
    },
  })
}

/** Takes out what the server has taken: a tick changed since it was sent stays. */
export function confirmRollCallMarks(
  userId: string,
  groupId: string,
  sent: { userId: string; present: boolean }[]
) {
  const queue = readRollCallQueue(userId)
  const entry = queue[groupId]
  if (!entry) return
  const marks = { ...entry.marks }
  for (const mark of sent) if (marks[mark.userId] === mark.present) delete marks[mark.userId]
  const next = { ...queue, [groupId]: { ...entry, marks } }
  if (Object.keys(marks).length === 0) delete next[groupId]
  save(userId, next)
}

export function dropRollCallGroup(userId: string, groupId: string) {
  const queue = { ...readRollCallQueue(userId) }
  delete queue[groupId]
  save(userId, queue)
}

/** A ride renamed since the ticks were made: they are sent to its address of today. */
export function retargetRollCall(
  userId: string,
  groupIds: string[],
  teamSlug: string,
  rideSlug: string
) {
  const queue = readRollCallQueue(userId)
  const moved = groupIds.filter(
    (id) => queue[id] && (queue[id].teamSlug !== teamSlug || queue[id].rideSlug !== rideSlug)
  )
  if (moved.length === 0) return
  const next = { ...queue }
  for (const id of moved) next[id] = { ...queue[id]!, teamSlug, rideSlug }
  save(userId, next)
}

/** With the account. */
export function clearRollCallQueue(userId: string) {
  save(userId, {})
}
