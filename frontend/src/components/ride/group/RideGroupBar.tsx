import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Box } from '@mantine/core'
import type { RideDto, RideGroupDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useUnits } from '@/hooks/useUnits'
import type { TrackStroke } from '@/lib/routeColors'
import { groupsRegisteredFirst } from '@/pages/ride/rideGroupData'
import { withKeptScroll } from '@/lib/reveal'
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
  const bar = useRef<HTMLElement>(null)

  // What sticks under the bar stands below all its rows: their number depends on the width.
  useEffect(() => {
    const el = bar.current
    const page = el?.parentElement
    if (!el || !page || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (el.offsetHeight) page.style.setProperty('--group-bar-height', `${el.offsetHeight}px`)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The chosen group stays in sight in the scrolling row, centred; the page itself does not move.
  // Again when a registration reorders the row (the reader's group moves right after « Tous »).
  useLayoutEffect(() => {
    const el = bar.current
    const item = el?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !item) return
    const a = el.getBoundingClientRect()
    const b = item.getBoundingClientRect()
    el.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2)
  }, [shownId, ride.registeredGroupId])

  return (
    <Box
      component="nav"
      ref={bar}
      className="group-bar"
      aria-label={t('rides.group.selector')}
      data-testid="group-bar"
    >
      <PrefetchLink
        to={allTo}
        replace
        state={withKeptScroll()}
        className="group-bar-item"
        aria-current={shownId === undefined ? 'true' : undefined}
        data-testid="group-bar-all"
      >
        <span className="group-bar-text">
          <span className="group-bar-name">
            <span>{t('rides.group.all')}</span>
          </span>
          <span className="group-bar-sub">{t('groups.groupCount', { count: groups.length })}</span>
        </span>
      </PrefetchLink>
      {groups.map((group: RideGroupDto) => {
        const stroke = trackStrokeOf(group.id)
        return (
          <PrefetchLink
            key={group.id}
            to={groupTo(group.id)}
            replace={onGroupUrl}
            state={withKeptScroll()}
            className="group-bar-item"
            aria-current={shownId === group.id ? 'true' : undefined}
            data-testid="group-bar-item"
          >
            {stroke && (
              <TraceSwatch variant="bar" size={20} color={stroke.color} dashed={stroke.dashed} />
            )}
            <span className="group-bar-text">
              <span className="group-bar-name">
                <span>{groupTitle(group.name, t)}</span>
                {group.registered && (
                  <Badge size="xs" color="primary" variant="light" style={{ flexShrink: 0 }}>
                    {t('rides.detail.groups.joined')}
                  </Badge>
                )}
              </span>
              <span className="group-bar-sub" suppressHydrationWarning={isGuessedText}>
                {formatTime(group.startAt)}
                {group.distance !== undefined && ` · ${distance(group.distance)}`}
              </span>
            </span>
          </PrefetchLink>
        )
      })}
    </Box>
  )
}
