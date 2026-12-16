import { useCallback, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { climbFiltersAlias, climbFiltersSchema } from './filters/climbFilters'
import { useUrlFilters } from './useUrlFilters'

export type ClimbOrigin = 'list' | 'map'

/**
 * The climb whose detail is open on a route's page (`?montee=2`, ledger WEB-339), shared by the list,
 * the map layer and the detail panel. Writes are history replaces and keep the other parameters
 * (`color`). A number beyond the route's `count` of climbs reads as none.
 */
export function useClimbSelection(
  count: number,
  options?: {
    /**
     * The path to open a climb at instead of writing `?montee` to the current one (a page whose bare
     * address shows another group than the climb's owner sees). A history replace.
     */
    openAt?: (number: number) => string | undefined
  }
) {
  const navigate = useNavigate()
  const openAt = options?.openAt
  const {
    filters: { climb },
    setFilters,
  } = useUrlFilters({ schema: climbFiltersSchema, alias: climbFiltersAlias })
  const open = climb !== undefined && climb >= 1 && climb <= count ? climb : null
  /** Where the last opening came from: the page scrolls to the map for the list's only. */
  const origin = useRef<ClimbOrigin | null>(null)
  // A link followed from « Tous » says it comes from a list (`ClimbLinkList`): the detail takes the focus
  // on arrival and « ← Montées » returns to the list. Read once per history entry, during the render, so
  // the panel has it from its first one.
  const location = useLocation()
  const seenKey = useRef<string | null>(null)
  if (seenKey.current !== location.key) {
    seenKey.current = location.key
    const from = (location.state as { climbOrigin?: ClimbOrigin } | null)?.climbOrigin
    if (from) origin.current = from
  }

  const openClimb = useCallback(
    (number: number, from: ClimbOrigin) => {
      origin.current = from
      const path = openAt?.(number)
      // A replace without `withKeptScroll`: it moves no scroll, and `useChildView` does nothing without
      if (path) navigate(path, { replace: true })
      else setFilters({ climb: number })
    },
    [setFilters, navigate, openAt]
  )
  const close = useCallback(() => {
    origin.current = null
    setFilters({ climb: undefined })
  }, [setFilters])

  return { open, openClimb, close, origin }
}
