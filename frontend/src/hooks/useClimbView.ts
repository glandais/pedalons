import { useCallback, useMemo, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { TrackDto } from '@/api/dto'
import type { RouteClimbLayer } from '@/components/route/RouteMapView'
import {
  climbFocusRange,
  climbRefs as toClimbRefs,
  type ClimbFocus,
  type ClimbRef,
} from '@/lib/climbSections'
import { useClimbSelection } from './useClimbSelection'
import { useMediaMatch } from './useResponsive'

interface UseClimbViewOptions {
  tracks: readonly TrackDto[] | undefined
  /** The route's length (m), which the zoom stays inside. */
  distance: number | undefined
  /** The width from which the detail is a column and the map zooms on the climb. */
  wideQuery: string
  /** The map's box, where the focus goes back to a badge when the detail closes. */
  mapBoxRef: RefObject<HTMLElement | null>
  /** Called on a computer once a climb is opened from the list (the page brings the map into view). */
  onOpenedFromList?: () => void
  /**
   * The side column that shows the detail, on a page whose map is sticky: brought into view on a
   * computer when a climb opens, from the list or from the map, whenever its top is above the screen.
   */
  sideRef?: RefObject<HTMLElement | null>
  /** The path a climb opens at instead of `?montee` on the current address (`useClimbSelection`). */
  openAt?: (number: number) => string | undefined
}

/** `smooth`, unless the reader asks for reduced motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * A route's climbs on a page that shows it: the list, the map's layer and the open climb's detail
 * (ledger WEB-339, WEB-340). Shared by the route's page and by the ride's and trip's, where the route
 * is the one of the group or of the stage in view.
 */
export function useClimbView({
  tracks,
  distance,
  wideQuery,
  mapBoxRef,
  onOpenedFromList,
  sideRef,
  openAt,
}: UseClimbViewOptions) {
  const { t } = useTranslation()
  const refs = useMemo<ClimbRef[]>(() => toClimbRefs(tracks), [tracks])
  // Stays checked from one child to the next, for the page's time
  const [visible, setVisible] = useState(false)
  const {
    open,
    openClimb,
    close: closeSelection,
    origin,
  } = useClimbSelection(refs.length, { openAt })
  const wide = useMediaMatch(wideQuery)
  const listRef = useRef<HTMLDivElement>(null)
  const openRef = refs.find((ref) => ref.number === open)
  const fromList = origin.current === 'list'

  const bringSideIntoView = () => {
    const side = sideRef?.current
    if (side && side.getBoundingClientRect().top < 0) {
      side.scrollIntoView?.({ block: 'start', behavior: scrollBehavior() })
    }
  }
  const openFromList = (number: number) => {
    openClimb(number, 'list')
    if (wide) {
      onOpenedFromList?.()
      bringSideIntoView()
    }
  }
  const close = useCallback(() => {
    const was = open
    const from = origin.current
    closeSelection()
    if (!wide || was === null) return
    // The list or the badge may be mounted again only after this render: look on the next frame
    requestAnimationFrame(() => {
      if (from === 'list') {
        listRef.current?.scrollIntoView?.({ block: 'start', behavior: scrollBehavior() })
        listRef.current
          ?.querySelector<HTMLElement>(`[data-climb="${was}"]`)
          ?.focus({ preventScroll: true })
        return
      }
      mapBoxRef.current
        ?.querySelector<HTMLElement>(`[data-testid="route-climb-badge"][data-climb="${was}"]`)
        ?.focus({ preventScroll: true })
    })
  }, [open, closeSelection, origin, wide, mapBoxRef])

  const layer: RouteClimbLayer = {
    refs,
    visible,
    open,
    onOpen: (number) => {
      openClimb(number, 'map')
      if (wide) bringSideIntoView()
    },
    onToggle: setVisible,
  }
  const focus: ClimbFocus | null = useMemo(
    () => (wide && openRef && distance !== undefined ? climbFocusRange(openRef, distance) : null),
    [wide, openRef, distance]
  )
  const label = openRef
    ? (openRef.climb.name ?? t('routes.detail.climbs.unnamed', { number: openRef.number }))
    : ''

  return { refs, open, openRef, wide, fromList, label, listRef, openFromList, close, layer, focus }
}
