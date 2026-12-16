import { useState } from 'react'

export interface TraceHighlight {
  /** The trace lit on the map and on the cards: the one hovered, else the one chosen by a click. */
  litItemId: string | null
  highlightedItemId: string | null
  selectedItemId: string | null
  /** The map's own hover (`RoutesMapView.onItemHover`): the choice is kept underneath. */
  hoverItem: (itemId: string | null) => void
  /** A click on a trace: it is chosen, and drops a hover the map may have left behind. */
  chooseItem: (itemId: string) => void
  /** A child's card hovered: lights its trace and drops the click's choice; a child without a trace lights nothing and keeps it. */
  hoverChild: (childId: string | null) => void
  /** The child's trace is the one lit (the cards of every group on the same route light together). */
  isChildLit: (childId: string) => boolean
}

/**
 * The trace hovered, and the one chosen by a click on it — map item ids, lit on the map and on the
 * cards until a card's hover replaces the choice: the map stays on the last route hovered. Shared by
 * a ride's page and a trip's (docs/LEDGER_*.md WEB-328, WEB-155).
 *
 * @param itemIdOf the map item a child rides (a ride: its route's, `rideMapRoutes`; a trip: the stage's, `tripMapStages`)
 * @param view the view on screen (the child chosen in the bar): when it changes the hover goes, the card
 *   hovered when it was clicked being unmounted without a `mouseleave` (WEB-310). Left out: never.
 */
export function useTraceHighlight(
  itemIdOf: (childId: string) => string | null | undefined,
  view?: string
): TraceHighlight {
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const litItemId = highlightedItemId ?? selectedItemId

  // The page is no longer remounted by a choice: the card hovered when it was clicked is gone
  // without a `mouseleave`, so the hover goes with the view.
  const [heldView, setHeldView] = useState(view)
  if (heldView !== view) {
    setHeldView(view)
    setHighlightedItemId(null)
  }

  return {
    litItemId,
    highlightedItemId,
    selectedItemId,
    hoverItem: setHighlightedItemId,
    // A choice drops a hover the map may have left behind (it re-asserts its clicked trace on leave).
    chooseItem: (itemId) => {
      setSelectedItemId(itemId)
      setHighlightedItemId(null)
    },
    // Hovering a card lights its whole route, so the cards of the children that share it too.
    hoverChild: (childId) => {
      const id = childId ? (itemIdOf(childId) ?? null) : null
      setHighlightedItemId(id)
      if (id) setSelectedItemId(null)
    },
    isChildLit: (childId) => !!litItemId && itemIdOf(childId) === litItemId,
  }
}
