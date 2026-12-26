import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Anchor, Button, Center, Loader, Stack, Text } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { LoginForm } from '@/components/auth/LoginForm'
import {
  TransactionalCard,
  TransactionalCardContent,
  TransactionalCardShell,
} from '@/components/common/TransactionalCard'
import { useAuth } from '@/hooks/useAuth'
import { useAppName } from '@/hooks/useAppName'
import { useAuthStore } from '@/store/authStore'
import { paths } from '@/config/paths'
import { ErrorCode } from '@/api/dto'
import {
  useAuthorizeCentralSignIn,
  useCentralSignInRequest,
} from '@/api/endpoints/authentication/authentication'
import { apiErrorCode, apiErrorStatus } from '@/lib/apiError'
import { centralLoginLeavesTo } from './centralLoginData'
import { centralQuery, centralReturnOf, readCentralContext, withoutMode } from '@/lib/centralSignIn'

/**
 * A long name or a narrow phone: the label wraps instead of running out of the card (seen on a
 * Pixel at 411 px, docs/LEDGER_*.md WEB-317).
 */
const WRAPPING = {
  h: 'auto',
  py: 'xs',
  styles: { label: { whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.3 } },
} as const

/**
 * The main site's sign-in screen for a team's own domain (docs/LEDGER_*.md API-269, WEB-317): the
 * team site's `/api/auth/central/start` sent the browser here. Someone anonymous signs in on the
 * usual form; someone already signed in is asked to confirm — « Continuer en tant que … » — because
 * a link alone must never open a session on a host the member did not choose. Either way, only a
 * click or a sign-in typed on this page asks for the code, with the bearer token of this site.
 */
export function CentralLoginPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const queryClient = useQueryClient()
  const appName = useAppName()
  const { user, isAuthenticated, isLoading } = useAuth()
  const ctx = readCentralContext(location.search)
  // Set before the request goes: a sign-in typed here flips `isAuthenticated`, and the « Continuer »
  // card must not flash while the code is on its way.
  const [continuing, setContinuing] = useState(false)
  const [invalid, setInvalid] = useState(false)

  const request = useCentralSignInRequest(
    ctx
      ? {
          client_id: ctx.clientId,
          state: ctx.state,
          code_challenge: ctx.codeChallenge,
          code_challenge_method: 'S256',
        }
      : undefined,
    {
      // The page renders every error itself: no toast, no retry, nothing kept.
      // Nothing to read when the page hands over to the forgotten-password form (API-291).
      query: {
        enabled: ctx !== null && (ctx.mode !== 'forgot' || isAuthenticated),
        retry: false,
        staleTime: Infinity,
        gcTime: 0,
      },
      request: { skipErrorToast: true },
    }
  )

  const authorize = useAuthorizeCentralSignIn({
    mutation: {
      onSuccess: ({ redirectUri }) => {
        // `replace`: « Précédent » must not come back to this page.
        window.location.replace(redirectUri)
      },
      onError: (error) => {
        setContinuing(false)
        if (apiErrorCode(error) === ErrorCode.CENTRAL_SIGN_IN_INVALID) {
          setInvalid(true)
        } else {
          notifications.show({ message: t('auth.central.failed'), color: 'red' })
        }
      },
    },
    request: { skipErrorToast: true },
  })

  const invalidCard = (
    <TransactionalCard
      data-testid="central-login-invalid"
      icon={<IconX size={48} color="var(--mantine-color-red-6)" />}
      title={t('auth.central.invalidTitle')}
      description={t('auth.central.invalid')}
    />
  )

  if (!ctx || invalid) return invalidCard

  // « Demander un nouveau lien sur … » of a dead reset link: straight to the forgotten-password
  // form, its context without the mode, so that its « Retour » comes back to the sign-in form
  // (docs/LEDGER_*.md API-291). Not when signed in here, which a reset just did: that form is closed
  // to a member and would lead to this site's home, « Continuer » leads to the team's.
  const leavesTo = centralLoginLeavesTo(ctx)
  if (leavesTo && !isLoading && !isAuthenticated) {
    return <Navigate replace to={leavesTo} />
  }

  if (request.isPending || isLoading) {
    return (
      <TransactionalCardShell>
        <Center>
          <Loader />
        </Center>
      </TransactionalCardShell>
    )
  }

  if (request.isError || !request.data) {
    if (
      apiErrorStatus(request.error) === 400 &&
      apiErrorCode(request.error) === ErrorCode.CENTRAL_SIGN_IN_INVALID
    ) {
      return invalidCard
    }
    return (
      <TransactionalCard
        data-testid="central-login-load-failed"
        icon={<IconX size={48} color="var(--mantine-color-red-6)" />}
        title={t('auth.central.invalidTitle')}
        description={t('auth.central.loadFailed')}
        actions={
          <Button fullWidth onClick={() => void request.refetch()}>
            {t('auth.central.retry')}
          </Button>
        }
      />
    )
  }

  const { siteName, siteHost, cancelUri } = request.data

  const continueNow = () => {
    setContinuing(true)
    authorize.mutate({
      data: {
        clientId: ctx.clientId,
        state: ctx.state,
        codeChallenge: ctx.codeChallenge,
        codeChallengeMethod: 'S256',
      },
    })
  }
  const cancel = () => window.location.replace(cancelUri)

  if (continuing) {
    return (
      <TransactionalCardShell data-testid="central-login-returning">
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text>{t('auth.central.returning', { siteName })}</Text>
        </Stack>
      </TransactionalCardShell>
    )
  }

  if (isAuthenticated && user) {
    return (
      <TransactionalCardShell data-testid="central-login-confirm">
        <TransactionalCardContent
          title={t('auth.central.continueTitle', { siteName })}
          description={t('auth.central.continueText', { siteName, siteHost, appName })}
        >
          <Stack gap={0} align="center">
            <Text fw={600}>{user.displayName}</Text>
            <Text size="sm" c="dimmed">
              {user.email}
            </Text>
          </Stack>
          <Stack gap="sm">
            <Button fullWidth {...WRAPPING} onClick={continueNow}>
              {t('auth.central.continueAs', { name: user.displayName })}
            </Button>
            <Button
              fullWidth
              {...WRAPPING}
              variant="subtle"
              onClick={() => {
                queryClient.clear()
                // Back to the sign-in form of this page: `mode=forgot` would hand over to the
                // forgotten-password one (docs/LEDGER_*.md API-291).
                const search =
                  ctx.mode === 'forgot' ? `?${centralQuery(withoutMode(ctx))}` : location.search
                void useAuthStore.getState().logout({ redirectTo: location.pathname + search })
              }}
            >
              {t('auth.central.otherAccount')}
            </Button>
            <Button fullWidth {...WRAPPING} variant="default" onClick={cancel}>
              {t('auth.central.cancel')}
            </Button>
          </Stack>
        </TransactionalCardContent>
      </TransactionalCardShell>
    )
  }

  return (
    <TransactionalCardShell data-testid="central-login-form">
      <Stack>
        <LoginForm
          initialMode={ctx.mode === 'register' ? 'register' : 'login'}
          title={t('auth.central.loginTitle', { siteName })}
          subtitle={t('auth.central.loginSubtitle', { appName, siteHost })}
          titleOrder={1}
          afterSignIn="stay"
          onSignedIn={continueNow}
          centralReturn={centralReturnOf(ctx)}
          forgotPasswordTo={`${paths.forgotPassword()}?${centralQuery(ctx)}`}
        />
        <Center>
          <Anchor component="button" type="button" size="sm" onClick={cancel}>
            {t('auth.central.backToSite', { siteName })}
          </Anchor>
        </Center>
      </Stack>
    </TransactionalCardShell>
  )
}
