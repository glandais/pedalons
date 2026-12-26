import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Anchor,
  Badge,
  Box,
  Button,
  Center,
  Group,
  Indicator,
  Loader,
  NavLink,
  Paper,
  Skeleton,
  Stack,
  Text,
  Title,
  VisuallyHidden,
} from '@mantine/core'
import { IconArrowLeft, IconMessageCircle } from '@tabler/icons-react'
import { MessageMask, type ConversationDto } from '@/api/dto'
import { useGetConversation } from '@/api/endpoints/messaging/messaging'
import { EmptyState } from '@/components/common/EmptyState'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { ConversationMenu } from '@/components/messaging/ConversationMenu'
import { ConversationThread } from '@/components/messaging/ConversationThread'
import { conversationRidePath, conversationTitle } from '@/components/messaging/messagingLabels'
import { paths } from '@/config/paths'
import { useConversationList } from '@/hooks/useConversationList'
import { LIST_REQUEST, readState } from '@/lib/listQuery'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { useFormattedDate } from '@/utils/dateFormat'
import classes from './MessagesPage.module.css'

/** Every conversation of the reader, and the one chosen beside the list — in its place on a phone. */
export function MessagesPage() {
  const { t } = useTranslation()
  const { conversationId } = useParams<{ conversationId?: string }>()
  const list = useConversationList()
  const items = list.data?.items ?? []

  // By place, as in the plan: what one takes part in first, then each team's other discussions.
  const followed = items.filter((item) => item.followed)
  const byTeam = new Map<string, ConversationDto[]>()
  for (const item of items.filter((i) => !i.followed)) {
    byTeam.set(item.teamName, [...(byTeam.get(item.teamName) ?? []), item])
  }

  return (
    <Box>
      <Title order={1} size="h2" mb="md">
        {t('messages.title')}
      </Title>
      <Box className={classes.layout} data-open={conversationId ? true : undefined}>
        <Paper
          withBorder
          component="nav"
          aria-label={t('messages.list.ariaLabel')}
          className={classes.list}
        >
          <QueryStateBoundary
            {...readState(list)}
            onRetry={() => void list.refetch()}
            isEmpty={items.length === 0}
            skeleton={
              <Stack p="md">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} height={48} radius="md" />
                ))}
              </Stack>
            }
            empty={
              <EmptyState
                icon={<IconMessageCircle size={48} />}
                title={t('messages.empty.title')}
                description={t('messages.empty.description')}
              />
            }
          >
            {followed.length > 0 && (
              <ConversationGroup title={t('messages.list.mine')}>
                {followed.map((item) => (
                  <ConversationLink key={item.id} item={item} active={item.id === conversationId} />
                ))}
              </ConversationGroup>
            )}
            {[...byTeam].map(([team, conversations]) => (
              <ConversationGroup key={team} title={team}>
                {conversations.map((item) => (
                  <ConversationLink key={item.id} item={item} active={item.id === conversationId} />
                ))}
              </ConversationGroup>
            ))}
          </QueryStateBoundary>
        </Paper>
        <Paper withBorder component="section" className={classes.conversation}>
          {conversationId ? (
            <OpenConversation key={conversationId} conversationId={conversationId} />
          ) : (
            <Center h="100%" mih={320}>
              <Text c="dimmed" size="sm">
                {t('messages.list.choose')}
              </Text>
            </Center>
          )}
        </Paper>
      </Box>
    </Box>
  )
}

function ConversationGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box pb="xs">
      <Title order={2} size="sm" c="dimmed" px="md" pt="md" pb={4}>
        {title}
      </Title>
      {children}
    </Box>
  )
}

function ConversationLink({ item, active }: { item: ConversationDto; active: boolean }) {
  const { t } = useTranslation()
  const { formatDayMonth, formatTime, isToday } = useFormattedDate()
  const { lastMessage, unread } = item
  const text = lastMessage?.mask
    ? t(`messages.mask.${lastMessage.mask satisfies MessageMask}`)
    : lastMessage?.text
  const at = item.lastMessageAt
  return (
    <NavLink
      component={PrefetchLink}
      to={paths.conversation(item.id)}
      active={active}
      aria-current={active ? 'page' : undefined}
      label={
        <Text size="sm" fw={unread > 0 ? 700 : 500} truncate>
          {item.groupId ? `${conversationTitle(item, t)} · ${item.rideName}` : item.rideName}
        </Text>
      }
      description={
        text && (
          <Text size="xs" c="dimmed" truncate>
            {lastMessage?.author ? `${lastMessage.author.displayName} : ${text}` : text}
          </Text>
        )
      }
      rightSection={
        <Stack gap={4} align="flex-end">
          {at && (
            <Text size="xs" c="dimmed">
              {isToday(at) ? formatTime(at) : formatDayMonth(at)}
            </Text>
          )}
          {unread > 0 &&
            (item.followed ? (
              <Badge
                size="sm"
                color="danger"
                circle={unread < 10}
                aria-label={t('messages.unreadCount', { count: unread })}
              >
                {unread > 99 ? '99+' : unread}
              </Badge>
            ) : (
              <Indicator size={8} color="danger" position="middle-center">
                <VisuallyHidden>{t('messages.unreadCount', { count: unread })}</VisuallyHidden>
              </Indicator>
            ))}
        </Stack>
      }
      styles={{ body: { minWidth: 0 } }}
    />
  )
}

function OpenConversation({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation()
  const { formatDeparture } = useFormattedDate()
  const query = useGetConversation(conversationId, {
    // Holds a text: never in a page the server renders (docs/LEDGER_*.md MSG-2).
    query: { meta: { [CLIENT_ONLY_QUERY]: true } },
    request: LIST_REQUEST,
  })
  const conversation = query.data

  return (
    <>
      <Group
        wrap="nowrap"
        p="sm"
        gap="xs"
        style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}
      >
        <Button
          component={PrefetchLink}
          to={paths.messages()}
          variant="subtle"
          color="gray"
          px="xs"
          hiddenFrom="md"
          aria-label={t('messages.list.back')}
        >
          <IconArrowLeft size={18} />
        </Button>
        {conversation && (
          <>
            <Box style={{ flex: 1, minWidth: 0 }}>
              <Title order={2} size="h5" lineClamp={2}>
                {conversation.groupId
                  ? `${conversationTitle(conversation, t)} · ${conversation.rideName}`
                  : conversation.rideName}
              </Title>
              <Text size="xs" c="dimmed">
                {formatDeparture(conversation.rideDateTime)}
                {' · '}
                <Anchor component={PrefetchLink} to={conversationRidePath(conversation)} inherit>
                  {t('messages.list.seeRide')}
                </Anchor>
              </Text>
            </Box>
            <ConversationMenu conversation={conversation} />
          </>
        )}
      </Group>
      {conversation && !query.isError ? (
        <ConversationThread conversation={conversation} height="max(16rem, calc(100dvh - 24rem))" />
      ) : (
        <QueryStateBoundary
          {...readState(query)}
          onRetry={() => void query.refetch()}
          isNotFound={!conversation}
          notFound={{
            title: t('messages.notFound.title'),
            message: t('messages.noAccess'),
            backTo: paths.messages(),
            backLabel: t('messages.list.back'),
          }}
          skeleton={
            <Center mih={320}>
              <Loader />
            </Center>
          }
        >
          {null}
        </QueryStateBoundary>
      )}
    </>
  )
}
