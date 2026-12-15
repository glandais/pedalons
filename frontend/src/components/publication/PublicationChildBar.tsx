import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Box } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import type { TrackStroke } from '@/lib/routeColors'
import { withKeptScroll } from '@/lib/reveal'

export interface ChildBarItem {
  id: string
  /** Its view's address (`?color=` kept by the page). */
  to: string
  /** Its title: a group's `groupTitle`; a stage's number and name. */
  title: string
  /** After the title: « Vous participez ». */
  badge?: ReactNode
  /** The line under: a group's time · distance; a stage's short date · distance. */
  subtitle?: ReactNode
  /** The subtitle's text may differ between server and client (`useRendezvousFormat().isGuessedText`). */
  subtitleGuessed?: boolean
  /** The stroke of its trace on the page's map; none: no swatch. */
  stroke?: TrackStroke
}

export interface ChildBarTestIds {
  bar: string
  all: string
  item: string
}

/** The ride's test ids, which the e2e read. */
const RIDE_BAR_TEST_IDS: ChildBarTestIds = {
  bar: 'group-bar',
  all: 'group-bar-all',
  item: 'group-bar-item',
}

export interface PublicationChildBarProps {
  /** The children, in the bar's order (the adapter sorts: the reader's group first; the stages in order). */
  items: readonly ChildBarItem[]
  /** The child shown; `undefined` is « Tous ». */
  shownId: string | undefined
  /** « Tous »'s address. */
  allTo: string
  /** Under « Tous »: « 3 groupes », « 4 étapes ». */
  allSubtitle: string
  /** The page is on a child's address: moving to another child replaces the entry (no pile of history). */
  onChildUrl: boolean
  /** The nav's accessible name. */
  ariaLabel: string
  /** Defaults to the ride's: `group-bar`, `group-bar-all`, `group-bar-item`. */
  testIds?: ChildBarTestIds
  /** Re-centres the chosen child when it changes besides `shownId`: the ride's registration, which reorders and badges the row. */
  layoutKey?: unknown
}

/**
 * The bar of a publication with several children (docs/LEDGER_*.md WEB-310, WEB-328): « Tous », then
 * one link per child, sticky under the header (`.group-bar`, `index.css`): as many rows as it takes
 * on a wide screen, one scrolling row on a phone. Real links — a middle click, a shared address and
 * the server's render work — and never a card: the e2e `groupCard()` looks for the cards' Paper, and
 * no name of a person is said here (API-144).
 */
export function PublicationChildBar({
  items,
  shownId,
  allTo,
  allSubtitle,
  onChildUrl,
  ariaLabel,
  testIds = RIDE_BAR_TEST_IDS,
  layoutKey,
}: PublicationChildBarProps) {
  const { t } = useTranslation()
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

  // The chosen child stays in sight in the scrolling row, centred; the page itself does not move.
  // Again when a registration reorders the row (the reader's group moves right after « Tous »).
  useLayoutEffect(() => {
    const el = bar.current
    const item = el?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !item) return
    const a = el.getBoundingClientRect()
    const b = item.getBoundingClientRect()
    el.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2)
  }, [shownId, layoutKey])

  return (
    <Box
      component="nav"
      ref={bar}
      className="group-bar"
      aria-label={ariaLabel}
      data-testid={testIds.bar}
    >
      <PrefetchLink
        to={allTo}
        replace
        state={withKeptScroll()}
        className="group-bar-item"
        aria-current={shownId === undefined ? 'true' : undefined}
        data-testid={testIds.all}
      >
        <span className="group-bar-text">
          <span className="group-bar-name">
            <span>{t('rides.group.all')}</span>
          </span>
          <span className="group-bar-sub">{allSubtitle}</span>
        </span>
      </PrefetchLink>
      {items.map((item) => (
        <PrefetchLink
          key={item.id}
          to={item.to}
          replace={onChildUrl}
          state={withKeptScroll()}
          className="group-bar-item"
          aria-current={shownId === item.id ? 'true' : undefined}
          data-testid={testIds.item}
        >
          {item.stroke && (
            <TraceSwatch
              variant="bar"
              size={20}
              color={item.stroke.color}
              dashed={item.stroke.dashed}
            />
          )}
          <span className="group-bar-text">
            <span className="group-bar-name">
              <span>{item.title}</span>
              {item.badge}
            </span>
            <span className="group-bar-sub" suppressHydrationWarning={item.subtitleGuessed}>
              {item.subtitle}
            </span>
          </span>
        </PrefetchLink>
      ))}
    </Box>
  )
}
