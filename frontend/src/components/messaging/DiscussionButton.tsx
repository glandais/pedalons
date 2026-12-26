import { useTranslation } from 'react-i18next'
import { Badge, Button } from '@mantine/core'
import { IconMessageCircle } from '@tabler/icons-react'
import { DISCUSSION_ANCHOR, useRideConversations } from '@/hooks/useRideConversations'

/**
 * At the head of the ride's page: the discussion is under the map and the groups, far down a phone.
 * It counts what is unread in the ride's discussion and in the channel of the group shown.
 */
export function DiscussionButton({
  teamSlug,
  rideSlug,
  shownId,
}: {
  teamSlug: string
  rideSlug: string
  shownId?: string
}) {
  const { t } = useTranslation()
  const { data } = useRideConversations(teamSlug, rideSlug)
  if (!data) return null
  const group = data.groups.find((g) => g.groupId === shownId)
  const unread = (data.discussion?.unread ?? 0) + (group?.conversation?.unread ?? 0)

  return (
    <Button
      variant="default"
      size="xs"
      leftSection={<IconMessageCircle size={16} />}
      rightSection={
        unread > 0 && (
          <Badge size="sm" color="danger" circle={unread < 10}>
            {unread > 99 ? '99+' : unread}
          </Badge>
        )
      }
      aria-label={
        unread > 0
          ? `${t('messages.ride.goTo')} (${t('messages.unreadCount', { count: unread })})`
          : undefined
      }
      // Not a link: the address keeps the group shown, and the anchor is no place to come back to.
      onClick={() => {
        const section = document.getElementById(DISCUSSION_ANCHOR)
        section?.scrollIntoView({ block: 'start' })
        // Not the field: on a phone it would open the keyboard over the messages.
        section?.focus({ preventScroll: true })
      }}
      style={{ alignSelf: 'flex-start' }}
      data-testid="go-to-discussion"
    >
      {t('messages.ride.goTo')}
    </Button>
  )
}
