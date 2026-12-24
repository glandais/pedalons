import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { ActionIcon, Code, Stack, Table, Text, Title, Tooltip } from '@mantine/core'
import { IconPlugConnectedX } from '@tabler/icons-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormattedDate } from '@/components/common/FormattedDate'
import { Pagination } from '@/components/common/Pagination'
import {
  getListAdminUnregisteredOAuthClientsQueryKey,
  useListAdminUnregisteredOAuthClients,
  useRevokeAdminUnregisteredOAuthClient,
} from '@/api/endpoints/admin-oauth-applications/admin-oauth-applications'
import type { AdminUnregisteredOAuthClientDto } from '@/api/dto'
import { ADMIN_UNREGISTERED_PAGE_SIZE } from './adminOAuthClientsData'
import { rereadAdminList } from './rereadAdminList'

const PAGE_SIZE = ADMIN_UNREGISTERED_PAGE_SIZE

/**
 * The OAuth applications that are in no table: the built-in « Pédalons MCP » client and, later,
 * those described by a metadata document (docs/LEDGER_*.md API-307). They have no owner, so all an
 * admin can do is cut every access to one.
 */
export function AdminUnregisteredOAuthClients({ domainId }: { domainId?: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [toRevoke, setToRevoke] = useState<AdminUnregisteredOAuthClientDto | null>(null)
  const { data } = useListAdminUnregisteredOAuthClients({
    domainId,
    page: page - 1,
    size: PAGE_SIZE,
  })

  const revoke = useRevokeAdminUnregisteredOAuthClient({
    mutation: {
      onSuccess: () => {
        setToRevoke(null)
        void rereadAdminList(queryClient, getListAdminUnregisteredOAuthClientsQueryKey())
      },
      onError: () => {
        notifications.show({
          message: t('profile.applications.notifications.failed'),
          color: 'red',
        })
      },
    },
  })

  if (!data || data.items.length === 0) return null

  return (
    <Stack mt="xl" gap="xs" data-testid="admin-unregistered-oauth-clients">
      <Title order={3} size="h5">
        {t('admin.applications.unregistered.title')}
      </Title>
      <Text size="sm" c="dimmed">
        {t('admin.applications.unregistered.description')}
      </Text>
      <Table.ScrollContainer minWidth={700}>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('admin.applications.name')}</Table.Th>
              <Table.Th>{t('admin.applications.clientId')}</Table.Th>
              <Table.Th>{t('admin.applications.domain')}</Table.Th>
              <Table.Th ta="center">{t('admin.applications.members')}</Table.Th>
              <Table.Th>{t('admin.applications.unregistered.lastUsed')}</Table.Th>
              <Table.Th ta="center">{t('admin.users.actions')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.items.map((client) => (
              <Table.Tr
                key={`${client.domainId}:${client.clientId}`}
                data-testid="admin-unregistered-oauth-client-row"
              >
                <Table.Td>
                  <Text fw={500}>{client.name}</Text>
                  {client.clientHost && (
                    <Text size="xs" c="dimmed">
                      {client.clientHost}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>
                  <Code style={{ wordBreak: 'break-all' }}>{client.clientId}</Code>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    {client.domainName}
                  </Text>
                </Table.Td>
                <Table.Td ta="center">{client.authorizedMembers}</Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    <FormattedDate date={client.lastUsedAt} />
                  </Text>
                </Table.Td>
                <Table.Td ta="center">
                  <Tooltip label={t('admin.applications.unregistered.revoke')}>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={t('admin.applications.unregistered.revoke')}
                      onClick={() => setToRevoke(client)}
                    >
                      <IconPlugConnectedX size={18} />
                    </ActionIcon>
                  </Tooltip>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Pagination
        currentPage={page}
        totalPages={Math.ceil(data.total / PAGE_SIZE)}
        onPageChange={setPage}
      />
      <ConfirmDialog
        isOpen={toRevoke !== null}
        onClose={() => setToRevoke(null)}
        onConfirm={() =>
          toRevoke &&
          revoke.mutate({ data: { domainId: toRevoke.domainId, clientId: toRevoke.clientId } })
        }
        title={t('admin.applications.unregistered.revoke')}
        message={t('admin.applications.unregistered.revokeConfirm', {
          application: toRevoke?.name ?? '',
        })}
        confirmText={t('admin.applications.unregistered.revoke')}
        variant="danger"
        isLoading={revoke.isPending}
        testId="admin-unregistered-oauth-client-revoke"
      />
    </Stack>
  )
}
