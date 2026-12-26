import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconApps, IconCheck, IconX } from '@tabler/icons-react'
import { Alert, Anchor, Button, Center, Code, Loader, Stack, Text, ThemeIcon } from '@mantine/core'
import { TransactionalCard, TransactionalCardShell } from '@/components/common/TransactionalCard'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { LoginForm } from '@/components/auth/LoginForm'
import { AuthenticatedRoute } from '@/components/auth/ProtectedRoute'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { OAuthScopeList } from '@/components/oauth/OAuthScopeList'
import { useAuth } from '@/hooks/useAuth'
import { useAppName } from '@/hooks/useAppName'
import {
  getOauthAuthorizationRequestQueryKey,
  oauthReauthentication,
  useOauthAuthorize,
  useOauthAuthorizationRequest,
} from '@/api/endpoints/oauth/oauth'
import type { OauthAuthorizationRequestParams } from '@/api/dto'
import { ErrorCode, OAuthAuthorizeDecision } from '@/api/dto'
import { apiErrorCode, apiErrorStatus } from '@/lib/apiError'
import { handlesSignInItself, parseAuthorizeParams, promptValues } from '@/lib/oauthAuthorize'
import { paths } from '@/config/paths'

/**
 * The consent screen of the OAuth 2.0 authorization code flow (docs/LEDGER_*.md API-199,
 * API-201): an application sent the browser here, the member — signed in by the route's guard —
 * reads who asks and where the code goes, then authorizes or refuses.
 *
 * With `prompt=login` or `max_age` the sign-in form shows here, in place, and no session is closed
 * first (docs/LEDGER_*.md API-275). The server says when it is needed, after checking the rest.
 *
 * Applications are declared by members, so nothing is shown before the backend has read the
 * request: it finds the client, matches the `redirect_uri` against the registered ones and says
 * where a refusal goes. An unknown client or an unregistered address is an error shown here, and
 * nothing is ever sent to that address. The owner is never named — the DTO does not carry them.
 */
export function OAuthAuthorizePage() {
  const [searchParams] = useSearchParams()
  // Another request starts from scratch: nothing learned or proved for the previous one.
  const flow = <OAuthAuthorizeFlow key={searchParams.toString()} />
  return handlesSignInItself(searchParams) ? (
    <SessionGate>{flow}</SessionGate>
  ) : (
    <AuthenticatedRoute>{flow}</AuthenticatedRoute>
  )
}

/**
 * Waits for the session to be restored, without asking for one: a member signed in by cookie must
 * not be told `login_required`, nor taken for someone without a session.
 */
function SessionGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { isLoading } = useAuth()
  if (isLoading) return <LoadingPage message={t('status.checkingAuth')} />
  return children
}

const TICKET_QUERY_KEY = 'oauth-reauthentication-ticket'

function OAuthAuthorizeFlow() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { user, isAuthenticated } = useAuth()
  const appName = useAppName()
  const queryClient = useQueryClient()
  const request = useMemo(() => parseAuthorizeParams(searchParams), [searchParams])
  const prompts = promptValues(request?.prompt)
  // `prompt=none` never shows a form, whatever the server answers.
  const silent = prompts.includes('none')

  // A new sign-in (docs/LEDGER_*.md API-275). The ticket proves when the request was seen: a
  // sign-in made after it satisfies the request. Kept in memory only, so a reload asks again.
  const [arrivedAnonymous] = useState(() => !isAuthenticated)
  const [signedTicket, setSignedTicket] = useState<string>()
  // « Autoriser » answered that the sign-in is no longer recent enough.
  const [refusedForAge, setRefusedForAge] = useState(false)
  // One ticket per opening of the form.
  const [opening, setOpening] = useState(0)
  const [expiredOpening, setExpiredOpening] = useState<number>()
  // Without a session there is nothing to read yet: the form comes first, one single sign-in.
  const signInFirst =
    !silent &&
    arrivedAnonymous &&
    signedTicket === undefined &&
    request !== null &&
    (prompts.includes('login') || request.maxAge !== undefined)

  const [leaving, setLeaving] = useState(false)
  // « Remembered » was refused by the server: the screen is shown whatever the read said.
  const [forceAsk, setForceAsk] = useState(false)
  const [issueFailed, setIssueFailed] = useState(false)
  // The silent issue and the silent return happen once, whatever strict mode does to the effects.
  const issuing = useRef(false)
  const returned = useRef(false)
  // What « Autoriser » learned after the read: the client was deleted, or the address removed.
  const [authorizeRefusal, setAuthorizeRefusal] = useState<ErrorCode | null>(null)

  const readParams = useMemo<OauthAuthorizationRequestParams | undefined>(
    () =>
      request
        ? {
            response_type: 'code',
            client_id: request.clientId,
            redirect_uri: request.redirectUri,
            code_challenge: request.codeChallenge,
            code_challenge_method: 'S256',
            state: request.state,
            scope: request.scope,
            nonce: request.nonce,
            response_mode: request.responseMode,
            prompt: request.prompt,
            max_age: request.maxAge,
            resource: request.resource === undefined ? undefined : [request.resource],
            reauthentication: signedTicket,
          }
        : undefined,
    [request, signedTicket]
  )

  const description = useOauthAuthorizationRequest(readParams, {
    // The screen renders every error itself: no toast, no retry of a refusal, nothing kept.
    query: {
      enabled: request !== null && !signInFirst,
      retry: false,
      staleTime: Infinity,
      gcTime: 0,
    },
    request: { skipErrorToast: true },
  })

  const needsSignIn =
    !silent &&
    (signInFirst ||
      refusedForAge ||
      apiErrorCode(description.error) === ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED)

  const ticket = useQuery({
    queryKey: [TICKET_QUERY_KEY, request, opening],
    // The same values as the read and « Autoriser »: the ticket is bound to them.
    queryFn: ({ signal }) =>
      oauthReauthentication(
        {
          clientId: request!.clientId,
          redirectUri: request!.redirectUri,
          codeChallenge: request!.codeChallenge,
          state: request!.state,
          scope: request!.scope,
          nonce: request!.nonce,
          resource: request!.resource,
        },
        { skipErrorToast: true },
        signal
      ),
    enabled: needsSignIn && request !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  })

  useEffect(() => {
    if (!needsSignIn || !ticket.data) return
    const left = ticket.dataUpdatedAt + ticket.data.expiresIn * 1000 - Date.now()
    const timer = setTimeout(() => setExpiredOpening(opening), Math.max(left, 0))
    return () => clearTimeout(timer)
  }, [needsSignIn, ticket.data, ticket.dataUpdatedAt, opening])

  const signedIn = (provenBy: string) => {
    // The account may have changed: nothing read for the previous one is kept. This page's own
    // queries are left alone, the read below being a new one.
    void queryClient.resetQueries({
      predicate: ({ queryKey }) =>
        queryKey[0] !== getOauthAuthorizationRequestQueryKey()[0] &&
        queryKey[0] !== TICKET_QUERY_KEY,
    })
    issuing.current = false
    setSignedTicket(provenBy)
    setRefusedForAge(false)
    setForceAsk(false)
    setIssueFailed(false)
    setOpening((previous) => previous + 1)
  }

  const authorize = useOauthAuthorize({
    mutation: {
      onSuccess: ({ redirectUri }) => {
        setLeaving(true)
        window.location.assign(redirectUri)
      },
      onError: (error) => {
        const code = apiErrorCode(error)
        if (code === ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED) {
          if (!silent) {
            issuing.current = false
            setRefusedForAge(true)
            return
          }
          // No form under `prompt=none`: read again, the server now answers `login_required`.
          void description.refetch().then(({ data }) => {
            if (data?.decision === OAuthAuthorizeDecision.ISSUE) setIssueFailed(true)
          })
          return
        }
        if (issuing.current) {
          if (code === ErrorCode.OAUTH_CONSENT_REQUIRED) {
            // The consent no longer covers the request: read it again and show the screen, or,
            // when the application asked not to see one, tell it.
            setForceAsk(true)
            const errorRedirectUri = description.data?.errorRedirectUri
            if (silent && errorRedirectUri) {
              setLeaving(true)
              window.location.assign(errorRedirectUri)
              return
            }
            issuing.current = false
            void description.refetch()
            return
          }
          setIssueFailed(true)
          return
        }
        if (
          code === ErrorCode.OAUTH_CLIENT_UNKNOWN ||
          code === ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED ||
          code === ErrorCode.OAUTH_CLIENT_METADATA_INVALID ||
          code === ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED
        ) {
          setAuthorizeRefusal(code)
          return
        }
        notifications.show({ message: t('oauth.errors.authorizationFailed'), color: 'red' })
      },
    },
  })

  const authorizeData = (remembered?: boolean) =>
    request && {
      clientId: request.clientId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      codeChallengeMethod: 'S256',
      state: request.state,
      scope: request.scope,
      nonce: request.nonce,
      resource: request.resource,
      prompt: request.prompt,
      maxAge: request.maxAge,
      reauthentication: signedTicket,
      confirmed: true,
      ...(remembered ? { remembered: true } : {}),
    }

  const readDecision = description.data?.decision
  useEffect(() => {
    const data = description.data
    if (!request || !data || forceAsk || needsSignIn) return
    if (data.decision === OAuthAuthorizeDecision.ISSUE && !issuing.current) {
      issuing.current = true
      authorize.mutate({ data: authorizeData(true)! })
    } else if (
      data.decision === OAuthAuthorizeDecision.RETURN_ERROR &&
      !returned.current &&
      data.errorRedirectUri
    ) {
      returned.current = true
      setLeaving(true)
      window.location.assign(data.errorRedirectUri)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per decision, never per render
  }, [description.data, readDecision, forceAsk, needsSignIn, request])

  const failureCard = (testId: string, title: string, text: string, retry?: () => void) => (
    <TransactionalCard
      data-testid={testId}
      icon={
        <ThemeIcon size={64} radius="xl" color="red">
          <IconX size={32} />
        </ThemeIcon>
      }
      title={title}
      description={text}
      actions={
        retry && (
          <Button fullWidth variant="default" onClick={retry}>
            {t('oauth.errors.retry')}
          </Button>
        )
      }
    />
  )

  const loading = () => (
    <TransactionalCardShell data-testid="oauth-loading">
      <Stack align="center" gap="md">
        <Loader size="lg" />
        <Text c="dimmed">{t('oauth.loading')}</Text>
      </Stack>
    </TransactionalCardShell>
  )

  const invalid = () =>
    failureCard('oauth-invalid', t('oauth.errors.title'), t('oauth.errors.invalidRequest'))
  const unknownClient = () =>
    failureCard(
      'oauth-unknown-client',
      t('oauth.errors.unknownClientTitle'),
      t('oauth.errors.unknownClient', { appName })
    )
  const unregisteredRedirect = () =>
    failureCard(
      'oauth-unregistered-redirect',
      t('oauth.errors.unregisteredRedirectTitle'),
      t('oauth.errors.unregisteredRedirect')
    )

  const scopeInvalid = () =>
    failureCard(
      'oauth-scope-invalid',
      t('oauth.errors.scopeInvalidTitle'),
      t('oauth.errors.scopeInvalid', { appName })
    )
  const targetInvalid = () =>
    failureCard(
      'oauth-target-invalid',
      t('oauth.errors.targetInvalidTitle'),
      t('oauth.errors.targetInvalid', { appName })
    )
  const metadataInvalid = () =>
    failureCard(
      'oauth-metadata-invalid',
      t('oauth.errors.metadataInvalidTitle'),
      t('oauth.errors.metadataInvalid')
    )
  const metadataRateLimited = () =>
    failureCard(
      'oauth-metadata-rate-limited',
      t('oauth.errors.title'),
      t('oauth.errors.metadataRateLimited')
    )
  const requestUnsupported = () =>
    failureCard(
      'oauth-request-unsupported',
      t('oauth.errors.requestUnsupportedTitle'),
      t('oauth.errors.requestUnsupported', { appName })
    )

  if (!request) return invalid()

  if (leaving) {
    return (
      <TransactionalCardShell>
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text c="dimmed">{t('oauth.redirecting')}</Text>
        </Stack>
      </TransactionalCardShell>
    )
  }

  if (authorizeRefusal === ErrorCode.OAUTH_CLIENT_UNKNOWN) return unknownClient()
  if (authorizeRefusal === ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED) {
    return unregisteredRedirect()
  }
  if (authorizeRefusal === ErrorCode.OAUTH_CLIENT_METADATA_INVALID) return metadataInvalid()
  if (authorizeRefusal === ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED) {
    return metadataRateLimited()
  }

  if (needsSignIn) {
    if (ticket.isError) {
      return failureCard(
        'oauth-ticket-failed',
        t('oauth.errors.title'),
        t('oauth.errors.loadFailed'),
        () => void ticket.refetch()
      )
    }
    // No form before its ticket: a sign-in typed earlier would not count.
    if (!ticket.data) return loading()
    if (expiredOpening === opening) {
      return failureCard(
        'oauth-reauthentication-expired',
        t('oauth.reauthentication.expiredTitle'),
        t('oauth.reauthentication.expired'),
        () => setOpening((previous) => previous + 1)
      )
    }
    const { ticket: provenBy } = ticket.data
    return (
      <TransactionalCardShell data-testid="oauth-reauthentication">
        <Stack>
          {/* The application is not named: nothing about it is checked yet. */}
          <LoginForm
            title={t('oauth.reauthentication.title')}
            subtitle={t('oauth.reauthentication.description')}
            titleOrder={1}
            afterSignIn="stay"
            onSignedIn={() => signedIn(provenBy)}
            allowRegister={false}
            forgotPasswordTo={isAuthenticated ? null : undefined}
          />
          {/* Never to the application's address, which may not be checked; the session stays. */}
          <Center>
            <Anchor component={PrefetchLink} to={paths.home()} size="sm">
              {t('oauth.reauthentication.giveUp')}
            </Anchor>
          </Center>
        </Stack>
      </TransactionalCardShell>
    )
  }

  if (description.isError) {
    const code = apiErrorCode(description.error)
    if (code === ErrorCode.OAUTH_CLIENT_UNKNOWN) return unknownClient()
    if (code === ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED) return unregisteredRedirect()
    if (code === ErrorCode.OAUTH_SCOPE_INVALID) return scopeInvalid()
    if (code === ErrorCode.OAUTH_TARGET_INVALID) return targetInvalid()
    if (code === ErrorCode.OAUTH_CLIENT_METADATA_INVALID) return metadataInvalid()
    if (code === ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED) return metadataRateLimited()
    if (code === ErrorCode.OAUTH_REQUEST_UNSUPPORTED) return requestUnsupported()
    const status = apiErrorStatus(description.error)
    if (status === 400) return invalid()
    return failureCard(
      'oauth-load-failed',
      t('oauth.errors.title'),
      t('oauth.errors.loadFailed'),
      () => void description.refetch()
    )
  }

  if (!description.data) return loading()

  const consent = description.data
  if (issueFailed) {
    return failureCard(
      'oauth-issue-failed',
      t('oauth.errors.title'),
      t('oauth.errors.authorizationFailed')
    )
  }
  const decision = forceAsk ? OAuthAuthorizeDecision.ASK : consent.decision

  // Approved without a screen, or sent back to the application that is already approved: only a
  // transition card, which names where the browser goes (docs/LEDGER_*.md API-270).
  if (
    decision === OAuthAuthorizeDecision.ISSUE ||
    decision === OAuthAuthorizeDecision.RETURN_ERROR
  ) {
    return (
      <TransactionalCardShell data-testid="oauth-transition">
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text c="dimmed">{t('oauth.returning', { application: consent.applicationName })}</Text>
        </Stack>
      </TransactionalCardShell>
    )
  }

  // `prompt=none` with nothing to give back automatically: never navigate to the address of an
  // application the member has not approved without a click.
  if (decision === OAuthAuthorizeDecision.OFFER_RETURN) {
    const back = consent.errorRedirectUri ?? consent.denyRedirectUri
    let host = back
    try {
      host = new URL(back).host || back
    } catch {
      // a private scheme: the address as sent
    }
    return (
      <TransactionalCard
        data-testid="oauth-offer-return"
        icon={
          <ThemeIcon size={64} radius="xl">
            <IconApps size={32} />
          </ThemeIcon>
        }
        title={t('oauth.offerReturn.title')}
        description={t('oauth.offerReturn.text', { application: consent.applicationName })}
        actions={
          <Button
            fullWidth
            onClick={() => {
              setLeaving(true)
              window.location.assign(back)
            }}
          >
            {t('oauth.offerReturn.button', { application: consent.applicationName })}
          </Button>
        }
      >
        <Stack gap={4} w="100%">
          <Text size="sm" c="dimmed">
            {t('oauth.offerReturn.address')}
          </Text>
          <Code block style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {host}
          </Code>
        </Stack>
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={16} />}>
          <Text size="sm">{t('oauth.confirm.unverified', { appName })}</Text>
        </Alert>
      </TransactionalCard>
    )
  }

  const deny = () => {
    setLeaving(true)
    window.location.assign(consent.denyRedirectUri)
  }

  return (
    <TransactionalCard
      data-testid="oauth-consent"
      icon={
        <ThemeIcon size={64} radius="xl">
          <IconApps size={32} />
        </ThemeIcon>
      }
      title={t('oauth.confirm.title')}
      actions={
        <>
          <Button
            fullWidth
            leftSection={<IconCheck size={16} />}
            loading={authorize.isPending}
            onClick={() => authorize.mutate({ data: authorizeData()! })}
          >
            {t('oauth.confirm.authorize')}
          </Button>
          <Button
            fullWidth
            variant="default"
            leftSection={<IconX size={16} />}
            disabled={authorize.isPending}
            onClick={deny}
          >
            {t('oauth.confirm.deny')}
          </Button>
        </>
      }
    >
      {/* Normal text, not the dimmed description: it is the sentence to read before
          authorising (docs/LEDGER_*.md SEC-2). The name is the registered one, never the
          client_id the request carries. */}
      <Text ta="center">
        {t('oauth.confirm.question', {
          application: consent.applicationName,
          name: user?.displayName ?? '',
        })}
      </Text>
      <Text size="xs" c="dimmed" ta="center">
        {t('oauth.confirm.clientId')} <Code>{consent.clientId}</Code>
      </Text>
      <Stack gap={4} w="100%">
        <Text size="sm" c="dimmed">
          {t('oauth.confirm.redirect')}
        </Text>
        <Code block style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {consent.redirectUri}
        </Code>
        {consent.redirectKind !== 'HTTPS' && (
          <Text size="sm" c="dimmed">
            {t('oauth.confirm.localApp')}
          </Text>
        )}
        {consent.redirectHost && (
          <Text size="sm" c="dimmed" data-testid="oauth-redirect-host">
            {t('oauth.confirm.redirectHost', { host: consent.redirectHost })}
          </Text>
        )}
      </Stack>
      <Alert color="orange" variant="light" icon={<IconAlertTriangle size={16} />}>
        <Stack gap={4}>
          <Text size="sm">
            {consent.clientKind === 'BUILTIN'
              ? t('oauth.confirm.builtin', { appName })
              : consent.clientKind === 'METADATA_DOCUMENT'
                ? t('oauth.confirm.metadataDocument', {
                    appName,
                    host: consent.clientHost ?? '',
                  })
                : t('oauth.confirm.unverified', { appName })}
          </Text>
          {consent.clientKind === 'METADATA_DOCUMENT' &&
            consent.clientHost &&
            consent.redirectHost &&
            consent.clientHost !== consent.redirectHost && (
              <Text size="sm" fw={500} data-testid="oauth-hosts-differ">
                {t('oauth.confirm.hostsDiffer', {
                  clientHost: consent.clientHost,
                  redirectHost: consent.redirectHost,
                })}
              </Text>
            )}
        </Stack>
      </Alert>
      <Text size="sm" fw={500} w="100%">
        {t('oauth.confirm.asks', { application: consent.applicationName })}
      </Text>
      <OAuthScopeList scopes={consent.scopes} newScopes={consent.newScopes} />
      <Text size="sm" c="dimmed">
        {t('oauth.confirm.limits')}
      </Text>
      <Text size="sm" c="dimmed">
        {t(
          consent.remembersConsent
            ? 'oauth.confirm.remember'
            : consent.clientKind === 'METADATA_DOCUMENT'
              ? 'oauth.confirm.noRememberUnregistered'
              : 'oauth.confirm.noRemember',
          { appName }
        )}
      </Text>
    </TransactionalCard>
  )
}
