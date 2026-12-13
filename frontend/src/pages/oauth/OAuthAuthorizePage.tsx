import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconApps, IconCheck, IconX } from '@tabler/icons-react'
import { Alert, Button, Code, Loader, Stack, Text, ThemeIcon } from '@mantine/core'
import { TransactionalCard, TransactionalCardShell } from '@/components/common/TransactionalCard'
import { useAuth } from '@/hooks/useAuth'
import { useAppName } from '@/hooks/useAppName'
import { useOauthAuthorize, useOauthAuthorizationRequest } from '@/api/endpoints/oauth/oauth'
import type { OauthAuthorizationRequestParams } from '@/api/dto'
import { ErrorCode } from '@/api/dto'
import { apiErrorCode, apiErrorStatus } from '@/lib/apiError'
import { parseAuthorizeParams } from '@/lib/oauthAuthorize'

/**
 * The consent screen of the OAuth 2.0 authorization code flow (docs/LEDGER_*.md API-199,
 * API-201): an application sent the browser here, the member — signed in by the route's guard —
 * reads who asks and where the code goes, then authorizes or refuses.
 *
 * Applications are declared by members, so nothing is shown before the backend has read the
 * request: it finds the client, matches the `redirect_uri` against the registered ones and says
 * where a refusal goes. An unknown client or an unregistered address is an error shown here, and
 * nothing is ever sent to that address. The owner is never named — the DTO does not carry them.
 */
export function OAuthAuthorizePage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const appName = useAppName()
  const request = useMemo(() => parseAuthorizeParams(searchParams), [searchParams])
  const [leaving, setLeaving] = useState(false)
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
          }
        : undefined,
    [request]
  )

  const description = useOauthAuthorizationRequest(readParams, {
    // The screen renders every error itself: no toast, no retry of a refusal, nothing kept.
    query: { enabled: request !== null, retry: false, staleTime: Infinity, gcTime: 0 },
    request: { skipErrorToast: true },
  })

  const authorize = useOauthAuthorize({
    mutation: {
      onSuccess: ({ redirectUri }) => {
        setLeaving(true)
        window.location.assign(redirectUri)
      },
      onError: (error) => {
        const code = apiErrorCode(error)
        if (
          code === ErrorCode.OAUTH_CLIENT_UNKNOWN ||
          code === ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED
        ) {
          setAuthorizeRefusal(code)
          return
        }
        notifications.show({ message: t('oauth.errors.authorizationFailed'), color: 'red' })
      },
    },
  })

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

  if (description.isError) {
    const code = apiErrorCode(description.error)
    if (code === ErrorCode.OAUTH_CLIENT_UNKNOWN) return unknownClient()
    if (code === ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED) return unregisteredRedirect()
    const status = apiErrorStatus(description.error)
    if (status === 400) return invalid()
    return failureCard(
      'oauth-load-failed',
      t('oauth.errors.title'),
      t('oauth.errors.loadFailed'),
      () => void description.refetch()
    )
  }

  if (!description.data) {
    return (
      <TransactionalCardShell data-testid="oauth-loading">
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text c="dimmed">{t('oauth.loading')}</Text>
        </Stack>
      </TransactionalCardShell>
    )
  }

  const consent = description.data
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
            onClick={() =>
              authorize.mutate({
                data: {
                  clientId: request.clientId,
                  redirectUri: request.redirectUri,
                  codeChallenge: request.codeChallenge,
                  codeChallengeMethod: 'S256',
                  state: request.state,
                  scope: request.scope,
                  nonce: request.nonce,
                  confirmed: true,
                },
              })
            }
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
      </Stack>
      <Alert color="orange" variant="light" icon={<IconAlertTriangle size={16} />}>
        <Stack gap={4}>
          <Text size="sm">{t('oauth.confirm.unverified', { appName })}</Text>
          <Text size="sm">{t('oauth.confirm.warning')}</Text>
        </Stack>
      </Alert>
    </TransactionalCard>
  )
}
