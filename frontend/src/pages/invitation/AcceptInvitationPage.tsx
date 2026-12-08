import { useEffect, useRef, useState } from 'react'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { IconCheck, IconX, IconUsers, IconLogin } from '@tabler/icons-react'
import { Alert, Button, Center, Loader, Text } from '@mantine/core'
import { TransactionalCard, TransactionalCardShell } from '@/components/common/TransactionalCard'
import { invalidateNotifications } from '@/lib/notificationInvalidation'
import { paths } from '@/config/paths'
import { useAuthStore } from '@/store/authStore'
import { preview, accept } from '@/api/endpoints/invitations/invitations'
import { getListTeamsQueryKey, useGetTeam } from '@/api/endpoints/teams/teams'
import { ApiClientError } from '@/lib/apiError'
import type { ErrorCode, InvitationPreviewDto } from '@/api/dto'

/**
 * Where an invitation e-mail lands.
 *
 * One page for three states — signed in, signed out with an account, signed out without one —
 * which is why both e-mail templates point here. The preview call is public precisely so that a
 * signed-out visitor is told who is inviting them and to what, instead of being dropped on a bare
 * login form with no explanation.
 *
 * The token is kept in sessionStorage across the login or sign-up detour, so coming back does not
 * depend on the browser having preserved the query string.
 */
const TOKEN_STORAGE_KEY = 'pendingInvitationToken'

// 'full': the invitation is still valid, but the team reached its plan's member cap since it was
// sent (docs/LEDGER_*.md WEB-223) — not an « unavailable » invitation.
type PageState = 'loading' | 'ready' | 'accepted' | 'error' | 'full'

export function AcceptInvitationPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const logout = useAuthStore((state) => state.logout)

  const token = searchParams.get('token')

  const [state, setState] = useState<PageState>(() => (token ? 'loading' : 'error'))
  const [invitation, setInvitation] = useState<InvitationPreviewDto | null>(null)
  const [failureCode, setFailureCode] = useState<ErrorCode | null>(null)
  const [failureDetails, setFailureDetails] = useState<Record<string, unknown>>({})
  const [memberLimit, setMemberLimit] = useState<number | null>(null)
  const [isAccepting, setIsAccepting] = useState(false)
  const hasLoaded = useRef(false)

  // An invitation that is no longer PENDING may simply be one this very member already accepted:
  // replaying the link is a success on the server's side, so it must not read as "no longer valid"
  // here. Only a member gets a role back; anyone else is told the invitation is spent.
  const checkMembership = isAuthenticated && invitation !== null && !invitation.redeemable
  const { data: invitedTeam, isLoading: isCheckingMembership } = useGetTeam(
    invitation?.teamSlug ?? '',
    {
      query: { enabled: checkMembership, retry: false },
      request: { skipErrorToast: true },
    }
  )
  const membershipPending = checkMembership && isCheckingMembership
  const isAlreadyMember = checkMembership && Boolean(invitedTeam?.role)

  useEffect(() => {
    if (!token || hasLoaded.current) {
      return
    }
    hasLoaded.current = true
    // Survives the trip through login or sign-up.
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token)

    // The card says why, like every refusal below: no toast on top
    preview({ token }, { skipErrorToast: true })
      .then((data) => {
        setInvitation(data)
        setState('ready')
      })
      .catch((error) => {
        setFailureCode(error instanceof ApiClientError ? error.error.code : null)
        setState('error')
      })
  }, [token])

  const handleAccept = () => {
    if (!token) return
    setIsAccepting(true)
    setFailureCode(null)
    // This page renders every refusal itself: the generic toast would say it a second time.
    accept({ token }, { skipErrorToast: true })
      .then(() => {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY)
        // A new membership: every teams listing, the team switcher's (WEB-111) and the home's included.
        queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
        invalidateNotifications(queryClient)
        setState('accepted')
        if (invitation) {
          navigate(paths.team(invitation.teamSlug), { replace: true })
        }
      })
      .catch((error) => {
        const apiError = error instanceof ApiClientError ? error.error : null
        if (apiError?.code === 'TEAM_MEMBER_LIMIT_REACHED') {
          const details = apiError.errorDetails
          setMemberLimit(details && 'limit' in details ? details.limit : null)
          setState('full')
          return
        }
        setFailureCode(apiError?.code ?? null)
        setFailureDetails({ ...(apiError?.errorDetails ?? {}) })
        setState('error')
      })
      .finally(() => setIsAccepting(false))
  }

  // Whoever is signed in is not who the invitation is for. Signing out and coming back to this very
  // URL is the way through, so it is offered as a button rather than left as an exercise. logout()
  // reloads the page it is told to — by default the login page, which would drop the invitation.
  const handleSwitchAccount = () => logout({ redirectTo: `${location.pathname}${location.search}` })

  if (state === 'loading') {
    return (
      <TransactionalCardShell>
        <Center>
          <Loader />
        </Center>
      </TransactionalCardShell>
    )
  }

  if (state === 'error' || !invitation) {
    return (
      <TransactionalCard
        icon={<IconX size={48} color="var(--mantine-color-danger-6)" />}
        title={t('invitations.accept.unavailableTitle')}
        description={
          failureCode
            ? t(`errors.api.${failureCode}`, failureDetails)
            : t('invitations.accept.unavailableBody')
        }
        actions={
          failureCode === 'TEAM_INVITE_EMAIL_MISMATCH' && isAuthenticated ? (
            <Button onClick={handleSwitchAccount} fullWidth>
              {t('invitations.accept.switchAccount')}
            </Button>
          ) : undefined
        }
        back={{ label: t('invitations.accept.backToTeams'), to: paths.teams() }}
      />
    )
  }

  if (state === 'full') {
    return (
      <TransactionalCard
        icon={<IconUsers size={48} />}
        title={t('invitations.accept.teamFullTitle')}
        description={
          memberLimit !== null
            ? t('invitations.accept.teamFullBody', {
                team: invitation.teamName,
                limit: memberLimit,
              })
            : t('invitations.accept.teamFullBodyNoLimit', { team: invitation.teamName })
        }
        back={{ label: t('invitations.accept.backToTeams'), to: paths.teams() }}
      />
    )
  }

  if (state === 'accepted') {
    return (
      <TransactionalCard
        icon={<IconCheck size={48} color="var(--mantine-color-success-6)" />}
        title={t('invitations.accept.joined', { team: invitation.teamName })}
      />
    )
  }

  const showNotRedeemable = !invitation.redeemable && !isAlreadyMember && !membershipPending
  // No action at all while the membership loads or when the link can no longer be used: leave
  // `actions` out rather than pass an empty fragment, which would still draw its Stack.
  const hasActions = isAlreadyMember || invitation.redeemable

  return (
    <TransactionalCard
      icon={<IconUsers size={48} />}
      title={t('invitations.accept.title', {
        inviter: invitation.inviterName,
        team: invitation.teamName,
      })}
      description={t('invitations.accept.subtitle', {
        role: t(`roles.${invitation.role}`),
        email: invitation.maskedEmail,
      })}
      actions={
        hasActions ? (
          <>
            {isAlreadyMember && (
              <Button component={PrefetchLink} to={paths.team(invitation.teamSlug)} fullWidth>
                {t('invitations.accept.goToTeam')}
              </Button>
            )}
            {invitation.redeemable && isAuthenticated && (
              <>
                <Button onClick={handleAccept} loading={isAccepting} fullWidth>
                  {t('invitations.accept.join')}
                </Button>
                <Button variant="subtle" onClick={handleSwitchAccount} fullWidth>
                  {t('invitations.accept.switchAccount')}
                </Button>
              </>
            )}
            {invitation.redeemable && !isAuthenticated && (
              <Button
                component={PrefetchLink}
                to={paths.login()}
                state={{ from: location }}
                leftSection={<IconLogin size={16} />}
                fullWidth
              >
                {t('invitations.accept.signIn')}
              </Button>
            )}
          </>
        ) : undefined
      }
      back={
        // A spent link leaves nothing to do here: the way out is the team list, as on the error card.
        showNotRedeemable
          ? { label: t('invitations.accept.backToTeams'), to: paths.teams() }
          : undefined
      }
    >
      {membershipPending && (
        <Center>
          <Loader size="sm" />
        </Center>
      )}
      {isAlreadyMember && (
        <Alert color="success">
          {t('invitations.accept.alreadyMember', { team: invitation.teamName })}
        </Alert>
      )}
      {showNotRedeemable && <Alert color="orange">{t('invitations.accept.notRedeemable')}</Alert>}
      {invitation.redeemable && !isAuthenticated && (
        <Text size="sm" ta="center">
          {t('invitations.accept.signInPrompt')}
        </Text>
      )}
    </TransactionalCard>
  )
}
