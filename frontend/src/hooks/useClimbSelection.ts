import { useCallback, useRef } from 'react'
import { climbFiltersAlias, climbFiltersSchema } from './filters/climbFilters'
import { useUrlFilters } from './useUrlFilters'

export type ClimbOrigin = 'list' | 'map'

/**
 * The climb whose detail is open on a route's page (`?montee=2`, ledger WEB-339), shared by the list,
 * the map layer and the detail panel. Writes are history replaces and keep the other parameters
 * (`color`). A number beyond the route's `count` of climbs reads as none.
 */
export function useClimbSelection(count: number) {
  const {
    filters: { climb },
    setFilters,
  } = useUrlFilters({ schema: climbFiltersSchema, alias: climbFiltersAlias })
  const open = climb !== undefined && climb >= 1 && climb <= count ? climb : null
  /** Where the last opening came from: the page scrolls to the map for the list's only. */
  const origin = useRef<ClimbOrigin | null>(null)

  const openClimb = useCallback(
    (number: number, from: ClimbOrigin) => {
      origin.current = from
      setFilters({ climb: number })
    },
    [setFilters]
  )
  const close = useCallback(() => {
    origin.current = null
    setFilters({ climb: undefined })
  }, [setFilters])

  return { open, openClimb, close, origin }
}
