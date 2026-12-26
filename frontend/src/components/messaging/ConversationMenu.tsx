import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { ActionIcon, Menu } from '@mantine/core'
import { IconCheck, IconDots, IconLock, IconLockOpen } from '@tabler/icons-react'
import { ConversationNotifyLevel, ConversationState, type ConversationDto } from '@/api/dto'
import {
  useSetConversationNotifications,
  useSetConversationState,
} from '@/api/endpoints/messaging/messaging'
import { invalidateConversations } from '@/lib/messaging/messagingCache'

const LEVELS = Object.values(ConversationNotifyLevel)

/** What is pushed of this conversation, and for the organizers whether it takes messages. */
export function ConversationMenu({ conversation }: { conversation: ConversationDto }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const mutation = {
    onSuccess: () => invalidateConversations(queryClient, conversation.id),
  }
  const notifications = useSetConversationNotifications({ mutation })
  const state = useSetConversationState({ mutation })
  const open = conversation.state === ConversationState.OPEN

  return (
    <Menu position="bottom-end" withinPortal closeOnItemClick>
      <Menu.Target>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          loading={notifications.isPending || state.isPending}
          aria-label={t('messages.menu.ariaLabel')}
        >
          <IconDots size={18} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('messages.menu.notifications')}</Menu.Label>
        {LEVELS.map((level) => {
          const checked = level === conversation.notifyLevel
          return (
            <Menu.Item
              key={level}
              role="menuitemradio"
              aria-checked={checked}
              leftSection={
                <IconCheck size={16} style={{ visibility: checked ? 'visible' : 'hidden' }} />
              }
              onClick={() =>
                notifications.mutate({ conversationId: conversation.id, data: { level } })
              }
            >
              {t(`messages.level.${level satisfies ConversationNotifyLevel}`)}
            </Menu.Item>
          )
        })}
        {conversation.canModerate && (
          <>
            <Menu.Divider />
            <Menu.Item
              leftSection={open ? <IconLock size={16} /> : <IconLockOpen size={16} />}
              onClick={() =>
                state.mutate({ conversationId: conversation.id, data: { open: !open } })
              }
            >
              {open ? t('messages.menu.close') : t('messages.menu.reopen')}
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  )
}
