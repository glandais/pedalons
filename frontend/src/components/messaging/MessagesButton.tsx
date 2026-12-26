import { useTranslation } from 'react-i18next'
import { ActionIcon, Indicator } from '@mantine/core'
import { IconMessageCircle } from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { useConversationList } from '@/hooks/useConversationList'

/**
 * Beside the bell: a number for what the reader takes part in, a mere dot for the rest. Nothing at
 * all until one of their teams has messaging.
 */
export function MessagesButton() {
  const { t } = useTranslation()
  const { data } = useConversationList()
  if (!data?.available) return null
  const { unread, otherUnread } = data
  return (
    <Indicator
      disabled={unread === 0 && !otherUnread}
      label={unread === 0 ? undefined : unread > 99 ? '99+' : unread}
      size={unread === 0 ? 8 : 16}
      color="danger"
      offset={4}
    >
      <ActionIcon
        component={PrefetchLink}
        to={paths.messages()}
        variant="subtle"
        color="gray"
        aria-label={
          unread > 0
            ? t('messages.header.unread', { count: unread })
            : otherUnread
              ? t('messages.header.otherUnread')
              : t('messages.title')
        }
      >
        <IconMessageCircle size={20} />
      </ActionIcon>
    </Indicator>
  )
}
