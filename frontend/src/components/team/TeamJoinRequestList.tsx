import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import {
  ActionIcon,
  Alert,
  Anchor,
  Box,
  Button,
  Group,
  Menu,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconDots, IconFlag } from '@tabler/icons-react'
import {
  getListJoinRequestsQueryKey,
  useAcceptJoinRequest,
  useDeclineJoinRequest,
  useListJoinRequests,
} from '@/api/endpoints/team-join-requests/team-join-requests'
import {
  getGetMembersPushReachQueryKey,
  getGetMembersQueryKey,
} from '@/api/endpoints/team-members/team-members'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { ReportTargetType, type TeamDetailDto, type TeamJoinRequestDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { useResponsive } from '@/hooks/useResponsive'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { HELP_PAGES, isHelpPageAvailable } from '@/pages/help/helpCatalog'
import { joinRequestsParams } from '@/pages/team/teamMembersData'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { useFormattedDate } from '@/utils/dateFormat'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { UserAvatar } from '../common/UserAvatar'
import { ReportModal } from '../moderation/ReportModal'
import { isTeamFull } from './memberLimitRules'

/**
 * The pending requests to join, at the head of the members page (docs/LEDGER_*.md API-341). For
 * the team's administrators only: the caller renders it once that is established, so nobody else
 * ever asks the server for names. Hidden when there is none.
 */
export function TeamJoinRequestList({ team }: { team: TeamDetailDto }) {
  const { t } = useTranslation()
  const titleId = useId()
  const placesId = useId()
  const queryClient = useQueryClient()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const [toDecline, setToDecline] = useState<TeamJoinRequestDto | null>(null)

  const query = useListJoinRequests(team.slug, joinRequestsParams)
  const acceptMutation = useAcceptJoinRequest()
  const declineMutation = useDeclineJoinRequest()

  const requests = query.data?.requests ?? []

  if (query.isError && !query.data) {
    return (
      <Alert color="red" variant="light" mb="lg">
        <Group justify="space-between">
          <Text size="sm">{t('teams.joinRequests.loadError')}</Text>
          <Button size="xs" variant="default" onClick={() => void query.refetch()}>
            {t('teams.joinRequests.retry')}
          </Button>
        </Group>
      </Alert>
    )
  }
  if (requests.length === 0) return null

  // Reread after every decision, refused ones included: a request closed elsewhere leaves the list.
  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: getListJoinRequestsQueryKey(team.slug) })
    void queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(team.slug) })
    void queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(team.slug) })
    void queryClient.invalidateQueries({ queryKey: getGetMembersPushReachQueryKey(team.slug) })
    invalidateTeamDashboard(queryClient, team.slug)
  }

  const accept = (request: TeamJoinRequestDto) =>
    acceptMutation.mutate(
      { teamSlug: team.slug, requestId: request.id },
      {
        onSuccess: () =>
          notifications.show({
            message: i18next.t('teams.joinRequests.accepted', {
              name: request.user.displayName,
            }),
            color: 'green',
          }),
        onSettled: reread,
      }
    )

  const decline = () => {
    if (!toDecline) return
    declineMutation.mutate(
      { teamSlug: team.slug, requestId: toDecline.id },
      {
        onSuccess: () =>
          notifications.show({
            message: i18next.t('teams.joinRequests.declined'),
            color: 'green',
          }),
        onSettled: () => {
          setToDecline(null)
          reread()
        },
      }
    )
  }

  const places =
    team.memberLimit != null ? Math.max(team.memberLimit - team.memberCount, 0) : undefined
  const full = isTeamFull(team) && !isPlatformAdmin
  const plansPage = HELP_PAGES.find((page) => page.id === 'plans' && isHelpPageAvailable(page))
  const busy = acceptMutation.isPending || declineMutation.isPending

  return (
    <Paper component="section" withBorder p="md" mb="lg" aria-labelledby={titleId}>
      <Title order={3} id={titleId}>
        {t('teams.joinRequests.title', { count: query.data?.total ?? requests.length })}
      </Title>
      {places !== undefined && (
        <Text size="sm" c="dimmed">
          <span id={placesId}>
            {places > 0
              ? t('teams.joinRequests.places', { count: places })
              : t('teams.joinRequests.noPlace')}
          </span>{' '}
          {plansPage && (
            <Anchor
              component={PrefetchLink}
              to={paths.helpPage(plansPage.slugs[getCurrentLocale()])}
              size="sm"
            >
              {t('teams.joinRequests.seePlan')}
            </Anchor>
          )}
        </Text>
      )}

      <Stack gap={0} mt="sm">
        {requests.map((request) => (
          <JoinRequestRow
            key={request.id}
            team={team}
            request={request}
            acceptDisabled={full}
            disabledReasonId={full ? placesId : undefined}
            accepting={
              acceptMutation.isPending && acceptMutation.variables?.requestId === request.id
            }
            busy={busy}
            onAccept={() => accept(request)}
            onDecline={() => setToDecline(request)}
          />
        ))}
      </Stack>

      <ConfirmDialog
        isOpen={toDecline !== null}
        onClose={() => setToDecline(null)}
        onConfirm={decline}
        title={t('teams.joinRequests.decline')}
        message={t('teams.joinRequests.declineConfirm', {
          name: toDecline?.user.displayName ?? '',
        })}
        confirmText={t('teams.joinRequests.decline')}
        isLoading={declineMutation.isPending}
        variant="danger"
      />
    </Paper>
  )
}

interface JoinRequestRowProps {
  team: TeamDetailDto
  request: TeamJoinRequestDto
  acceptDisabled: boolean
  disabledReasonId?: string
  accepting: boolean
  busy: boolean
  onAccept: () => void
  onDecline: () => void
}

function JoinRequestRow({
  team,
  request,
  acceptDisabled,
  disabledReasonId,
  accepting,
  busy,
  onAccept,
  onDecline,
}: JoinRequestRowProps) {
  const { t } = useTranslation()
  const { isMobile } = useResponsive()
  const { formatRelative, isGuessedTimezone } = useFormattedDate()
  const [reporting, setReporting] = useState(false)

  return (
    <Box
      py="sm"
      style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
      data-testid="join-request"
    >
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <UserAvatar user={request.user} size="md" />
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={500} style={{ overflowWrap: 'anywhere' }}>
            {request.user.displayName}
          </Text>
          <Text size="xs" c="dimmed" suppressHydrationWarning={isGuessedTimezone}>
            {formatRelative(request.createdAt)}
          </Text>
          {/* Plain text, line breaks kept: never rendered as Markdown or HTML. */}
          {request.message && (
            <Text size="sm" mt={4} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {request.message}
            </Text>
          )}
        </Box>
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label={t('moderation.menu.ariaLabel')}>
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconFlag size={16} />} onClick={() => setReporting(true)}>
              {t('teams.joinRequests.report')}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>

      <Group mt="xs" gap="xs" justify="flex-end" grow={isMobile}>
        <Button variant="default" onClick={onDecline} disabled={busy}>
          {t('teams.joinRequests.decline')}
        </Button>
        <Button
          onClick={onAccept}
          loading={accepting}
          disabled={acceptDisabled || busy}
          aria-describedby={disabledReasonId}
        >
          {t('teams.joinRequests.accept')}
        </Button>
      </Group>

      <ReportModal
        opened={reporting}
        onClose={() => setReporting(false)}
        teamSlug={team.slug}
        teamName={team.name}
        targetType={ReportTargetType.MEMBER}
        targetId={request.user.id}
        joinRequestId={request.id}
      />
    </Box>
  )
}
