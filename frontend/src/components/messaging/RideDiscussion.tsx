import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Center,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  ThemeIcon,
  Title,
  VisuallyHidden,
} from '@mantine/core'
import { IconLock } from '@tabler/icons-react'
import type { ConversationDto, RideDto, RideGroupDto } from '@/api/dto'
import { useOpenRideConversation } from '@/api/endpoints/messaging/messaging'
import { useSendMessageTo } from '@/hooks/useConversation'
import { DISCUSSION_ANCHOR, useRideConversations } from '@/hooks/useRideConversations'
import { invalidateConversations } from '@/lib/messaging/messagingCache'
import { groupTitle } from '@/utils/groupTitle'
import { ConversationMenu } from './ConversationMenu'
import { ConversationThread } from './ConversationThread'
import { MessageComposer } from './MessageComposer'
import { readersLabel } from './messagingLabels'

const HEIGHT = 'min(60dvh, 32rem)'
const TEAM = 'team'

interface RideDiscussionProps {
  teamSlug: string
  ride: RideDto
  /** The group chosen in the bar, on a ride of several: the panel follows it. */
  shown?: RideGroupDto
  /** « Rejoindre » or « Changer pour » the group shown, when the reader may. */
  joinActions?: ReactNode
}

/**
 * The discussion of a ride, in place of its comments, and the channel of the group chosen in the bar
 * (docs/LEDGER_*.md MSG-2). Renders nothing for who is not in the team: nobody reads a conversation
 * they are not part of, the platform's administrators included.
 */
export function RideDiscussion({ teamSlug, ride, shown, joinActions }: RideDiscussionProps) {
  const { t } = useTranslation()
  const { data } = useRideConversations(teamSlug, ride.slug)
  // A click on the switch holds until the bar moves to another group.
  const [chosen, setChosen] = useState<{ at: string | undefined; view: string } | null>(null)

  if (!data) return null

  const view = chosen && chosen.at === shown?.id ? chosen.view : (shown?.id ?? TEAM)
  const group = view === TEAM ? undefined : data.groups.find((g) => g.groupId === view)
  const name = group && shown ? groupTitle(shown.name, t) : undefined
  const conversation = group ? group.conversation : data.discussion
  const readerCount = conversation?.readerCount ?? (group ? group.readerCount : data.readerCount)

  const canOpen = group ? group.canOpen : data.canOpenDiscussion
  // Above the field as well: said here only when there is none.
  const hasField = conversation ? conversation.canWrite : canOpen

  // Beside the label: the switch clips what sticks out of it.
  const unreadDot = (one: ConversationDto | undefined, label: string) => (
    <Group component="span" gap={6} wrap="nowrap" justify="center">
      {label}
      {!!one?.unread && (
        <>
          <Box
            component="span"
            w={8}
            h={8}
            bg="danger"
            style={{ borderRadius: '50%', flexShrink: 0 }}
          />
          <VisuallyHidden>{t('messages.unreadCount', { count: one.unread })}</VisuallyHidden>
        </>
      )}
    </Group>
  )

  return (
    <Paper
      withBorder
      component="section"
      id={DISCUSSION_ANCHOR}
      tabIndex={-1}
      aria-labelledby="ride-discussion-title"
      data-testid="ride-discussion"
      style={{ scrollMarginTop: 'calc(var(--app-shell-header-height) + 6rem)' }}
    >
      <Group
        justify="space-between"
        wrap="nowrap"
        p="md"
        gap="sm"
        style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}
      >
        <Box style={{ minWidth: 0 }}>
          <Title order={2} size="h4" id="ride-discussion-title">
            {name ? t('messages.ride.groupTitle', { group: name }) : t('messages.ride.title')}
          </Title>
          {!hasField && readerCount != null && readerCount > 0 && (
            <Text size="sm" c="dimmed">
              {readersLabel(name, readerCount, t)}
            </Text>
          )}
        </Box>
        {conversation && <ConversationMenu conversation={conversation} />}
      </Group>
      {shown && (
        <Box px="md" pt="sm">
          <SegmentedControl
            value={view}
            onChange={(value) => setChosen({ at: shown.id, view: value })}
            aria-label={t('messages.ride.switch')}
            data={[
              {
                value: shown.id,
                label: unreadDot(
                  data.groups.find((g) => g.groupId === shown.id)?.conversation,
                  groupTitle(shown.name, t)
                ),
              },
              { value: TEAM, label: unreadDot(data.discussion, t('messages.ride.wholeTeam')) },
            ]}
          />
        </Box>
      )}

      {group && !group.readable ? (
        <Center p="xl">
          <Stack align="center" gap="sm" maw={360}>
            <ThemeIcon variant="light" color="gray" size="xl" radius="md">
              <IconLock size={22} />
            </ThemeIcon>
            <Text fw={600}>{t('messages.ride.reserved.title', { group: name })}</Text>
            <Text size="sm" c="dimmed" ta="center">
              {joinActions
                ? t('messages.ride.reserved.join')
                : t('messages.ride.reserved.description')}
            </Text>
            {joinActions}
          </Stack>
        </Center>
      ) : conversation ? (
        <ConversationThread key={conversation.id} conversation={conversation} height={HEIGHT} />
      ) : canOpen ? (
        <FirstMessage
          key={view}
          teamSlug={teamSlug}
          rideSlug={ride.slug}
          groupId={group?.groupId}
          groupName={name}
          readers={readersLabel(name, readerCount, t)}
        />
      ) : (
        <Text p="xl" c="dimmed" size="sm" ta="center">
          {group ? t('messages.ride.groupNotOpened') : t('messages.ride.nothing')}
        </Text>
      )}
    </Paper>
  )
}

/** Nobody has written yet: the first message opens the conversation. */
function FirstMessage({
  teamSlug,
  rideSlug,
  groupId,
  groupName,
  readers,
}: {
  teamSlug: string
  rideSlug: string
  groupId?: string
  groupName?: string
  readers: string
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const open = useOpenRideConversation()
  const send = useSendMessageTo()

  return (
    <>
      <Text p="xl" c="dimmed" size="sm" ta="center">
        {groupName ? t('messages.empty.group', { group: groupName }) : t('messages.empty.ride')}
      </Text>
      <MessageComposer
        draftKey={`${teamSlug}/${rideSlug}/${groupId ?? ''}`}
        readers={readers}
        placeholder={
          groupName ? t('messages.form.toGroup', { group: groupName }) : t('messages.form.toRide')
        }
        sending={open.isPending}
        onSend={async (text) => {
          try {
            const conversation = await open.mutateAsync({ teamSlug, rideSlug, data: { groupId } })
            send(conversation.id, text)
            invalidateConversations(queryClient)
            return true
          } catch {
            // The text stays in the field, and the axios mutator has said why.
            return false
          }
        }}
      />
    </>
  )
}
