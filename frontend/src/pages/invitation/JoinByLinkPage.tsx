import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { IconLogin, IconRefresh, IconUsers, IconX } from '@tabler/icons-react'
import { Alert, Button, Center, Loader, Text } from '@mantine/core'
import { TransactionalCard, TransactionalCardShell } from '@/components/common/TransactionalCard'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { useAuthStore } from '@/store/authStore'
import { joinByInviteLink, previewInviteLink } from '@/api/endpoints/invitations/invitations'
import { getGetTeamQueryKey, getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import { getGetMembersQueryKey } from '@/api/endpoints/team-members/team-members'
import { invalidateNotifications } from '@/lib/notificationInvalidation'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { ApiClientError, apiErrorCode } from '@/lib/apiError'
import { clearPendingJoinLink, savePendingJoinLink } from '@/lib/pendingJoinLink'

const errorCodeOf = (error: unknown) => (error ? apiErrorCode(error) : null)

/**
 * Where a team's invitation link lands (API-340). Reading it joins nobody: a mail or chat preview
 * robot opens the page too, so joining takes the button, and its POST.
 */
export function JoinByLinkPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const logout = useAuthStore((state) => state.logout)
  const token = searchParams.get('token')

  const [isJoining, setIsJoining] = useState(false)
  const [joinError, setJoinError] = useState<unknown>(null)

  // Read again once signed in: the slug is only given to someone already in the team.
  const preview = useQuery({
    queryKey: ['inviteLinkPreview', token, isAuthenticated],
    queryFn: () => previewInviteLink({ token: token! }, { skipErrorToast: true }),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  })

  // Kept as soon as a signed-out visitor reads a live link: the header's sign-in button leads to the
  // sign-up too, and its activation mail opens another tab. Signed in, there is nothing to resume.
  const isLive = preview.isSuccess
  useEffect(() => {
    if (!token || !isLive) return
    if (isAuthenticated) clearPendingJoinLink()
    else savePendingJoinLink(token)
  }, [token, isLive, isAuthenticated])

  const code = errorCodeOf(joinError) ?? errorCodeOf(preview.error)

  const handleJoin = async () => {
    if (!token) return
    setIsJoining(true)
    setJoinError(null)
    try {
      const member = await joinByInviteLink({ token }, { skipErrorToast: true })
      const { slug } = member.team
      // A public team may have been read before joining: its page would still offer « Rejoindre ».
      queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(slug) })
      queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(slug) })
      queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
      invalidateTeamDashboard(queryClient, slug)
      invalidateNotifications(queryClient)
      // `replace`: the token leaves the history with this page.
      navigate(paths.team(slug), { replace: true })
    } catch (error: unknown) {
      setJoinError(error)
      setIsJoining(false)
    }
  }

  const backToTeams = { label: t('invitations.accept.backToTeams'), to: paths.teams() }

  if (!token || code === 'TEAM_INVITE_INVALID') {
    return (
      <TransactionalCard
        icon={<IconX size={48} color="var(--mantine-color-danger-6)" />}
        title={t('invitations.link.unavailableTitle')}
        description={t('invitations.link.unavailableBody')}
        back={backToTeams}
      />
    )
  }

  if (preview.isError) {
    // Says nothing of the link itself, which may well work: a retry is all there is to do.
    return (
      <TransactionalCard
        icon={<IconX size={48} color="var(--mantine-color-danger-6)" />}
        title={t('invitations.link.pageTitle')}
        description={
          code === 'TEAM_INVITE_LINK_RATE_LIMITED'
            ? t('errors.api.TEAM_INVITE_LINK_RATE_LIMITED')
            : t('invitations.link.loadError')
        }
        actions={
          <Button
            onClick={() => void preview.refetch()}
            loading={preview.isFetching}
            leftSection={<IconRefresh size={16} />}
            fullWidth
          >
            {t('generic.retry')}
          </Button>
        }
        back={backToTeams}
      />
    )
  }

  if (!preview.data) {
    return (
      <TransactionalCardShell>
        <Center>
          <Loader />
        </Center>
      </TransactionalCardShell>
    )
  }

  const { teamName, teamSlug } = preview.data

  if (code === 'TEAM_MEMBER_LIMIT_REACHED') {
    const details = joinError instanceof ApiClientError ? joinError.error.errorDetails : undefined
    return (
      <TransactionalCard
        icon={<IconUsers size={48} />}
        title={t('invitations.accept.teamFullTitle')}
        description={
          details && 'limit' in details
            ? t('invitations.link.teamFullBody', { team: teamName, limit: details.limit })
            : t('errors.api.TEAM_MEMBER_LIMIT_REACHED', { ...details })
        }
        back={backToTeams}
      />
    )
  }

  return (
    <TransactionalCard
      icon={<IconUsers size={48} />}
      title={t('invitations.link.title', { team: teamName })}
      description={teamSlug ? undefined : t('invitations.link.body')}
      actions={
        teamSlug ? (
          <Button component={PrefetchLink} to={paths.team(teamSlug)} fullWidth>
            {t('invitations.accept.goToTeam')}
          </Button>
        ) : isAuthenticated ? (
          <>
            <Button onClick={() => void handleJoin()} loading={isJoining} fullWidth>
              {t('invitations.accept.join')}
            </Button>
            <Button
              variant="subtle"
              onClick={() => logout({ redirectTo: `${location.pathname}${location.search}` })}
              fullWidth
            >
              {t('invitations.accept.switchAccount')}
            </Button>
          </>
        ) : (
          <Button
            component={PrefetchLink}
            to={paths.login()}
            state={{ from: location }}
            leftSection={<IconLogin size={16} />}
            fullWidth
          >
            {t('invitations.link.signIn')}
          </Button>
        )
      }
    >
      {teamSlug && (
        <Alert color="success">{t('invitations.accept.alreadyMember', { team: teamName })}</Alert>
      )}
      {joinError != null && <Alert color="orange">{t(`errors.api.${code ?? 'UNKNOWN'}`)}</Alert>}
      {!teamSlug && !isAuthenticated && (
        <Text size="sm" ta="center">
          {t('invitations.link.signInPrompt')}
        </Text>
      )}
    </TransactionalCard>
  )
}
