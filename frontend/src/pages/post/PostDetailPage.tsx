import { WARNING_TEXT } from '@/lib/theme'
import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { IconCalendar } from '@tabler/icons-react'
import { Menu, Container, Group, Badge, Stack, Text, Loader } from '@mantine/core'
import {
  useUpdatePost,
  useDeletePost,
  useUndeletePost,
  usePurgePost,
  getGetPostQueryKey,
} from '../../api/endpoints/posts/posts'
import { usePostDetailData } from './postDetailData'
import { postStatusRequest } from './postFormData'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { ReportTargetType, Status } from '../../api/dto'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { DetailPageSkeleton } from '../../components/common/DetailPageSkeleton'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { MediaDisplay } from '../../components/common/MediaDisplay'
import { EntityLogo } from '../../components/common/EntityLogo'
import { UserAvatar } from '../../components/common/UserAvatar'
import { ContentActionsMenu } from '../../components/moderation/ContentActionsMenu'
import { DetailHeader } from '../../components/publication/DetailHeader'
import { EditMenuButton } from '../../components/publication/EditMenuButton'
import { CommentSection } from '../../components/comment'
import { TeamContextBanner } from '../../components/team/TeamContextBanner'
import { Rendezvous } from '../../components/common/Rendezvous'
import { paths } from '@/config/paths'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { STATUS_COLORS } from '@/lib/badgeColors.generated'
import { TagList } from '@/components/tag'
import { readState } from '@/lib/listQuery'
import { useRemoveQueryOnLeave } from '@/lib/useRemoveQueryOnLeave'

export function PostDetailPage() {
  const { t } = useTranslation()
  const { teamSlug, postSlug } = useParams<{ teamSlug: string; postSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showUnpublishConfirm, setShowUnpublishConfirm] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [showUncancelConfirm, setShowUncancelConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false)

  const { post: postQuery } = usePostDetailData(teamSlug, postSlug)
  const { data: post, error, refetch } = postQuery
  const postRead = readState(postQuery)
  // The post's embedded team: no `GET team`, closed to a reader by link (docs/LEDGER_*.md WEB-166).
  const team = post?.team

  const updateMutation = useUpdatePost()
  const deleteMutation = useDeletePost()
  const undeleteMutation = useUndeletePost()
  const purgeMutation = usePurgePost()
  const removeOnLeave = useRemoveQueryOnLeave()

  useCanonicalPath(team && post ? paths.post(team.slug, post.slug) : undefined)

  if (postRead.isLoading || postRead.isError || !post || !team) {
    return (
      <Container size="lg" py="xl">
        <QueryStateBoundary
          replacesPage
          isLoading={postRead.isLoading}
          isError={postRead.isError}
          error={error}
          isNotFound={!post || !team}
          onRetry={() => void refetch()}
          skeleton={<DetailPageSkeleton withMap={false} />}
          notFound={{
            title: t('posts.detail.notFound.title'),
            message: t('posts.detail.notFound.message'),
            backTo: paths.team(teamSlug!),
            backLabel: t('posts.title'),
          }}
        >
          {null}
        </QueryStateBoundary>
      </Container>
    )
  }

  // The backend's answers for this post (docs/LEDGER_*.md WEB-166, decision D7).
  const canEdit = post.permissions.canEdit
  const canReadComments = !!post.permissions.canComment

  // A post's date is entered, a rendezvous in its (the team's) zone (docs/LEDGER_*.md API-60).
  const formattedDate = <Rendezvous date={post.dateTime} zone={post.timezone} variant="detail" />

  // Every screen that shows the post, the home page and the dashboard included (WEB-388)
  const invalidatePosts = () => {
    invalidateTeamPublications(queryClient, teamSlug!)
    queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(teamSlug!, postSlug!) })
  }

  const handlePublish = () => {
    updateMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug!, data: postStatusRequest(post, Status.PUBLISHED) },
      {
        onSuccess: () => {
          invalidatePosts()
          notifications.show({ message: i18next.t('posts.notifications.updated'), color: 'green' })
        },
      }
    )
  }

  const handleUnpublish = () => {
    updateMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug!, data: postStatusRequest(post, Status.DRAFT) },
      {
        onSuccess: () => {
          invalidatePosts()
          notifications.show({ message: i18next.t('posts.notifications.updated'), color: 'green' })
          setShowUnpublishConfirm(false)
        },
      }
    )
  }

  const handleCancel = () => {
    updateMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug!, data: postStatusRequest(post, Status.CANCELLED) },
      {
        onSuccess: () => {
          invalidatePosts()
          notifications.show({ message: i18next.t('posts.notifications.updated'), color: 'green' })
          setShowCancelConfirm(false)
        },
      }
    )
  }

  // Back to draft, as a ride or a trip: one rereads before publishing again (WEB-348).
  const handleUncancel = () => {
    updateMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug!, data: postStatusRequest(post, Status.DRAFT) },
      {
        onSuccess: () => {
          invalidatePosts()
          notifications.show({ message: i18next.t('posts.notifications.updated'), color: 'green' })
          setShowUncancelConfirm(false)
        },
      }
    )
  }

  const handleDelete = () => {
    deleteMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug! },
      {
        onSuccess: () => {
          // Not the post's own detail: this page still shows it, a refetch would be a 404.
          invalidateTeamPublications(queryClient, teamSlug!)
          notifications.show({ message: i18next.t('posts.notifications.deleted'), color: 'green' })
          setShowDeleteConfirm(false)
          // Back to the feed, not the dashboard: the reader was managing publications.
          navigate(paths.teamPosts(teamSlug!))
        },
      }
    )
  }

  // Erases a post already in the trash: its cached detail is dropped once the page is left, a
  // refetch would be a 404.
  const handlePurge = () => {
    purgeMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug! },
      {
        onSuccess: () => {
          removeOnLeave(getGetPostQueryKey(teamSlug!, postSlug!))
          invalidateTeamPublications(queryClient, teamSlug!)
          notifications.show({ message: i18next.t('posts.notifications.purged'), color: 'green' })
          setShowPurgeConfirm(false)
          navigate(paths.teamPosts(teamSlug!))
        },
      }
    )
  }

  const handleRestore = () => {
    undeleteMutation.mutate(
      { teamSlug: teamSlug!, postSlug: postSlug! },
      {
        onSuccess: () => {
          invalidatePosts()
          notifications.show({ message: i18next.t('posts.notifications.restored'), color: 'green' })
        },
      }
    )
  }

  return (
    <Container size="md" py="xl">
      <Stack>
        {/* Way back to the team: this page is not mounted inside TeamLayout */}
        <TeamContextBanner team={team} mb={0} />

        {/* Header (docs/LEDGER_*.md WEB-206): the title is the page's h1 */}
        <DetailHeader
          mb={0}
          logo={<EntityLogo logo={post.media.assets.logo} alt={post.name} size="lg" />}
          title={post.name}
          badges={
            <Badge color={STATUS_COLORS[post.status]} variant="light">
              {t(`status.${post.status satisfies 'DRAFT' | 'PUBLISHED' | 'CANCELLED'}`)}
            </Badge>
          }
          edit={
            canEdit && (
              <EditMenuButton to={paths.postEdit(teamSlug!, postSlug!)}>
                {post.status === Status.DRAFT && (
                  <Menu.Item
                    onClick={handlePublish}
                    disabled={updateMutation.isPending}
                    color="success"
                    leftSection={updateMutation.isPending ? <Loader size="sm" /> : undefined}
                  >
                    {t('actions.publish')}
                  </Menu.Item>
                )}
                {post.status === Status.PUBLISHED && (
                  <>
                    <Menu.Item onClick={() => setShowUnpublishConfirm(true)} c={WARNING_TEXT}>
                      {t('actions.unpublish')}
                    </Menu.Item>
                    <Menu.Item onClick={() => setShowCancelConfirm(true)} c={WARNING_TEXT}>
                      {t('posts.detail.actions.cancel')}
                    </Menu.Item>
                  </>
                )}
                {post.status === Status.CANCELLED && (
                  <Menu.Item onClick={() => setShowUncancelConfirm(true)} color="green">
                    {t('posts.detail.actions.uncancel')}
                  </Menu.Item>
                )}
                {post.deleted && (
                  <Menu.Item
                    onClick={handleRestore}
                    color="green"
                    disabled={undeleteMutation.isPending}
                  >
                    {t('actions.restore')}
                  </Menu.Item>
                )}
                {post.deleted && post.permissions.canDelete && (
                  <Menu.Item onClick={() => setShowPurgeConfirm(true)} color="danger">
                    {t('actions.purge')}
                  </Menu.Item>
                )}
                {post.permissions.canDelete && !post.deleted && (
                  <>
                    <Menu.Divider />
                    <Menu.Item onClick={() => setShowDeleteConfirm(true)} color="danger">
                      {t('actions.delete')}
                    </Menu.Item>
                  </>
                )}
              </EditMenuButton>
            )
          }
          shareTitle={post.name}
          more={
            <ContentActionsMenu
              teamSlug={post.team.slug}
              teamName={post.team.name}
              targetType={ReportTargetType.POST}
              targetId={post.id}
              onReported={() => navigate(team.accessible ? paths.team(team.slug) : paths.home())}
            />
          }
        >
          <MediaDisplay media={post.media} />
          {post.status === Status.DRAFT && post.publishAt && (
            <Group gap="xs">
              <IconCalendar size={16} color="var(--mantine-color-yellow-text)" />
              <Text size="sm" c="var(--mantine-color-yellow-text)">
                <Rendezvous
                  date={post.publishAt}
                  zone={post.timezone}
                  variant="detail"
                  template={(date) => t('posts.detail.scheduledPublish', { date })}
                />
              </Text>
            </Group>
          )}
          <Group>
            {/* The author, unless the team signs the post and the reader is not one who may know
                (docs/LEDGER_*.md API-6): then the team banner above is the signature. */}
            {post.createdBy && (
              <Group gap="xs" wrap="nowrap">
                <UserAvatar user={post.createdBy} size="xs" />
                <Text size="sm">
                  {t('posts.author.byline', { name: post.createdBy.displayName })}
                </Text>
                {post.signedAsTeam && (
                  <Text size="xs" c="dimmed">
                    {t('posts.author.onBehalfOfTeam')}
                  </Text>
                )}
              </Group>
            )}
            <Group gap="xs">
              <IconCalendar size={16} color="var(--mantine-color-dimmed)" />
              <Text size="sm" c="dimmed">
                {formattedDate}
              </Text>
            </Group>
          </Group>
          {/* The team tags, every one of them (cards show the first three). */}
          <TagList tags={post.tags} />
        </DetailHeader>

        {/* Comments Section - only visible to team members */}
        {canReadComments && (
          <CommentSection
            teamSlug={teamSlug!}
            teamName={team.name}
            entityType="posts"
            entitySlug={postSlug!}
            isOrganizer={canEdit}
          />
        )}

        {/* Confirmation Dialogs */}
        <ConfirmDialog
          isOpen={showUnpublishConfirm}
          onClose={() => setShowUnpublishConfirm(false)}
          onConfirm={handleUnpublish}
          title={t('actions.unpublish')}
          message={t('posts.detail.confirmations.unpublish')}
          confirmText={t('actions.unpublish')}
          variant="warning"
          isLoading={updateMutation.isPending}
        />
        <ConfirmDialog
          isOpen={showCancelConfirm}
          onClose={() => setShowCancelConfirm(false)}
          onConfirm={handleCancel}
          title={t('posts.detail.actions.cancel')}
          message={t('posts.detail.confirmations.cancel')}
          confirmText={t('posts.detail.actions.cancel')}
          cancelText={t('posts.detail.actions.cancelKeep')}
          variant="warning"
          isLoading={updateMutation.isPending}
        />
        <ConfirmDialog
          isOpen={showUncancelConfirm}
          onClose={() => setShowUncancelConfirm(false)}
          onConfirm={handleUncancel}
          title={t('posts.detail.actions.uncancel')}
          message={t('posts.detail.confirmations.uncancel')}
          confirmText={t('posts.detail.actions.uncancel')}
          variant="info"
          isLoading={updateMutation.isPending}
        />
        <ConfirmDialog
          isOpen={showDeleteConfirm}
          onClose={() => setShowDeleteConfirm(false)}
          onConfirm={handleDelete}
          title={t('actions.delete')}
          message={t('posts.detail.confirmations.delete')}
          confirmText={t('actions.delete')}
          variant="danger"
          isLoading={deleteMutation.isPending}
        />
        <ConfirmDialog
          isOpen={showPurgeConfirm}
          onClose={() => setShowPurgeConfirm(false)}
          onConfirm={handlePurge}
          title={t('actions.purge')}
          message={t('posts.detail.confirmations.purge')}
          confirmText={t('actions.purge')}
          variant="danger"
          isLoading={purgeMutation.isPending}
        />
      </Stack>
    </Container>
  )
}
