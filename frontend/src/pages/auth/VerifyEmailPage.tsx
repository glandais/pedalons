import { useEffect, useRef, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation, Trans } from 'react-i18next'
import { useForm } from '@mantine/form'
import {
  IconCheck,
  IconX,
  IconFingerprint,
  IconLock,
  IconAlertTriangle,
  IconMailOpened,
  IconUsers,
} from '@tabler/icons-react'
import { Alert, Stack, Text, Button, Loader, PasswordInput } from '@mantine/core'
import { TransactionalCard, TransactionalCardShell } from '@/components/common/TransactionalCard'
import { paths } from '@/config/paths'
import { useAuthStore } from '@/store/authStore'
import { isPasskeySupported, registerNewPasskey } from '@/lib/passkeys'
import { apiErrorCode } from '@/lib/apiError'
import { takePendingJoinLink } from '@/lib/pendingJoinLink'
import { readSiteHint } from '@/lib/centralSignIn'
import { useTeamSiteRestart } from '@/components/auth/useTeamSiteRestart'
import type { CentralContinuationDto, MyInvitationDto } from '@/api/dto'
import { listMyInvitations } from '@/api/endpoints/invitations/invitations'
import { useAcceptPendingInvitation } from '@/components/team/useAcceptPendingInvitation'
import {
  activateAccount,
  confirmEmailChange,
  previewEmailLink,
  refresh,
} from '@/api/endpoints/authentication/authentication'

type VerificationState =
  | 'loading'
  | 'activate'
  | 'passkey'
  | 'activated'
  | 'invited'
  | 'emailChanged'
  | 'emailTaken'
  | 'error'

/**
 * Where a sign-up or address-change link lands. Nothing happens on load but reading the link: the
 * page shows the address first, and a sign-up only completes once its password is chosen here.
 * Loading the page used to sign its reader into the account — anyone's, if someone else's link was
 * forwarded to them (docs/LEDGER_*.md SEC-9, audit M5) — with the password whoever signed up had
 * typed (SEC-24, audit L4).
 *
 * A sign-up ends on the account's pending invitations when it has any (docs/LEDGER_*.md WEB-193),
 * read from the server by address: the token the invitation page kept in sessionStorage is gone
 * when the mail's link opens in another tab or browser, which is the usual case.
 */
export function VerifyEmailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { user: currentUser, isAuthenticated, setAccessToken, setUser } = useAuthStore()

  const [state, setState] = useState<VerificationState>(() => (token ? 'loading' : 'error'))
  // The server refused the link itself, or there is none. Any other failure (network, 5xx) says nothing
  // of the link, which may still work: starting the sign-up again would kill it.
  const [isLinkDead, setIsLinkDead] = useState(!token)
  const [email, setEmail] = useState<string | null>(null)
  // An account created from a team site: where the mailed link leads on (docs/LEDGER_*.md API-269).
  const [continueTo, setContinueTo] = useState<CentralContinuationDto | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false)
  const [invitations, setInvitations] = useState<MyInvitationDto[]>([])
  const { acceptInvitation, isPending: isAccepting } = useAcceptPendingInvitation()
  const hasRead = useRef(false)
  // Asked from a team site: a dead link still offers to go back there (docs/LEDGER_*.md API-291).
  // A dead sign-up starts again there; an address already taken signs in there.
  const site = readSiteHint(searchParams.toString())
  const restart = useTeamSiteRestart(
    site,
    state === 'error' ? 'register' : undefined,
    (state === 'error' && isLinkDead) || state === 'emailTaken'
  )

  const form = useForm({
    initialValues: { password: '', confirmPassword: '' },
    validate: {
      password: (v) => (v.length < 8 ? t('auth.validation.passwordMin') : null),
      confirmPassword: (v, values) =>
        v !== values.password ? t('auth.validation.passwordMismatch') : null,
    },
  })

  useEffect(() => {
    if (!token || hasRead.current) {
      return
    }
    hasRead.current = true

    const read = async () => {
      try {
        const link = await previewEmailLink({ token }, { skipErrorToast: true })
        setEmail(link.email)
        if (link.kind === 'SIGN_UP') {
          setState('activate')
          return
        }
        // An address change needs no password and opens no session: it applies at once.
        await confirmEmailChange({ token }, { skipErrorToast: true })
        setState('emailChanged')
        if (useAuthStore.getState().isAuthenticated) {
          // The access token in hand names the old address, which the backend no longer resolves
          // (a 403, not a 401: the interceptor would not refresh). A fresh one carries the new
          // address. The change is applied either way, so a failure here is not the link's.
          try {
            const session = await refresh({ skipErrorToast: true })
            if (session.accessToken) setAccessToken(session.accessToken)
            if (session.user) setUser(session.user)
          } catch {
            // The next 401 refreshes the session; nothing to show here.
          }
        }
      } catch (error: unknown) {
        const code = apiErrorCode(error)
        setIsLinkDead(code === 'TOKEN_INVALID')
        setState(code === 'EMAIL_ALREADY_EXISTS' ? 'emailTaken' : 'error')
      }
    }

    void read()
  }, [token, setAccessToken, setUser])

  const handleActivate = async (values: { password: string }) => {
    if (!token) return
    setIsSubmitting(true)
    try {
      const data = await activateAccount(
        { token, password: values.password },
        { skipErrorToast: true }
      )
      if (data.accessToken) setAccessToken(data.accessToken)
      if (data.user) setUser(data.user)
      setContinueTo(data.continueTo ?? null)
      if (isPasskeySupported()) {
        setState('passkey')
      } else if (data.continueTo) {
        window.location.assign(data.continueTo.url)
      } else {
        if (await showInvitations()) setState('invited')
        else if (!openPendingJoinLink()) setState('activated')
      }
    } catch (error: unknown) {
      const code = apiErrorCode(error)
      setIsLinkDead(code === 'TOKEN_INVALID')
      // Taken since the sign-up: signing in is what remains (docs/LEDGER_*.md API-327).
      setState(code === 'EMAIL_ALREADY_EXISTS' ? 'emailTaken' : 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  /** Loads the new account's pending invitations; true when there is one to offer. */
  const showInvitations = async () => {
    try {
      const data = await listMyInvitations({ skipErrorToast: true })
      setInvitations(data.invitations)
      return data.invitations.length > 0
    } catch {
      // The home's banner offers them all the same.
      return false
    }
  }

  /** Back to the team link the sign-up started from, when there is one (API-340). */
  const openPendingJoinLink = () => {
    const pending = takePendingJoinLink()
    if (!pending) return false
    navigate(`${paths.teamJoin()}?token=${pending}`)
    return true
  }

  // After the passkey step, taken or declined: the invitations first, then a team link, the home
  // otherwise.
  const finish = async () => {
    // The team site offers its own invitations in its banner: no step here.
    if (continueTo) {
      window.location.assign(continueTo.url)
    } else if (await showInvitations()) {
      setState('invited')
    } else if (!openPendingJoinLink()) {
      navigate(paths.home())
    }
  }

  const handleRegisterPasskey = async () => {
    setIsRegisteringPasskey(true)
    try {
      await registerNewPasskey(undefined)
    } catch {
      // A failed registration does not hold up the account: carry on.
    }
    setIsRegisteringPasskey(false)
    await finish()
  }

  const cont = (label: string) => (
    <Button component={PrefetchLink} to={paths.home()} fullWidth>
      {label}
    </Button>
  )
  const toLogin = (
    <Button component={PrefetchLink} to={paths.login()} fullWidth>
      {t('auth.verifyEmail.success.login')}
    </Button>
  )

  switch (state) {
    case 'loading':
      return (
        <TransactionalCardShell>
          <Stack align="center" gap="md">
            <Loader size="lg" />
            <Text>{t('auth.verifyEmail.verifying')}</Text>
          </Stack>
        </TransactionalCardShell>
      )

    case 'activate':
      return (
        <TransactionalCard
          title={t('auth.verifyEmail.activate.title')}
          description={
            <Trans
              i18nKey="auth.verifyEmail.activate.message"
              values={{ email }}
              components={{ strong: <strong /> }}
            />
          }
        >
          {isAuthenticated && currentUser && currentUser.email !== email && (
            <Alert color="yellow" icon={<IconAlertTriangle size={18} />}>
              <Trans
                i18nKey="auth.verifyEmail.activate.signedInAs"
                values={{ current: currentUser.email, email }}
                components={{ strong: <strong /> }}
              />
            </Alert>
          )}
          <form onSubmit={form.onSubmit(handleActivate)}>
            <Stack>
              {/* The address, for password managers: they file the new password under it. */}
              <input
                type="email"
                name="email"
                autoComplete="username"
                value={email ?? ''}
                readOnly
                hidden
              />
              <PasswordInput
                label={t('auth.form.password')}
                placeholder={t('auth.form.passwordPlaceholder')}
                name="new-password"
                autoComplete="new-password"
                leftSection={<IconLock size={16} />}
                {...form.getInputProps('password')}
              />
              <PasswordInput
                label={t('auth.form.confirmPassword')}
                placeholder={t('auth.form.confirmPasswordPlaceholder')}
                name="new-password-confirm"
                autoComplete="new-password"
                leftSection={<IconLock size={16} />}
                {...form.getInputProps('confirmPassword')}
              />
              <Button type="submit" fullWidth loading={isSubmitting}>
                {t('auth.verifyEmail.activate.button')}
              </Button>
            </Stack>
          </form>
          <Text size="sm" c="dimmed" ta="center">
            {t('auth.verifyEmail.activate.notYours')}
          </Text>
        </TransactionalCard>
      )

    case 'passkey':
      return (
        <TransactionalCard
          icon={<IconFingerprint size={48} color="var(--mantine-color-primary-6)" />}
          title={t('auth.verifyEmail.passkey.title')}
          description={t('auth.verifyEmail.passkey.message')}
          actions={
            <>
              <Button
                onClick={handleRegisterPasskey}
                loading={isRegisteringPasskey}
                fullWidth
                leftSection={<IconFingerprint size={18} />}
              >
                {t('auth.verifyEmail.passkey.register')}
              </Button>
              <Button onClick={() => void finish()} variant="subtle" fullWidth>
                {t('auth.verifyEmail.passkey.skip')}
              </Button>
            </>
          }
        />
      )

    case 'activated':
      return (
        <TransactionalCard
          icon={<IconCheck size={48} color="var(--mantine-color-green-6)" />}
          title={t('auth.verifyEmail.success.title')}
          description={t('auth.verifyEmail.success.message')}
          actions={cont(t('auth.verifyEmail.success.continue'))}
        />
      )

    case 'invited':
      return (
        <TransactionalCard
          icon={<IconMailOpened size={48} color="var(--mantine-color-primary-6)" />}
          title={t('auth.verifyEmail.invited.title')}
          description={t('invitations.banner.title', { count: invitations.length })}
          actions={
            <Button component={PrefetchLink} to={paths.home()} variant="subtle" fullWidth>
              {t('auth.verifyEmail.invited.later')}
            </Button>
          }
        >
          {invitations.map((invitation) => (
            <Stack key={invitation.id} gap="xs">
              <Text ta="center">
                {t('invitations.banner.line', {
                  inviter: invitation.inviterName,
                  team: invitation.team.name,
                })}
              </Text>
              <Button
                onClick={() => acceptInvitation(invitation)}
                loading={isAccepting}
                fullWidth
                leftSection={<IconUsers size={18} />}
              >
                {invitations.length === 1
                  ? t('invitations.accept.join')
                  : t('auth.verifyEmail.invited.joinTeam', { team: invitation.team.name })}
              </Button>
            </Stack>
          ))}
        </TransactionalCard>
      )

    case 'emailChanged':
      return (
        <TransactionalCard
          icon={<IconCheck size={48} color="var(--mantine-color-green-6)" />}
          title={t('auth.verifyEmail.emailChanged.title')}
          description={
            <Trans
              i18nKey="auth.verifyEmail.emailChanged.message"
              values={{ email }}
              components={{ strong: <strong /> }}
            />
          }
          actions={isAuthenticated ? cont(t('auth.verifyEmail.success.continue')) : toLogin}
        />
      )

    case 'emailTaken':
    case 'error':
      return (
        <TransactionalCard
          icon={<IconX size={48} color="var(--mantine-color-red-6)" />}
          title={t('auth.verifyEmail.error.title')}
          description={
            state === 'emailTaken'
              ? t('auth.verifyEmail.emailChanged.taken')
              : t('auth.verifyEmail.error.message')
          }
          actions={
            restart ? (
              <>
                <Button
                  component="a"
                  href={restart.url}
                  fullWidth
                  data-testid="restart-on-team-site"
                >
                  {state === 'emailTaken'
                    ? t('auth.verifyEmail.error.signInOnSite', { site: restart.siteName })
                    : t('auth.verifyEmail.error.signUpOnSite', { site: restart.siteName })}
                </Button>
                <Button component={PrefetchLink} to={paths.login()} fullWidth variant="subtle">
                  {t('auth.verifyEmail.success.login')}
                </Button>
              </>
            ) : (
              toLogin
            )
          }
        />
      )
  }
}
