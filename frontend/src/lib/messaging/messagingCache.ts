import type { Query, QueryClient } from '@tanstack/react-query'
import type { MessageEventDto } from '@/api/dto'
import {
  getGetConversationQueryKey,
  getListMyConversationsQueryKey,
} from '@/api/endpoints/messaging/messaging'
import type { Thread } from './thread'

const THREAD = 'conversation-thread'

/** Not a generated key: the entry is several pages and their changes merged ({@link Thread}). */
export const threadQueryKey = (conversationId: string) => [THREAD, conversationId] as const

const RIDE_CONVERSATIONS = /^\/api\/teams\/[^/]+\/rides\/[^/]+\/conversations$/

const isRideConversations = (query: Query) =>
  typeof query.queryKey[0] === 'string' && RIDE_CONVERSATIONS.test(query.queryKey[0])

/** The badge, the list, and the conversations of the ride on screen: not the messages. */
export function invalidateConversations(queryClient: QueryClient, conversationId?: string): void {
  void queryClient.invalidateQueries({ queryKey: getListMyConversationsQueryKey() })
  void queryClient.invalidateQueries({ predicate: isRideConversations })
  if (conversationId) {
    void queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(conversationId) })
  }
}

/**
 * The `message` events of the change stream, a burst at a time: they name a conversation and its
 * last change, never a text. Without a `rev`, the person's own reading mark moved on another device.
 */
export function applyMessageEvents(
  queryClient: QueryClient,
  events: readonly MessageEventDto[]
): void {
  const revs = new Map<string, number>()
  for (const { conversationId, rev } of events) {
    if (rev != null) revs.set(conversationId, Math.max(rev, revs.get(conversationId) ?? 0))
  }
  for (const conversationId of new Set(events.map((event) => event.conversationId))) {
    void queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(conversationId) })
  }
  for (const [conversationId, rev] of revs) {
    const held = queryClient.getQueryData<Thread>(threadQueryKey(conversationId))
    if (!held || held.rev < rev) {
      void queryClient.invalidateQueries({ queryKey: threadQueryKey(conversationId) })
    }
  }
  invalidateConversations(queryClient)
}

/** After a (re)connection: events may have been missed. An open conversation asks what changed. */
export function invalidateMessaging(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: [THREAD] })
  invalidateConversations(queryClient)
}

/**
 * Reads the open conversations again from nothing: what this reader reported, or who they blocked,
 * changes what they are shown without any change of the conversation.
 */
export function resetThreads(queryClient: QueryClient): void {
  void queryClient.resetQueries({ queryKey: [THREAD] })
  invalidateConversations(queryClient)
}
