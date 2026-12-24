import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  ActionIcon,
  Alert,
  Center,
  Code,
  Group,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  Tooltip,
} from '@mantine/core'
import { IconApps, IconTrash } from '@tabler/icons-react'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormattedDate } from '@/components/common/FormattedDate'
import { Pagination } from '@/components/common/Pagination'
import { SearchInput } from '@/components/common/SearchInput'
import {
  getListAdminOAuthClientsQueryKey,
  useDeleteAdminOAuthClient,
} from '@/api/endpoints/admin-oauth-applications/admin-oauth-applications'
import { useListDomains } from '@/api/endpoints/admin-domains/admin-domains'
import type { AdminOAuthClientDto } from '@/api/dto'
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch'
import { useScrollToListTop } from '@/hooks/useScrollToListTop'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import {
  adminOAuthClientFiltersAlias,
  adminOAuthClientFiltersSchema,
} from '@/hooks/filters/adminFilters'
import { AdminUnregisteredOAuthClients } from './AdminUnregisteredOAuthClients'
import { useAdminOAuthClientsData } from './adminOAuthClientsData'
import { ADMIN_DOMAIN_FILTER_PARAMS } from './adminTeamsData'
import { rereadAdminList } from './rereadAdminList'

/**
 * The OAuth applications members declared, with their owner, and the means to delete one
 * (docs/LEDGER_*.md API-201, WEB-316). A platform admin is not a non-member in the sense of
 * API-144: seeing the owner is the point of moderating.
 */
export function AdminOAuthClientsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { filters, setFilters } = useUrlFilters({
    schema: adminOAuthClientFiltersSchema,
    alias: adminOAuthClientFiltersAlias,
  })
  const commitSearch = useCallback(
    (value: string) => setFilters({ search: value || undefined }),
    [setFilters]
  )
  const [search, setSearch] = useDebouncedSearch(filters.search ?? '', commitSearch)
  const { listTopRef, scrollToListTop } = useScrollToListTop()
  const [toDelete, setToDelete] = useState<AdminOAuthClientDto | null>(null)

  const { data: domainsData } = useListDomains(ADMIN_DOMAIN_FILTER_PARAMS)
  const { data, isLoading, error } = useAdminOAuthClientsData(filters)

  const remove = useDeleteAdminOAuthClient({
    mutation: {
      onSuccess: () => {
        setToDelete(null)
        void rereadAdminList(queryClient, getListAdminOAuthClientsQueryKey())
      },
      onError: () => {
        notifications.show({
          message: t('profile.applications.notifications.failed'),
          color: 'red',
        })
      },
    },
  })

  const totalPages = data ? Math.ceil(data.total / filters.size) : 0
  const domainOptions = domainsData?.domains.map((d) => ({ value: d.id, label: d.name })) ?? []

  return (
    <AdminLayout currentTab="applications" subtitle={t('admin.applications.subtitle')}>
      <Stack mt="lg">
        <Group align="flex-end" wrap="wrap">
          <SearchInput
            id="oauth-client-search"
            value={search}
            onChange={setSearch}
            placeholder={t('admin.applications.searchPlaceholder')}
            label={t('admin.applications.search')}
            style={{ flex: 1, minWidth: 200 }}
          />
          <Select
            label={t('admin.applications.domain')}
            placeholder={t('admin.users.allDomains')}
            data={domainOptions}
            value={filters.domainId ?? null}
            onChange={(value) => setFilters({ domainId: value || undefined })}
            clearable
            w={200}
          />
        </Group>

        {error && (
          <Alert color="red">
            {error instanceof Error ? error.message : t('errors.api.failedToLoad')}
          </Alert>
        )}

        {isLoading ? (
          <Stack>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} height={50} />
            ))}
          </Stack>
        ) : data && data.items.length > 0 ? (
          <Stack>
            <Table.ScrollContainer ref={listTopRef} minWidth={900}>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('admin.applications.name')}</Table.Th>
                    <Table.Th>{t('admin.applications.clientId')}</Table.Th>
                    <Table.Th>{t('admin.applications.uris')}</Table.Th>
                    <Table.Th>{t('admin.applications.owner')}</Table.Th>
                    <Table.Th>{t('admin.applications.domain')}</Table.Th>
                    <Table.Th>{t('admin.applications.createdAt')}</Table.Th>
                    <Table.Th ta="center">{t('admin.applications.members')}</Table.Th>
                    <Table.Th ta="center">{t('admin.users.actions')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.items.map((client) => (
                    <Table.Tr key={client.id} data-testid="admin-oauth-client-row">
                      <Table.Td>
                        <Text fw={500}>{client.name}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Code>{client.clientId}</Code>
                      </Table.Td>
                      <Table.Td>
                        <Tooltip
                          multiline
                          maw={420}
                          label={
                            <Stack gap={2}>
                              {client.redirectUris.map((uri) => (
                                <Text key={uri} size="xs" style={{ wordBreak: 'break-all' }}>
                                  {uri}
                                </Text>
                              ))}
                            </Stack>
                          }
                        >
                          <Text size="sm" component="span" tabIndex={0}>
                            {client.redirectUris.length}
                          </Text>
                        </Tooltip>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{client.ownerDisplayName}</Text>
                        <Text size="xs" c="dimmed">
                          {client.ownerEmail}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {client.domainName}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          <FormattedDate date={client.createdAt} />
                        </Text>
                      </Table.Td>
                      <Table.Td ta="center">{client.authorizedMembers}</Table.Td>
                      <Table.Td ta="center">
                        <Tooltip label={t('admin.applications.delete')}>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={t('admin.applications.delete')}
                            onClick={() => setToDelete(client)}
                          >
                            <IconTrash size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>

            <Pagination
              currentPage={filters.page}
              totalPages={totalPages}
              onPageChange={(page) => {
                setFilters({ page })
                scrollToListTop()
              }}
            />
          </Stack>
        ) : (
          <Paper withBorder p="xl" radius="md">
            <Center>
              <Stack align="center" gap="sm">
                <IconApps size={48} color="var(--mantine-color-dimmed)" />
                <Text fw={500}>{t('admin.applications.empty.title')}</Text>
                <Text c="dimmed">{t('admin.applications.empty.description')}</Text>
              </Stack>
            </Center>
          </Paper>
        )}
        <AdminUnregisteredOAuthClients domainId={filters.domainId} />
      </Stack>

      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate({ oauthClientId: toDelete.id })}
        title={t('admin.applications.delete')}
        message={t('admin.applications.deleteConfirm', { name: toDelete?.name ?? '' })}
        confirmText={t('admin.applications.delete')}
        variant="danger"
        isLoading={remove.isPending}
        testId="admin-oauth-client-delete"
      />
    </AdminLayout>
  )
}
