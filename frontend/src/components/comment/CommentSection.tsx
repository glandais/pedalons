import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Button, Paper, Title, Stack, Center, Loader, Text } from '@mantine/core'
import { useReducedMotion } from '@mantine/hooks'
import { IconMessageCircle } from '@tabler/icons-react'
import { EmptyState } from '../common/EmptyState'
import { QueryStateBoundary } from '../common/QueryStateBoundary'
import {
  useComments,
  useCreateComment,
  useDeleteComment,
  COMMENT_LIST_OPTIONS,
  type EntityType,
} from '../../hooks/useComments'
import { CommentItem } from './CommentItem'
import { CommentForm } from './CommentForm'
import type { CommentDto } from '../../api/dto'
import { useAuth } from '../../hooks/useAuth'
import { HEADER_OFFSET } from '../../hooks/useScrollToListTop'
import { readState } from '../../lib/listQuery'

interface CommentSectionProps {
  teamSlug: string
  /** Named in the report dialog: its organizers receive the reports. */
  teamName: string
  entityType: EntityType
  entitySlug: string
  isOrganizer: boolean
}

/** A comment just sent, as the API returned it, and when. */
interface SentComment {
  comment: CommentDto
  sentAt: number
}

/**
 * The thread of one content. Keyed on it: going from one ride to the next does not remount the page,
 * and neither a comment just sent nor a draft may follow (docs/LEDGER_*.md WEB-389).
 */
export function CommentSection(props: CommentSectionProps) {
  return (
    <CommentThread key={`${props.teamSlug}/${props.entityType}/${props.entitySlug}`} {...props} />
  )
}

function CommentThread({
  teamSlug,
  teamName,
  entityType,
  entitySlug,
  isOrganizer,
}: CommentSectionProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [sent, setSent] = useState<SentComment[]>([])

  const thread = useComments(teamSlug, entityType, entitySlug, COMMENT_LIST_OPTIONS)
  const { data, hasNextPage, isFetchingNextPage } = thread
  const { isLoading, isError, error } = readState(thread)

  // `total` counts replies too — that is the number the heading has always shown. Unknown until a
  // page is read: « Commentaires (0) » over a failure would be a lie (docs/LEDGER_*.md WEB-390).
  const total = data?.pages[0]?.total
  const comments = data?.pages.flatMap((page) => page.items) ?? []
  const createMutation = useCreateComment(
    teamSlug,
    entityType,
    entitySlug,
    // A reply needs nothing: its parent's page is loaded, hence read again.
    (comment, { parentId }) => {
      if (!parentId) setSent((current) => [...current, { comment, sentAt: Date.now() }])
    }
  )
  const deleteMutation = useDeleteComment(teamSlug, entityType, entitySlug, (commentId) =>
    setSent((current) => current.filter(({ comment }) => comment.id !== commentId))
  )

  // Oldest first, 20 at a time: a comment just sent is on the last page, which may not be loaded. It
  // is shown from the API's answer until its page is (docs/LEDGER_*.md WEB-389). A thread read to the
  // end since then without it means it was deleted elsewhere.
  const loadedIds = new Set(comments.map((comment) => comment.id))
  const awaitingPage = sent.filter(
    ({ comment, sentAt }) =>
      !loadedIds.has(comment.id) && (hasNextPage || thread.dataUpdatedAt <= sentAt)
  )

  // The form is above the thread and the new comment at its end: bring it into view.
  const lastSentRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const lastSentId = sent.at(-1)?.comment.id
  useEffect(() => {
    if (!lastSentId) return
    lastSentRef.current?.scrollIntoView?.({
      block: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
    // Once per comment sent, not when the motion preference changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSentId])

  /** Rejects when the comment is not saved: the form that sent it keeps its text and says why. */
  const handleSubmit = async (content: string, parentId?: string) => {
    await createMutation.mutateAsync({ content, parentId })
    // Only the reply just sent closes: another one may be half written (docs/LEDGER_*.md WEB-384).
    if (parentId) setReplyingTo((current) => (current === parentId ? null : current))
  }

  const canDeleteComment = (comment: CommentDto) => {
    // Author can delete own, organizers/admins can delete any
    const isAuthor = comment.author.id === user?.id
    return isAuthor || isOrganizer
  }

  return (
    <Paper p="xl" shadow="xs" withBorder>
      <Title order={2} size="h4" mb="md">
        {t('comments.title')}
        {total !== undefined && ` (${total})`}
      </Title>

      {/* Mounted whatever the thread's state: « Réessayer » goes back to loading, and must not drop
          the text being written (docs/LEDGER_*.md WEB-390). */}
      <CommentForm
        onSubmit={(content) => handleSubmit(content)}
        isLoading={createMutation.isPending}
        placeholder={t('comments.form.placeholder')}
      />

      <Stack mt="xl">
        {data ? (
          <>
            {comments.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                teamSlug={teamSlug}
                entityType={entityType}
                entitySlug={entitySlug}
                reportContext={{ teamSlug, teamName }}
                canDeleteComment={canDeleteComment}
                onDeleteComment={(commentId) => deleteMutation.mutate(commentId)}
                onReply={() => setReplyingTo(comment.id)}
                replyingTo={replyingTo}
                onReplySubmit={(content) => handleSubmit(content, comment.id)}
                onCancelReply={() => setReplyingTo(null)}
                isDeleting={deleteMutation.isPending}
                isReplying={createMutation.isPending}
              />
            ))}
            {comments.length === 0 && awaitingPage.length === 0 && (
              <EmptyState
                icon={<IconMessageCircle size={48} />}
                title={t('comments.emptyTitle')}
                description={t('comments.empty')}
              />
            )}

            {/* A later page or a re-read that fails is said under what is already read, never in its
                place. The error outlives the click on « Réessayer »: the button takes over then. */}
            <QueryStateBoundary
              isLoading={false}
              isError={isError && !thread.isFetching}
              error={error}
              onRetry={() =>
                void (thread.isFetchNextPageError ? thread.fetchNextPage() : thread.refetch())
              }
            >
              {hasNextPage && (
                <Button
                  variant="subtle"
                  onClick={() => void thread.fetchNextPage()}
                  loading={isFetchingNextPage}
                  mt="sm"
                >
                  {t('comments.loadMore')}
                </Button>
              )}
              {/* Offline, the next page is held back and the button seems dead: say why
                  (docs/LEDGER_*.md WEB-396). The status region stays mounted, or it is not read
                  out. */}
              {hasNextPage && (
                <div role="status">
                  {thread.isPaused && (
                    <Text size="sm" c="dimmed">
                      {t('query.offline.title')}
                    </Text>
                  )}
                </div>
              )}
            </QueryStateBoundary>
          </>
        ) : (
          <QueryStateBoundary
            isLoading={isLoading}
            isError={isError}
            error={error}
            onRetry={() => void thread.refetch()}
            skeleton={
              <Center>
                <Loader />
              </Center>
            }
          >
            {null}
          </QueryStateBoundary>
        )}

        {/* After « Afficher plus »: the comments not loaded yet come in between. No « Répondre »: the
            reply would go under a comment the thread has not read, and not show either. */}
        {awaitingPage.map(({ comment }) => (
          <Box
            key={comment.id}
            ref={comment.id === lastSentId ? lastSentRef : undefined}
            style={{ scrollMarginBlock: HEADER_OFFSET }}
          >
            <CommentItem
              comment={comment}
              reportContext={{ teamSlug, teamName }}
              canDeleteComment={canDeleteComment}
              onDeleteComment={(commentId) => deleteMutation.mutate(commentId)}
              replyingTo={null}
              isDeleting={deleteMutation.isPending}
              isReplying={false}
            />
          </Box>
        ))}
      </Stack>
    </Paper>
  )
}
