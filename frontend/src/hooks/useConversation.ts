import { useCallback, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  deleteMessage,
  editMessage,
  listMessages,
  markConversationRead,
  sendMessage,
} from '@/api/endpoints/messaging/messaging'
import { apiErrorCode, apiErrorStatus } from '@/lib/apiError'
import { LIST_REQUEST } from '@/lib/listQuery'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { invalidateConversations, threadQueryKey } from '@/lib/messaging/messagingCache'
import {
  applyChanges,
  applyOwn,
  hasOlder,
  prependPage,
  threadFromPage,
  type Thread,
} from '@/lib/messaging/thread'
import { useMessagingStore, type PendingMessage } from '@/store/messagingStore'

/** How often an open conversation is read again when the change stream is down. */
const FALLBACK_POLL_MS = 30_000
/** How often a message held back by the network is tried again. */
const RETRY_MS = 10_000

async function readThread(
  queryClient: QueryClient,
  conversationId: string,
  signal: AbortSignal
): Promise<Thread> {
  const key = threadQueryKey(conversationId)
  const held = queryClient.getQueryData<Thread>(key)
  if (held) {
    const changes = await listMessages(conversationId, { sinceRev: held.rev }, LIST_REQUEST, signal)
    // Read again: a message may have been sent, or an older page loaded, meanwhile.
    if (!changes.reset) return applyChanges(queryClient.getQueryData<Thread>(key) ?? held, changes)
  }
  return threadFromPage(await listMessages(conversationId, {}, LIST_REQUEST, signal))
}

/**
 * The messages of a conversation (docs/LEDGER_*.md MSG-2): the last page, then only what changed,
 * asked for when the change stream says so. Never on the server: no message is in a rendered page.
 */
export function useThread(conversationId: string) {
  const queryClient = useQueryClient()
  const live = useMessagingStore((state) => state.live)
  const query = useQuery({
    queryKey: threadQueryKey(conversationId),
    queryFn: ({ signal }) => readThread(queryClient, conversationId, signal),
    meta: { [CLIENT_ONLY_QUERY]: true },
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: live ? false : FALLBACK_POLL_MS,
  })
  const older = useMutation({
    mutationFn: async () => {
      const held = queryClient.getQueryData<Thread>(threadQueryKey(conversationId))
      if (!held || !hasOlder(held)) return
      const page = await listMessages(
        conversationId,
        { beforeSeq: held.messages[0].seq },
        LIST_REQUEST
      )
      queryClient.setQueryData<Thread>(
        threadQueryKey(conversationId),
        (thread) => thread && prependPage(thread, page)
      )
    },
  })
  return { query, older }
}

/** One conversation at a time is emptied by one caller at a time, in the order of writing. */
const flushing = new Set<string>()

async function flush(queryClient: QueryClient, conversationId: string): Promise<void> {
  if (flushing.has(conversationId)) return
  flushing.add(conversationId)
  try {
    for (;;) {
      const store = useMessagingStore.getState()
      const next = store.pending.find(
        (m) => m.conversationId === conversationId && m.status !== 'failed'
      )
      if (!next) return
      store.update(next.clientId, { status: 'sending' })
      try {
        const sent = await sendMessage(
          conversationId,
          { clientId: next.clientId, text: next.text, replyToSeq: next.replyToSeq },
          LIST_REQUEST
        )
        queryClient.setQueryData<Thread>(
          threadQueryKey(conversationId),
          (thread) => thread && applyOwn(thread, sent)
        )
        store.remove(next.clientId)
        void queryClient.invalidateQueries({ queryKey: threadQueryKey(conversationId) })
        invalidateConversations(queryClient)
      } catch (error) {
        const status = apiErrorStatus(error)
        if (status === undefined || status >= 500) {
          // No answer, or none that says no: the message may even be there. The same id settles it.
          store.update(next.clientId, { status: 'waiting' })
          return
        }
        store.update(next.clientId, { status: 'failed', errorCode: apiErrorCode(error) })
      }
    }
  } finally {
    flushing.delete(conversationId)
  }
}

const NONE: PendingMessage[] = []

/** What was written here and not confirmed yet, and the ways to send. */
export function useOutbox(conversationId: string) {
  const queryClient = useQueryClient()
  const all = useMessagingStore((state) => state.pending)
  const pending = all.length ? all.filter((m) => m.conversationId === conversationId) : NONE
  const waiting = pending.some((m) => m.status === 'waiting')

  useEffect(() => {
    if (!waiting) return
    const retry = () => void flush(queryClient, conversationId)
    const timer = setInterval(retry, RETRY_MS)
    window.addEventListener('online', retry)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', retry)
    }
  }, [waiting, conversationId, queryClient])

  const send = useSendMessageTo()
  const retry = useCallback(
    (clientId: string) => {
      useMessagingStore.getState().update(clientId, { status: 'waiting', errorCode: undefined })
      void flush(queryClient, conversationId)
    },
    [conversationId, queryClient]
  )
  return {
    pending,
    send: (text: string, replyToSeq?: number) => send(conversationId, text, replyToSeq),
    retry,
    discard: useMessagingStore((state) => state.remove),
  }
}

/** Shows the message at once, and sends it. */
export function useSendMessageTo() {
  const queryClient = useQueryClient()
  return useCallback(
    (conversationId: string, text: string, replyToSeq?: number) => {
      useMessagingStore.getState().add({
        clientId: crypto.randomUUID(),
        conversationId,
        text,
        replyToSeq,
        status: 'sending',
      })
      void flush(queryClient, conversationId)
    },
    [queryClient]
  )
}

export function useMessageActions(conversationId: string) {
  const queryClient = useQueryClient()
  const key = threadQueryKey(conversationId)
  const edit = useMutation({
    mutationFn: ({ messageId, text }: { messageId: string; text: string }) =>
      editMessage(conversationId, messageId, { text }),
    onSuccess: (message) => {
      queryClient.setQueryData<Thread>(key, (thread) => thread && applyOwn(thread, message))
      invalidateConversations(queryClient)
    },
  })
  const remove = useMutation({
    mutationFn: (messageId: string) => deleteMessage(conversationId, messageId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key })
      invalidateConversations(queryClient)
    },
  })
  const { mutate: markRead } = useMutation({
    // Silent: nothing the reader asked for. The next message, or the next visit, marks it again.
    mutationFn: (seq: number) => markConversationRead(conversationId, { seq }, LIST_REQUEST),
    onSuccess: () => invalidateConversations(queryClient, conversationId),
  })
  return { edit, remove, markRead }
}
