import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Stack,
  Table,
  Badge,
  Group,
  Text,
  Skeleton,
  Alert,
  ActionIcon,
  Tooltip,
  Paper,
  Center,
  Button,
} from '@mantine/core'
import {
  IconWorld,
  IconToggleLeft,
  IconToggleRight,
  IconPlus,
  IconPencil,
  IconMessageCircle,
  IconMessageCircleOff,
} from '@tabler/icons-react'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { DomainFormModal } from '@/components/admin/DomainFormModal'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Pagination } from '@/components/common/Pagination'
import {
  useListDomains,
  useToggleDomainActive,
  useSetDomainMessaging,
  getListDomainsQueryKey,
} from '@/api/endpoints/admin-domains/admin-domains'
import { useQueryClient } from '@tanstack/react-query'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { useScrollToListTop } from '@/hooks/useScrollToListTop'
import { adminDomainFiltersSchema, adminDomainFiltersAlias } from '@/hooks/filters/adminFilters'
import type { AdminDomainDto } from '@/api/dto'

export function AdminDomainsPage() {
  const { t } = useTranslation()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingDomain, setEditingDomain] = useState<AdminDomainDto | undefined>(undefined)

  const { filters, setFilters } = useUrlFilters({
    schema: adminDomainFiltersSchema,
    alias: adminDomainFiltersAlias,
  })
  const { listTopRef, scrollToListTop } = useScrollToListTop()

  const queryClient = useQueryClient()
  const { data, isLoading, error } = useListDomains(filters)
  const toggleMutation = useToggleDomainActive()
  const messagingMutation = useSetDomainMessaging()
  const [toSuspend, setToSuspend] = useState<AdminDomainDto | undefined>(undefined)

  // Empty on the server and on the client's first render (so the two match); filled in right
  // after mount, since `window` doesn't exist during SSR.
  const [currentHostname, setCurrentHostname] = useState('')
  useEffect(() => {
    setCurrentHostname(window.location.hostname)
  }, [])

  const handleToggleActive = (domainId: string) => {
    toggleMutation.mutate(
      { domainId },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDomainsQueryKey() }) }
    )
  }

  /** The emergency stop of every conversation of the domain (docs/LEDGER_*.md MSG-2). */
  const setMessaging = (domainId: string, suspended: boolean) => {
    messagingMutation.mutate(
      { domainId, data: { suspended } },
      {
        onSuccess: () => {
          setToSuspend(undefined)
          return queryClient.invalidateQueries({ queryKey: getListDomainsQueryKey() })
        },
      }
    )
  }

  // Tooltip and accessible name alike: the icon alone says nothing to a screen reader.
  const toggleLabel = (host: string, active: boolean) =>
    host === currentHostname && active
      ? t('admin.domains.cannotDeactivateCurrent')
      : active
        ? t('admin.domains.deactivate')
        : t('admin.domains.activate')

  const messagingLabel = (domain: AdminDomainDto) =>
    domain.messagingSuspended
      ? t('admin.domains.messaging.resume')
      : t('admin.domains.messaging.suspend')

  const handleCreateDomain = () => {
    setEditingDomain(undefined)
    setIsModalOpen(true)
  }

  const handleEditDomain = (domain: AdminDomainDto) => {
    setEditingDomain(domain)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingDomain(undefined)
  }

  const totalPages = data ? Math.ceil(data.total / filters.size) : 0

  return (
    <AdminLayout currentTab="domains">
      <Stack mt="lg">
        <Group justify="flex-end">
          <Button leftSection={<IconPlus size={16} />} onClick={handleCreateDomain}>
            {t('admin.domains.create.button')}
          </Button>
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
        ) : data && data.domains.length > 0 ? (
          <Stack>
            <Table.ScrollContainer ref={listTopRef} minWidth={800}>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('admin.domains.name')}</Table.Th>
                    <Table.Th>{t('admin.domains.domain')}</Table.Th>
                    <Table.Th>{t('admin.domains.baseUrl')}</Table.Th>
                    <Table.Th ta="center">{t('admin.domains.teams')}</Table.Th>
                    <Table.Th ta="center">{t('admin.domains.users')}</Table.Th>
                    <Table.Th ta="center">{t('admin.domains.status')}</Table.Th>
                    <Table.Th ta="center">{t('admin.domains.actions')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.domains.map((domain: AdminDomainDto) => (
                    <Table.Tr key={domain.id}>
                      <Table.Td>
                        <Group gap="xs">
                          {domain.singleTeam && (
                            <Badge size="xs" variant="light">
                              {t('admin.domains.singleTeam')}
                            </Badge>
                          )}
                          <Text fw={500}>{domain.name}</Text>
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {domain.domain}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {domain.baseUrl}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="center">{domain.teamCount}</Table.Td>
                      <Table.Td ta="center">{domain.userCount}</Table.Td>
                      <Table.Td ta="center">
                        <Badge color={domain.active ? 'green' : 'gray'}>
                          {domain.active ? t('admin.status.active') : t('admin.status.inactive')}
                        </Badge>
                      </Table.Td>
                      <Table.Td ta="center">
                        <Group gap="xs" justify="center">
                          <Tooltip label={t('actions.edit')}>
                            <ActionIcon
                              variant="subtle"
                              aria-label={t('actions.edit')}
                              onClick={() => handleEditDomain(domain)}
                            >
                              <IconPencil size={18} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label={messagingLabel(domain)}>
                            <ActionIcon
                              variant="subtle"
                              color={domain.messagingSuspended ? 'danger' : undefined}
                              aria-label={messagingLabel(domain)}
                              onClick={() =>
                                domain.messagingSuspended
                                  ? setMessaging(domain.id, false)
                                  : setToSuspend(domain)
                              }
                            >
                              {domain.messagingSuspended ? (
                                <IconMessageCircleOff size={18} />
                              ) : (
                                <IconMessageCircle size={18} />
                              )}
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label={toggleLabel(domain.domain, domain.active)}>
                            <ActionIcon
                              aria-label={toggleLabel(domain.domain, domain.active)}
                              variant="subtle"
                              onClick={() => handleToggleActive(domain.id)}
                              loading={toggleMutation.isPending}
                              disabled={domain.domain === currentHostname && domain.active}
                            >
                              {domain.active ? (
                                <IconToggleRight size={20} />
                              ) : (
                                <IconToggleLeft size={20} />
                              )}
                            </ActionIcon>
                          </Tooltip>
                        </Group>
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
                <IconWorld size={48} color="var(--mantine-color-dimmed)" />
                <Text fw={500}>{t('admin.domains.empty.title')}</Text>
                <Text c="dimmed">{t('admin.domains.empty.description')}</Text>
                <Button leftSection={<IconPlus size={16} />} onClick={handleCreateDomain} mt="sm">
                  {t('admin.domains.create.button')}
                </Button>
              </Stack>
            </Center>
          </Paper>
        )}
      </Stack>

      <ConfirmDialog
        isOpen={!!toSuspend}
        onClose={() => setToSuspend(undefined)}
        onConfirm={() => toSuspend && setMessaging(toSuspend.id, true)}
        title={t('admin.domains.messaging.confirmTitle', { domain: toSuspend?.name ?? '' })}
        message={t('admin.domains.messaging.confirm')}
        confirmText={t('admin.domains.messaging.suspend')}
        variant="danger"
        isLoading={messagingMutation.isPending}
      />
      <DomainFormModal isOpen={isModalOpen} onClose={handleCloseModal} domain={editingDomain} />
    </AdminLayout>
  )
}
