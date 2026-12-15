import { useTranslation } from 'react-i18next'
import { Badge } from '@mantine/core'
import type { RideDto } from '@/api/dto'
import { PublicationChildBar } from '@/components/publication/PublicationChildBar'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useUnits } from '@/hooks/useUnits'
import type { TrackStroke } from '@/lib/routeColors'
import { groupsRegisteredFirst } from '@/pages/ride/rideGroupData'
import { groupTitle } from '@/utils/groupTitle'

interface RideGroupBarProps {
  ride: RideDto
  /** The group shown; `undefined` is « Tous ». */
  shownId: string | undefined
  /** « Tous »: the ride's address, or its `?vue=tous` one. */
  allTo: string
  /** A group's address, `?color=` kept. */
  groupTo: (groupId: string) => string
  /** The page is on a group's address: moving to another group replaces the entry (no pile of history). */
  onGroupUrl: boolean
  /** The colour of the group's trace on the map, as the page draws it. */
  trackStrokeOf: (groupId: string) => TrackStroke | undefined
}

/**
 * The bar of a ride with several groups (docs/LEDGER_*.md WEB-310): « Tous », then one link per group,
 * the reader's first as in the cards of « Tous », then the ride's order, sticky under the header (`.group-bar`, `index.css`): as many rows as it takes
 * on a wide screen, one scrolling row on a phone. Real
 * links — a middle click, a shared address and the server's render work — and never a card: the e2e
 * `groupCard()` looks for the cards' Paper, and no name of a person is said here (API-144).
 */
export function RideGroupBar({
  ride,
  shownId,
  allTo,
  groupTo,
  onGroupUrl,
  trackStrokeOf,
}: RideGroupBarProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  const { formatTime, isGuessedText } = useRendezvousFormat(ride.timezone)
  const groups = groupsRegisteredFirst(ride.groups ?? [], ride.registeredGroupId)

  // The ride's adapter of the shared bar (docs/LEDGER_*.md WEB-328): it only builds the items.
  const items = groups.map((group) => ({
    id: group.id,
    to: groupTo(group.id),
    title: groupTitle(group.name, t),
    badge: group.registered && (
      <Badge size="xs" color="primary" variant="light" style={{ flexShrink: 0 }}>
        {t('rides.detail.groups.joined')}
      </Badge>
    ),
    subtitle: (
      <>
        {formatTime(group.startAt)}
        {group.distance !== undefined && ` · ${distance(group.distance)}`}
      </>
    ),
    subtitleGuessed: isGuessedText,
    stroke: trackStrokeOf(group.id),
  }))

  return (
    <PublicationChildBar
      items={items}
      shownId={shownId}
      allTo={allTo}
      allSubtitle={t('groups.groupCount', { count: groups.length })}
      onChildUrl={onGroupUrl}
      ariaLabel={t('rides.group.selector')}
      layoutKey={ride.registeredGroupId}
    />
  )
}
