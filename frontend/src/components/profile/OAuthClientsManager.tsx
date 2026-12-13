import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  ActionIcon,
  Code,
  CopyButton,
  Group,
  List,
  Menu,
  Skeleton,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { IconCheck, IconCopy, IconDots, IconPencil, IconTrash } from '@tabler/icons-react'
import {
  getListMyOAuthClientsQueryKey,
  useDeleteMyOAuthClient,
  useListMyOAuthClients,
} from '@/api/endpoints/oauth-applications/oauth-applications'
import { getListPairedDevicesQueryKey } from '@/api/endpoints/users/users'
import type { OAuthClientDto } from '@/api/dto'
import { useFormattedDate } from '@/utils/dateFormat'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { ProfileCard } from './ProfileShell'

interface OAuthClientsManagerProps {
  onEdit: (client: OAuthClientDto) => void
}

/**
 * The applications the member declared (docs/LEDGER_*.md API-201, WEB-316): one card each, with
 * the generated client_id to copy, the return addresses as stored, how many people use it — a
 * count, never who — and its edit and delete actions.
 */
export function OAuthClientsManager({ onEdit }: OAuthClientsManagerProps) {
  const { t } = useTranslation()
  const { formatDate } = useFormattedDate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useListMyOAuthClients()
  const [toDelete, setToDelete] = useState<OAuthClientDto | null>(null)

  const remove = useDeleteMyOAuthClient({
    mutation: {
      onSuccess: () => {
        setToDelete(null)
        void queryClient.invalidateQueries({ queryKey: getListMyOAuthClientsQueryKey() })
        // The member may have authorized their own application.
        void queryClient.invalidateQueries({ queryKey: getListPairedDevicesQueryKey() })
        notifications.show({
          message: t('profile.applications.notifications.deleted'),
          color: 'green',
        })
      },
      onError: () => {
        notifications.show({
          message: t('profile.applications.notifications.failed'),
          color: 'red',
        })
      },
    },
  })

  if (isLoading || !data) return <Skeleton height={120} radius="sm" />

  if (data.items.length === 0) {
    return (
      <Text size="sm" c="dimmed" data-testid="oauth-clients-empty">
        {t('profile.applications.empty')}
      </Text>
    )
  }

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed" data-testid="oauth-clients-count">
        {t('profile.applications.counter', { current: data.items.length, max: data.maxClients })}
      </Text>
      {data.items.map((client) => (
        <ProfileCard key={client.id}>
          <Stack gap="xs" data-testid="oauth-client-card">
            <Group justify="space-between" wrap="nowrap">
              <Title order={2} size="h5">
                {client.name}
              </Title>
              <Menu position="bottom-end">
                <Menu.Target>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={t('profile.applications.actions', { name: client.name })}
                  >
                    <IconDots size={16} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => onEdit(client)}>
                    {t('profile.applications.edit')}
                  </Menu.Item>
                  <Menu.Item
                    color="red"
                    leftSection={<IconTrash size={14} />}
                    onClick={() => setToDelete(client)}
                  >
                    {t('profile.applications.delete')}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>

            <Stack gap={2}>
              <Text size="sm" fw={500}>
                {t('profile.applications.clientId')}
              </Text>
              <Group gap="xs" wrap="nowrap">
                <Code data-testid="oauth-client-id" style={{ wordBreak: 'break-all' }}>
                  {client.clientId}
                </Code>
                <CopyButton value={client.clientId}>
                  {({ copied, copy }) => (
                    <Tooltip
                      label={t(
                        copied ? 'profile.applications.copied' : 'profile.applications.copy'
                      )}
                    >
                      <ActionIcon
                        variant="subtle"
                        color={copied ? 'teal' : 'gray'}
                        onClick={copy}
                        aria-label={t('profile.applications.copy')}
                      >
                        {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                      </ActionIcon>
                    </Tooltip>
                  )}
                </CopyButton>
              </Group>
            </Stack>

            <Stack gap={2}>
              <Text size="sm" fw={500}>
                {t('profile.applications.redirectUris')}
              </Text>
              <List size="sm" listStyleType="none" spacing={4}>
                {client.redirectUris.map((uri) => (
                  <List.Item key={uri}>
                    <Code style={{ wordBreak: 'break-all' }}>{uri}</Code>
                  </List.Item>
                ))}
              </List>
            </Stack>

            <Stack gap={0}>
              <Text size="sm" c="dimmed">
                {t('profile.applications.usedBy', { count: client.authorizedMembers })}
              </Text>
              <Text size="sm" c="dimmed">
                {t('profile.applications.declaredOn', { date: formatDate(client.createdAt) })}
              </Text>
            </Stack>
          </Stack>
        </ProfileCard>
      ))}

      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate({ oauthClientId: toDelete.id })}
        title={t('profile.applications.deleteTitle', { name: toDelete?.name ?? '' })}
        message={t('profile.applications.deleteBody', { count: toDelete?.authorizedMembers ?? 0 })}
        confirmText={t('profile.applications.delete')}
        variant="danger"
        isLoading={remove.isPending}
        testId="oauth-client-delete"
      />
    </Stack>
  )
}
