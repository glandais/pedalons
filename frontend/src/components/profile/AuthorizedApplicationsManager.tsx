import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { ActionIcon, Badge, Code, Group, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import { IconApps, IconPlugConnectedX } from '@tabler/icons-react'
import {
  getListMyAuthorizedApplicationsQueryKey,
  useListMyAuthorizedApplications,
  useRevokeMyAuthorizedApplicationByClientId,
} from '@/api/endpoints/oauth-applications/oauth-applications'
import { getListPairedDevicesQueryKey } from '@/api/endpoints/users/users'
import type { AuthorizedApplicationDto } from '@/api/dto'
import { useAppName } from '@/hooks/useAppName'
import { useFormattedDate } from '@/utils/dateFormat'
import { ConfirmDialog } from '../common/ConfirmDialog'

/**
 * « Applications autorisées »: the external applications the member consented to, with what each
 * may do, and « Retirer l'accès » that ends its connections and forgets the consent (docs/LEDGER_*.md
 * API-270, WEB-316). The owner of an application is never shown: the DTO does not carry them.
 */
export function AuthorizedApplicationsManager() {
  const { t } = useTranslation()
  const appName = useAppName()
  const { formatDate, formatRelative } = useFormattedDate()
  const queryClient = useQueryClient()
  const { data: applications = [], isLoading } = useListMyAuthorizedApplications()
  const [toRevoke, setToRevoke] = useState<AuthorizedApplicationDto | null>(null)

  const revoke = useRevokeMyAuthorizedApplicationByClientId({
    mutation: {
      onSuccess: () => {
        setToRevoke(null)
        queryClient.invalidateQueries({ queryKey: getListMyAuthorizedApplicationsQueryKey() })
        queryClient.invalidateQueries({ queryKey: getListPairedDevicesQueryKey() })
        notifications.show({ message: t('oauth.authorized.notifications.revoked'), color: 'green' })
      },
      onError: () => {
        notifications.show({ message: t('oauth.authorized.notifications.failed'), color: 'red' })
      },
    },
  })

  return (
    <Stack>
      <Title order={2} size="h5">
        {t('oauth.authorized.title')}
      </Title>
      <Text size="sm" c="dimmed">
        {t('oauth.authorized.description')}
      </Text>

      <Stack gap="xs">
        {isLoading ? (
          <Skeleton height={60} radius="sm" />
        ) : applications.length === 0 ? (
          <Text size="sm" c="dimmed" data-testid="oauth-authorized-empty">
            {t('oauth.authorized.empty')}
          </Text>
        ) : (
          applications.map((application) => (
            <Paper
              key={application.clientId}
              withBorder
              p="sm"
              data-testid="oauth-authorized-application"
            >
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <Group wrap="nowrap" align="flex-start" miw={0}>
                  <IconApps size={32} stroke={1.5} aria-hidden style={{ flexShrink: 0 }} />
                  <Stack gap={4} miw={0}>
                    <Text size="sm" fw={500}>
                      {application.applicationName}
                    </Text>
                    {application.clientKind === 'BUILTIN' && (
                      <Text size="xs" c="dimmed">
                        {t('oauth.authorized.builtin', { appName })}
                      </Text>
                    )}
                    {application.clientKind === 'METADATA_DOCUMENT' && (
                      <Text size="xs" c="dimmed">
                        {t('oauth.authorized.describedBy', { host: application.clientHost ?? '' })}
                      </Text>
                    )}
                    <Text size="xs" c="dimmed">
                      <Code style={{ wordBreak: 'break-all' }}>{application.clientId}</Code>
                    </Text>
                    <Group gap={4}>
                      {application.scopes.map((scope) => (
                        <Badge key={scope} size="sm" variant="light" data-scope={scope}>
                          {t(`oauth.scopes.${scope}.short`)}
                        </Badge>
                      ))}
                    </Group>
                    <Text size="xs" c="dimmed">
                      {t('oauth.authorized.authorizedOn', {
                        date: formatDate(application.authorizedAt),
                      })}
                      {application.lastUsedAt &&
                        ` · ${t('oauth.authorized.lastUsed', { when: formatRelative(application.lastUsedAt) })}`}
                      {` · ${t('oauth.authorized.sessions', { count: application.activeSessions })}`}
                    </Text>
                    {!application.remembered && (
                      <Text size="xs" c="dimmed">
                        {t('oauth.authorized.notRemembered')}
                      </Text>
                    )}
                  </Stack>
                </Group>
                <ActionIcon
                  variant="subtle"
                  color="danger"
                  style={{ flexShrink: 0 }}
                  onClick={() => setToRevoke(application)}
                  title={t('oauth.authorized.revoke')}
                  aria-label={t('oauth.authorized.revokeLabel', {
                    application: application.applicationName,
                  })}
                >
                  <IconPlugConnectedX size={16} />
                </ActionIcon>
              </Group>
            </Paper>
          ))
        )}
      </Stack>

      <ConfirmDialog
        isOpen={toRevoke !== null}
        onClose={() => setToRevoke(null)}
        onConfirm={() => toRevoke && revoke.mutate({ params: { clientId: toRevoke.clientId } })}
        title={t('oauth.authorized.revokeConfirm.title')}
        message={t('oauth.authorized.revokeConfirm.message', {
          application: toRevoke?.applicationName ?? '',
        })}
        confirmText={t('oauth.authorized.revoke')}
        variant="danger"
        isLoading={revoke.isPending}
      />
    </Stack>
  )
}
