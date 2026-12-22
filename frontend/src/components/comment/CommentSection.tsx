import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Paper, Title, Stack, Center, Loader } from '@mantine/core'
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
import { readState } from '../../lib/listQuery'

interface CommentSectionProps {
  teamSlug: string
  /** Named in the report dialog: its organizers receive the reports. */
  teamName: string
  entityType: EntityType
  entitySlug: string
  isOrganizer: boolean
}

export function CommentSection({
  teamSlug,
  teamName,
  entityType,
  entitySlug,
  isOrganizer,
}: CommentSectionProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [replyingTo, setReplyingTo] = useState<string | null>(null)

  const thread = useComments(teamSlug, entityType, entitySlug, COMMENT_LIST_OPTIONS)
  const { data, hasNextPage, isFetchingNextPage } = thread
  const { isLoading, isError, error } = readState(thread)

  // `total` counts replies too — that is the number the heading has always shown. Unknown until a
  // page is read: « Commentaires (0) » over a failure would be a lie (docs/LEDGER_*.md WEB-390).
  const total = data?.pages[0]?.total
  const comments = data?.pages.flatMap((page) => page.items) ?? []
  const createMutation = useCreateComment(teamSlug, entityType, entitySlug)
  const deleteMutation = useDeleteComment(teamSlug, entityType, entitySlug)

  const handleSubmit = (content: string, parentId?: string) => {
    createMutation.mutate(
      { content, parentId: parentId || undefined },
      {
        onSuccess: () => setReplyingTo(null),
      }
    )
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
            {comments.length === 0 && (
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
      </Stack>
    </Paper>
  )
}
