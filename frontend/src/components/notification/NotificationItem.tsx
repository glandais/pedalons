import { useTranslation } from 'react-i18next'
import { Box, Group, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useFormattedDate } from '@/utils/dateFormat'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import type { NotificationDto } from '@/api/dto'
import { NotificationChange, NotificationType } from '@/api/dto'
import {
  isReinstatement,
  isRideMessage,
  isUnread,
  joinChange,
  notificationColor,
  notificationIcon,
  notificationPath,
} from './notificationDisplay'

interface NotificationItemProps {
  notification: NotificationDto
  /** Marks it read. Called before navigating, so opening one clears its dot. */
  onOpen: (notification: NotificationDto) => void
  /** The bell's dropdown is tighter than the page's list. */
  compact?: boolean
}

/**
 * One inbox entry, shared by the bell dropdown and the notifications page.
 *
 * The wording is built here from the type and the structured fields — the API sends no rendered
 * text (`docs/plans/archive/2026-09-18-notifications.md` §3). An unread entry is marked by a dot and a
 * heavier title rather than a background tint: the row is a link, and a tinted link fights the
 * hover state.
 *
 * An expired one — its rendezvous has passed (docs/LEDGER_*.md NOTIF-17) — reads as read and is
 * toned down as a whole: no dot, no heavier title, the row dimmed. Its text does not change: the
 * date it carries is simply in the past.
 */
export function NotificationItem({ notification, onOpen, compact = false }: NotificationItemProps) {
  const { t } = useTranslation()
  // `createdAt` is a timestamp, read in the reader's zone; `subjectDateTime` is a rendezvous, read
  // in the subject's own zone with the « heure de Tokyo (…) » mention (docs/LEDGER_*.md API-60).
  // A notification sent before 10.20.0 has no `subjectTimezone`: the hook then falls back to the
  // reader's zone, without mention.
  const { formatRelative } = useFormattedDate()
  const rendezvous = useRendezvousFormat(notification.subjectTimezone)

  const unread = isUnread(notification)
  const Icon = notificationIcon(notification)
  const color = notificationColor(notification)

  // The subject's own name carries the "what", so the sentence only has to say the "why" — and,
  // for a ride that changed, what changed (as the app, docs/LEDGER_*.md WEB-167): « une sortie a été
  // modifiée » would make the reader open it to learn whether to get up earlier or go elsewhere.
  const params = {
    // `actorName` is absent for a scheduled publication: the fallback keeps the sentence whole
    // rather than rendering "undefined".
    actor: notification.actorName ?? notification.teamName,
    team: notification.teamName,
  }
  // A ride back on comes before any other change (docs/LEDGER_*.md NOTIF-32): the reader has to
  // know that they ride, and when.
  const message = isRideMessage(notification)
  const reinstated = !message && isReinstatement(notification)
  const variant = message
    ? 'message'
    : reinstated
      ? 'reinstated'
      : notification.type === NotificationType.RIDE_UPDATED
        ? rideUpdatedVariant(notification.changes)
        : undefined
  const startsAt = notification.type === NotificationType.RIDE_REMINDER || reinstated
  const join = joinChange(notification)
  const title = join
    ? t(`notifications.join.${join}`, params)
    : variant
      ? t(`notifications.rideUpdated.${variant}`, params)
      : t(`notifications.type.${notification.type satisfies NotificationType}`, params)

  // The new date, for RIDE_UPDATED (`subjectDateTime` is already the new one); the new meeting
  // point needs no line, the title says it. A reminder carries no change but reads better with its
  // start time. The zone mention closes the line, right after its date.
  const date = notification.subjectDateTime
    ? // The departure's one format, « Demain · 09:00 » included (docs/BRANDING.md §8.3, WEB-138).
      rendezvous.formatDeparture(notification.subjectDateTime)
    : ''
  const clauses =
    startsAt && notification.subjectDateTime
      ? [t('notifications.item.startsAt', { date })]
      : notification.subjectDateTime && notification.changes.includes(NotificationChange.DATE_TIME)
        ? [t('notifications.change.DATE_TIME', { date })]
        : []
  // A route that arrives with a new date or place: the title says those, the line says this
  if (
    variant &&
    !reinstated &&
    variant !== 'route' &&
    notification.changes.includes(NotificationChange.ROUTE)
  ) {
    clauses.push(t('notifications.change.ROUTE'))
  }
  // The same for a route replaced by another (docs/LEDGER_*.md NOTIF-31)
  if (
    variant &&
    !reinstated &&
    variant !== 'routeChanged' &&
    notification.changes.includes(NotificationChange.ROUTE_CHANGED)
  ) {
    clauses.push(t('notifications.change.ROUTE_CHANGED'))
  }
  const dated = startsAt || notification.changes.includes(NotificationChange.DATE_TIME)
  const mention = dated ? rendezvous.mention(notification.subjectDateTime) : null
  if (mention && clauses.length > 0) clauses.push(mention.full)
  const details = clauses.join(' · ')

  // The excerpt is a quoted comment — except for a join or a removed group, where it is the group's
  // name.
  const namesAGroup =
    notification.type === NotificationType.RIDE_JOINED ||
    notification.type === NotificationType.RIDE_GROUP_REMOVED
  const excerpt =
    notification.excerpt && namesAGroup
      ? t('notifications.item.group', { group: notification.excerpt })
      : notification.excerpt

  return (
    <UnstyledButton
      component={PrefetchLink}
      to={notificationPath(notification)}
      onClick={() => onOpen(notification)}
      p={compact ? 'xs' : 'sm'}
      style={{
        borderRadius: 'var(--mantine-radius-md)',
        display: 'block',
        opacity: notification.expired ? 0.6 : undefined,
      }}
      data-expired={notification.expired || undefined}
    >
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <ThemeIcon variant="light" color={color} size={compact ? 'md' : 'lg'} radius="xl">
          <Icon size={compact ? 16 : 18} />
        </ThemeIcon>
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={unread ? 600 : 400} lineClamp={2}>
            {title}
          </Text>
          <Text size="sm" c="dimmed" lineClamp={compact ? 1 : 2}>
            {notification.subjectName}
          </Text>
          {details && (
            // The mention depends on the reader's zone, and so does the date without a subject
            // zone (`isGuessedText` implies `isGuessedTimezone`).
            <Text size="xs" c="dimmed" suppressHydrationWarning={rendezvous.isGuessedTimezone}>
              {details}
            </Text>
          )}
          {excerpt && message && (
            // A message is read here: plain text (no Markdown, no link), in full on the page.
            <Text
              size="sm"
              lineClamp={compact ? 2 : undefined}
              style={{ overflowWrap: 'anywhere' }}
            >
              {excerpt}
            </Text>
          )}
          {excerpt && !message && (
            <Text size="xs" c="dimmed" fs={namesAGroup ? undefined : 'italic'} lineClamp={2}>
              {excerpt}
            </Text>
          )}
          {/* "il y a 2 minutes" is read off the clock, not off a timezone: server and client
              legitimately render different text a few seconds apart. */}
          <Text size="xs" c="dimmed" suppressHydrationWarning>
            {t('notifications.item.meta', {
              team: notification.teamName,
              when: formatRelative(notification.createdAt),
            })}
          </Text>
        </Stack>
        {unread && (
          <Box
            w={8}
            h={8}
            mt={6}
            style={{ borderRadius: '50%', backgroundColor: `var(--mantine-color-${color}-filled)` }}
            aria-label={t('notifications.item.unread')}
          />
        )}
      </Group>
    </UnstyledButton>
  )
}

/**
 * The title's variant for a ride that changed, from `changes`; `undefined` for an empty list, or one
 * made of changes this version does not know, which falls back to the generic sentence
 * (`notifications.type.RIDE_UPDATED`) rather than saying nothing.
 */
function rideUpdatedVariant(
  changes: NotificationDto['changes']
): 'both' | 'dateTime' | 'startPlace' | 'route' | 'routeChanged' | undefined {
  const date = changes.includes(NotificationChange.DATE_TIME)
  const place = changes.includes(NotificationChange.START_PLACE)
  if (date && place) return 'both'
  if (date) return 'dateTime'
  if (place) return 'startPlace'
  // A route replaced (NOTIF-31) or arrived alone (WEB-253): the changes that are not about when or
  // where
  if (changes.includes(NotificationChange.ROUTE_CHANGED)) return 'routeChanged'
  if (changes.includes(NotificationChange.ROUTE)) return 'route'
  return undefined
}
