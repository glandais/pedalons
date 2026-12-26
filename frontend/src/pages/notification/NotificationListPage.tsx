import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Paper, SegmentedControl, Skeleton, Stack, Title } from '@mantine/core'
import { IconBellOff, IconChecks, IconSettings } from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { EmptyState } from '@/components/common/EmptyState'
import { FilteredEmptyState } from '@/components/common/FilteredEmptyState'
import { Pagination } from '@/components/common/Pagination'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { OutOfRangeState } from '@/components/common/OutOfRangeState'
import { ResultCount } from '@/components/common/ResultCount'
import { NotificationItem } from '@/components/notification/NotificationItem'
import { isRideMessage } from '@/components/notification/notificationDisplay'
import { useOpenNotification } from '@/components/notification/useOpenNotification'
import { ContentActionsMenu } from '@/components/moderation/ContentActionsMenu'
import { useNotificationActions } from '@/hooks/useNotifications'
import { useScrollToListTop } from '@/hooks/useScrollToListTop'
import { isNotificationFiltered } from '@/hooks/filters/notificationFilters'
import { useNotificationListData } from './notificationListData'
import { readState } from '@/lib/listQuery'
import { ReportTargetType } from '@/api/dto'

/** The inbox in full: every notification, paginated, with an "unread only" filter. */
export function NotificationListPage() {
  const { t } = useTranslation()
  const { filters, setFilters, notifications, totalPages } = useNotificationListData()
  const { markAllRead, isMarkingAllRead } = useNotificationActions()
  const openNotification = useOpenNotification()
  const { listTopRef, scrollToListTop } = useScrollToListTop()

  const { data, refetch, isPlaceholderData } = notifications
  const items = data?.items ?? []
  const unreadCount = data?.unreadCount ?? 0

  return (
    <Box maw={672} mx="auto">
      <Group justify="space-between" align="center" wrap="wrap" mb="md">
        <Title order={1} size="h2">
          {t('notifications.title')}
        </Title>
        <Group gap="xs">
          {unreadCount > 0 && (
            <Button
              variant="default"
              leftSection={<IconChecks size={16} />}
              onClick={markAllRead}
              loading={isMarkingAllRead}
            >
              {t('notifications.actions.markAllRead')}
            </Button>
          )}
          {/* What reaches the member by e-mail and push is set in the profile, which links back. */}
          <Button
            component={PrefetchLink}
            to={paths.profileNotifications()}
            variant="default"
            leftSection={<IconSettings size={16} />}
          >
            {t('notifications.actions.settings')}
          </Button>
        </Group>
      </Group>

      <Stack gap="sm" mb="sm">
        {/* One form for a criterion on the site, one word with the app: « Toutes / Non lues » (RL6). */}
        <SegmentedControl
          value={filters.unreadOnly ? 'unread' : 'all'}
          onChange={(value) => setFilters({ unreadOnly: value === 'unread' })}
          data={[
            { value: 'all', label: t('notifications.filter.all') },
            { value: 'unread', label: t('notifications.filter.unread') },
          ]}
          aria-label={t('notifications.filter.label')}
          style={{ alignSelf: 'flex-start' }}
        />
        {/* Under the bar, as on every list (RL8). */}
        <ResultCount total={data?.total} resource="notifications" />
      </Stack>

      <div ref={listTopRef} />

      <QueryStateBoundary
        {...readState(notifications)}
        onRetry={() => void refetch()}
        isRefreshing={isPlaceholderData}
        isEmpty={items.length === 0}
        skeleton={
          <Stack gap="xs">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} height={64} radius="md" />
            ))}
          </Stack>
        }
        empty={
          filters.page > 0 ? (
            <OutOfRangeState onFirstPage={() => setFilters({ page: 0 })} />
          ) : isNotificationFiltered(filters) ? (
            <FilteredEmptyState
              resource="notifications"
              filters={[t('notifications.filter.unread')]}
              onClear={() => setFilters({ unreadOnly: false })}
            />
          ) : (
            <EmptyState
              icon={<IconBellOff size={48} />}
              title={t('notifications.empty.title')}
              description={t('notifications.empty.description')}
            />
          )
        }
      >
        <Paper withBorder radius="md" p={4}>
          <Stack gap={0}>
            {items.map((notification) => {
              const { actorId, actorName } = notification
              const item = (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onOpen={openNotification}
                />
              )
              if (!isRideMessage(notification) || !actorId || !actorName) return item
              // A message can be reported, and its author blocked. The menu sits beside the row's
              // link, never inside it.
              return (
                <Group key={notification.id} gap={0} wrap="nowrap" align="flex-start">
                  <Box style={{ flex: 1, minWidth: 0 }}>{item}</Box>
                  <Box p="sm">
                    <ContentActionsMenu
                      placement="inline"
                      teamSlug={notification.teamSlug}
                      teamName={notification.teamName}
                      targetType={ReportTargetType.MEMBER}
                      targetId={actorId}
                      author={{ id: actorId, displayName: actorName }}
                      notificationId={notification.id}
                    />
                  </Box>
                </Group>
              )
            })}
          </Stack>
        </Paper>
      </QueryStateBoundary>

      <Box mt="md">
        <Pagination
          currentPage={filters.page}
          totalPages={totalPages}
          onPageChange={(page) => {
            setFilters({ page })
            scrollToListTop()
          }}
        />
      </Box>
    </Box>
  )
}
