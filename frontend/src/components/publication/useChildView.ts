import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

export interface ChildViewOptions<C extends { id: string }> {
  /** The publication whose view this is (its slug): a view kept on one is never another's. */
  parentKey: string | undefined
  /** Its children; fewer than two: no bar, and nothing kept apart — `shown` is then only what the address names (a trip's lone stage at its own address, docs/LEDGER_*.md WEB-329). */
  children: readonly C[] | undefined
  /**
   * The address names no child and asks for no view — a ride's: no group, no `?vue=tous`; a trip's: no
   * stage. There the arrival rule applies, and a view kept after an action overrides it.
   */
  bareUrl: boolean
  /** The child the address shows by itself: the page's arrival rule (WEB-310 for a ride, « Tous » for a trip); undefined is « Tous ». */
  fromAddress: C | undefined
}

export interface ChildView<C> {
  /** The publication has a bar: more than one child. */
  multiple: boolean
  /** The child shown; undefined is « Tous ». */
  shown: C | undefined
  /** A view kept after an action stands at the bare URL (the ride's « Tous » is then the bare URL itself). */
  kept: boolean
  /** Keeps the view on screen at the bare URL: called before an action that changes what the arrival rule says (join, leave, switch). */
  keep: () => void
  /** Rendered just before the bar (`.group-bar-anchor`): what a choice made here brings into view. */
  barAnchor: RefObject<HTMLDivElement | null>
}

/** Under the header and the bar: the `scrollMarginTop` of what a choice scrolls to (`#meteo`). */
export const CHILD_VIEW_SCROLL_MARGIN =
  'calc(var(--app-shell-header-height) + var(--group-bar-height, 0px))'

/**
 * The child a publication page shows (a ride's group, a trip's stage), the view kept where it was
 * after an action, and the scroll a choice in the bar brings (docs/LEDGER_*.md WEB-328, WEB-310,
 * WEB-155).
 */
export function useChildView<C extends { id: string }>({
  parentKey,
  children,
  bareUrl,
  fromAddress,
}: ChildViewOptions<C>): ChildView<C> {
  const location = useLocation()
  const navigationType = useNavigationType()
  // The child on screen when the reader joined, left or switched at the bare URL: the view stays
  // where it was, whatever the registration now says (docs/LEDGER_*.md WEB-310).
  const [kept, setKept] = useState<{
    parentKey: string | undefined
    childId: string | null
  } | null>(null)
  const keptHere = bareUrl && kept?.parentKey === parentKey ? kept : null
  const multiple = (children?.length ?? 0) > 1
  // The child shown: `undefined` is « Tous » (a publication of at most one child has none).
  const shown = keptHere
    ? multiple
      ? children?.find((c) => c.id === keptHere.childId)
      : undefined
    : fromAddress
  const keep = () => {
    if (bareUrl) setKept({ parentKey, childId: shown?.id ?? null })
  }

  // A choice made here, « Tous » included (`keepScroll`: never an arrival, nor back and forward, which
  // `useScrollRestoration` restores), brings the screen to the bar when the bar is still further
  // down, and, to or from « Tous » — another column altogether —, when it is gone above the screen.
  // Between two children read further down nothing moves: that is what lets two weathers be compared.
  // Coming from « Tous », the bare URL's entry is remembered as « Tous », so Retour brings the page
  // back even after a registration.
  const barAnchor = useRef<HTMLDivElement>(null)
  const shownId = shown?.id
  const previousView = useRef({ key: location.key, shownId })
  const navState = location.state as { keepScroll?: boolean; scrollTo?: string } | null
  const chosenHere = navState?.keepScroll === true
  useEffect(() => {
    const was = previousView.current
    previousView.current = { key: location.key, shownId }
    if (was.key === location.key || navigationType === 'POP' || !chosenHere) return
    const changed = was.shownId !== shownId
    if (changed && !was.shownId && navigationType === 'PUSH' && bareUrl === false && parentKey) {
      setKept({ parentKey, childId: null })
    }
    // A row of « Météo des groupes » leads to that group's « Météo du parcours », not to the bar.
    const target = navState?.scrollTo ? document.getElementById(navState.scrollTo) : null
    if (target) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    const el = barAnchor.current
    if (!el) return
    const top = el.getBoundingClientRect().top
    const under = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    const withAll = changed && (!was.shownId || !shownId)
    if (top > under + 1 || (withAll && top < 0)) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    }
  }, [location.key, shownId]) // eslint-disable-line react-hooks/exhaustive-deps -- the entry's type and state ride with the key

  return { shown, multiple, kept: !!keptHere, keep, barAnchor }
}
