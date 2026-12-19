import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Checkbox,
  Paper,
  Skeleton,
  Stack,
  Table,
  Text,
} from '@mantine/core'
import { IconBrandGooglePlay, IconSend } from '@tabler/icons-react'
import {
  getListAndroidBetaSignupsQueryKey,
  useListAndroidBetaSignups,
  useSendAndroidBetaLink,
  useSetAndroidBetaGroup,
} from '@/api/endpoints/admin-android-beta/admin-android-beta'
import type { AdminAndroidBetaSignupDto } from '@/api/dto'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { FormattedDateTime } from '@/components/common/FormattedDate'
import { Pagination } from '@/components/common/Pagination'
import {
  adminAndroidBetaFiltersAlias,
  adminAndroidBetaFiltersSchema,
} from '@/hooks/filters/adminFilters'
import { useScrollToListTop } from '@/hooks/useScrollToListTop'
import { useUrlFilters } from '@/hooks/useUrlFilters'

const TESTERS_GROUP_URL = 'https://groups.google.com/g/pedalons-testeurs'

/**
 * The sign-ups to the Android app's closed test (docs/LEDGER_*.md API-299): the admin adds each
 * address to the Google group by hand and ticks it here; the link is mailed an hour later, or at
 * once with the row's button.
 */
export function AdminAndroidBetaPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { filters, setFilters } = useUrlFilters({
    schema: adminAndroidBetaFiltersSchema,
    alias: adminAndroidBetaFiltersAlias,
  })
  const { listTopRef, scrollToListTop } = useScrollToListTop()
  const { data, isLoading, error } = useListAndroidBetaSignups(filters)

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getListAndroidBetaSignupsQueryKey() })

  const setGroup = useSetAndroidBetaGroup({
    mutation: {
      onSuccess: refresh,
      onError: () => {
        notifications.show({ message: t('admin.androidBeta.notifications.failed'), color: 'red' })
      },
    },
  })
  const sendLink = useSendAndroidBetaLink({
    mutation: {
      onSuccess: () => {
        notifications.show({ message: t('admin.androidBeta.notifications.sent'), color: 'green' })
        return refresh()
      },
      onError: () => {
        notifications.show({
          message: t('admin.androidBeta.notifications.notSent'),
          color: 'red',
        })
      },
    },
  })

  const totalPages = data ? Math.ceil(data.total / filters.size) : 0

  return (
    <AdminLayout currentTab="android-beta" subtitle={t('admin.androidBeta.subtitle')}>
      <Stack mt="lg">
        <Text size="sm">
          {t('admin.androidBeta.instructions')}{' '}
          <Anchor href={TESTERS_GROUP_URL} target="_blank" rel="noopener noreferrer" size="sm">
            {t('admin.androidBeta.openGroup')}
          </Anchor>
        </Text>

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
                    <Table.Th>{t('admin.androidBeta.member')}</Table.Th>
                    <Table.Th>{t('admin.androidBeta.domain')}</Table.Th>
                    <Table.Th>{t('admin.androidBeta.createdAt')}</Table.Th>
                    <Table.Th>{t('admin.androidBeta.group')}</Table.Th>
                    <Table.Th>{t('admin.androidBeta.link')}</Table.Th>
                    <Table.Th>{t('admin.androidBeta.actions')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.items.map((signup) => (
                    <Table.Tr key={signup.id} data-testid="android-beta-row">
                      <Table.Td>
                        <Text fw={500} size="sm">
                          {signup.displayName}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {signup.email}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {signup.domainName}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          <FormattedDateTime date={signup.createdAt} />
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Checkbox
                          checked={!!signup.groupAddedAt}
                          disabled={setGroup.isPending}
                          aria-label={t('admin.androidBeta.groupOf', { email: signup.email })}
                          label={
                            signup.groupAddedAt ? (
                              <FormattedDateTime date={signup.groupAddedAt} />
                            ) : undefined
                          }
                          onChange={(event) =>
                            setGroup.mutate({
                              signupId: signup.id,
                              data: { added: event.currentTarget.checked },
                            })
                          }
                        />
                      </Table.Td>
                      <Table.Td>
                        <LinkState signup={signup} />
                      </Table.Td>
                      <Table.Td>
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={<IconSend size={14} />}
                          disabled={!signup.groupAddedAt}
                          loading={sendLink.isPending && sendLink.variables?.signupId === signup.id}
                          onClick={() => sendLink.mutate({ signupId: signup.id })}
                        >
                          {signup.linkSentAt
                            ? t('admin.androidBeta.resend')
                            : t('admin.androidBeta.sendNow')}
                        </Button>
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
        ) : data ? (
          <Paper withBorder p="xl" radius="md">
            <Center>
              <Stack align="center" gap="sm">
                <IconBrandGooglePlay size={48} color="var(--mantine-color-dimmed)" />
                <Text fw={500}>{t('admin.androidBeta.empty.title')}</Text>
                <Text c="dimmed">{t('admin.androidBeta.empty.description')}</Text>
              </Stack>
            </Center>
          </Paper>
        ) : null}
      </Stack>
    </AdminLayout>
  )
}

/** Sent, planned, or nothing owed yet: the three states of the link's mail. */
function LinkState({ signup }: { signup: AdminAndroidBetaSignupDto }) {
  const { t } = useTranslation()
  const [color, label, date] = signup.linkSentAt
    ? (['green', t('admin.androidBeta.linkSent'), signup.linkSentAt] as const)
    : signup.linkDueAt
      ? (['blue', t('admin.androidBeta.linkPlanned'), signup.linkDueAt] as const)
      : (['gray', t('admin.androidBeta.linkNotSent'), undefined] as const)
  return (
    <Stack gap={2}>
      <Badge color={color} variant="light" w="fit-content">
        {label}
      </Badge>
      {date && (
        <Text size="xs" c="dimmed">
          <FormattedDateTime date={date} />
        </Text>
      )}
    </Stack>
  )
}
