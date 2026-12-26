import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Button, Center, Divider, Group, Loader, Stack, Text } from '@mantine/core'
import { ConversationState, type ConversationDto, type MessageDto } from '@/api/dto'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { useMessageActions, useOutbox, useThread } from '@/hooks/useConversation'
import { apiErrorStatus } from '@/lib/apiError'
import { readState } from '@/lib/listQuery'
import { hasOlder } from '@/lib/messaging/thread'
import type { PendingMessage } from '@/store/messagingStore'
import { selectUser, useAuthStore } from '@/store/authStore'
import { useFormattedDate } from '@/utils/dateFormat'
import { MessageComposer } from './MessageComposer'
import { MessageItem } from './MessageItem'
import { conversationTitle, readersLabel } from './messagingLabels'

/** Messages of one person within this delay read as one block. */
const FOLLOWS_ON_MS = 5 * 60_000
/** Within this of the end, the reader follows the conversation: a new message keeps them there. */
const AT_END_PX = 48

interface ConversationThreadProps {
  conversation: ConversationDto
  /** Height of the messages, above the field. */
  height: string
}

/** The messages of a conversation and the field to write in it. Keyed on it by the caller. */
export function ConversationThread({ conversation, height }: ConversationThreadProps) {
  const { t } = useTranslation()
  const { formatDate, isToday } = useFormattedDate()
  const userId = useAuthStore(selectUser)?.id
  const { query, older } = useThread(conversation.id)
  const outbox = useOutbox(conversation.id)
  const { edit, remove, markRead } = useMessageActions(conversation.id)
  const [replyingTo, setReplyingTo] = useState<MessageDto | null>(null)
  // The mark as it was on arriving: the line « Nouveaux messages » does not move while reading.
  const [readOnArrival] = useState(conversation.lastReadSeq)
  const thread = query.data
  const messages = thread?.messages ?? []
  const lastSeq = messages.at(-1)?.seq ?? 0

  const boxRef = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  /** Height below the first line shown, before an older page came above it. */
  const keepBelow = useRef<number | null>(null)
  const oldestSeq = messages.at(0)?.seq
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    if (keepBelow.current !== null) {
      box.scrollTop = box.scrollHeight - keepBelow.current
      keepBelow.current = null
    } else if (atEnd.current) {
      box.scrollTop = box.scrollHeight
    }
  }, [oldestSeq, lastSeq, outbox.pending.length])

  // Read when it is on screen, at its end, in a visible tab.
  const marked = useRef(conversation.lastReadSeq)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), {
      threshold: 0.3,
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [thread === undefined]) // eslint-disable-line react-hooks/exhaustive-deps -- the box appears with the messages
  const markIfRead = () => {
    if (!seen || !atEnd.current || document.visibilityState !== 'visible') return
    if (lastSeq <= marked.current) return
    marked.current = lastSeq
    markRead(lastSeq)
  }
  useEffect(() => {
    markIfRead()
    document.addEventListener('visibilitychange', markIfRead)
    return () => document.removeEventListener('visibilitychange', markIfRead)
  }, [seen, lastSeq]) // eslint-disable-line react-hooks/exhaustive-deps -- `markIfRead` reads nothing else that changes

  const handleScroll = () => {
    const box = boxRef.current
    if (!box) return
    atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < AT_END_PX
    markIfRead()
  }

  const loadOlder = () => {
    const box = boxRef.current
    if (box) keepBelow.current = box.scrollHeight - box.scrollTop
    older.mutate()
  }

  // Left the group, or the team: what was read of it goes with the right to read it.
  const refused = apiErrorStatus(query.error) === 404 || apiErrorStatus(query.error) === 403
  if (refused) {
    return (
      <Text p="lg" c="dimmed" size="sm" role="status">
        {t('messages.noAccess')}
      </Text>
    )
  }

  const bySeq = new Map(messages.map((message) => [message.seq, message]))
  const group = conversation.groupId ? conversationTitle(conversation, t) : undefined

  return (
    <Stack gap={0}>
      {thread ? (
        <Box
          ref={boxRef}
          role="log"
          aria-label={conversationTitle(conversation, t)}
          tabIndex={0}
          onScroll={handleScroll}
          h={height}
          p="md"
          style={{ overflowY: 'auto', overscrollBehavior: 'contain' }}
        >
          {hasOlder(thread) && (
            <Center>
              <Button variant="subtle" size="xs" onClick={loadOlder} loading={older.isPending}>
                {t('messages.loadOlder')}
              </Button>
            </Center>
          )}
          {messages.length === 0 && outbox.pending.length === 0 && (
            <Center h="100%">
              <Text c="dimmed" size="sm" ta="center">
                {t('messages.empty.thread')}
              </Text>
            </Center>
          )}
          {messages.map((message, index) => {
            const before = messages[index - 1]
            const day = formatDate(message.createdAt)
            const newDay = !before || formatDate(before.createdAt) !== day
            const firstUnread =
              readOnArrival > 0 &&
              message.seq > readOnArrival &&
              (!before || before.seq <= readOnArrival) &&
              message.author?.id !== userId
            return (
              <Fragment key={message.id}>
                {newDay && (
                  <Text ta="center" size="xs" fw={600} c="dimmed" mt="md">
                    {isToday(message.createdAt) ? t('messages.today') : day}
                  </Text>
                )}
                {firstUnread && (
                  <Divider mt="md" color="primary" label={t('messages.unreadFromHere')} />
                )}
                <MessageItem
                  message={message}
                  isOwn={!!userId && message.author?.id === userId}
                  followsOn={
                    !newDay &&
                    !firstUnread &&
                    !!before.author &&
                    before.author.id === message.author?.id &&
                    Date.parse(message.createdAt) - Date.parse(before.createdAt) < FOLLOWS_ON_MS
                  }
                  answered={message.replyToSeq != null ? bySeq.get(message.replyToSeq) : undefined}
                  team={{ slug: conversation.teamSlug, name: conversation.teamName }}
                  canWrite={conversation.canWrite}
                  canModerate={conversation.canModerate}
                  onReply={() => setReplyingTo(message)}
                  onEdit={(text) => edit.mutateAsync({ messageId: message.id, text })}
                  onDelete={() => remove.mutateAsync(message.id)}
                />
              </Fragment>
            )
          })}
          {outbox.pending.map((pending) => (
            <PendingItem
              key={pending.clientId}
              message={pending}
              onRetry={() => outbox.retry(pending.clientId)}
              onDiscard={() => outbox.discard(pending.clientId)}
            />
          ))}
        </Box>
      ) : (
        <Box h={height} p="md">
          <QueryStateBoundary
            {...readState(query)}
            onRetry={() => void query.refetch()}
            skeleton={
              <Center h="100%">
                <Loader />
              </Center>
            }
          >
            {null}
          </QueryStateBoundary>
        </Box>
      )}

      {conversation.canWrite ? (
        <MessageComposer
          draftKey={conversation.id}
          readers={readersLabel(group, conversation.readerCount, t)}
          placeholder={group ? t('messages.form.toGroup', { group }) : t('messages.form.toRide')}
          replyingTo={
            replyingTo
              ? {
                  author: replyingTo.author?.displayName ?? '',
                  onCancel: () => setReplyingTo(null),
                }
              : undefined
          }
          onSend={(text) => {
            atEnd.current = true
            outbox.send(text, replyingTo?.seq)
            setReplyingTo(null)
            return true
          }}
        />
      ) : (
        <Text
          p="md"
          size="sm"
          c="dimmed"
          style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
        >
          {conversation.state === ConversationState.OPEN
            ? t('messages.closed.over')
            : t('messages.closed.byOrganizers')}
        </Text>
      )}
    </Stack>
  )
}

/** A message the server has not confirmed: on its way, held back by the network, or refused. */
function PendingItem({
  message,
  onRetry,
  onDiscard,
}: {
  message: PendingMessage
  onRetry: () => void
  onDiscard: () => void
}) {
  const { t } = useTranslation()
  const { status, errorCode } = message
  const generic = t('messages.pending.failed')
  return (
    <Stack gap={2} align="flex-end" mt="md" data-testid="pending-message">
      <Box
        px="sm"
        py={6}
        maw="84%"
        bg="var(--mantine-color-primary-light)"
        style={{ borderRadius: 'var(--mantine-radius-md)', opacity: 0.7 }}
      >
        <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {message.text}
        </Text>
      </Box>
      <Text size="xs" c={status === 'failed' ? 'danger' : 'dimmed'} role="status">
        {status === 'sending' && t('messages.pending.sending')}
        {status === 'waiting' && t('messages.pending.waiting')}
        {status === 'failed' &&
          (errorCode ? t(`errors.api.${errorCode}`, { defaultValue: generic }) : generic)}
      </Text>
      {status !== 'sending' && (
        <Group gap="xs">
          <Button size="compact-xs" variant="subtle" color="gray" onClick={onDiscard}>
            {t('messages.pending.discard')}
          </Button>
          <Button size="compact-xs" variant="subtle" onClick={onRetry}>
            {t('messages.pending.retry')}
          </Button>
        </Group>
      )}
    </Stack>
  )
}
