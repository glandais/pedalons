import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { holdAnchor, revealNearest } from '@/lib/reveal'
import { groupArrowId, groupEditId, groupNameId, groupPanelId } from './groupBlocks'

type Part = 'line' | 'edit' | 'name' | 'up' | 'down' | 'change'
type Include = Part | 'title'

export interface RevealRequest {
  /** The group, by its stable key: an index read at click time is stale once the blocks reorder. */
  key?: string
  /** The group, by its index, when the request is made after the form already holds it. */
  index?: number
  /** The element the request is about (the one that takes the focus). */
  part: Part
  /** What must end up in view; by default the group's line and `part`. */
  include?: Include[]
  /** `last`: when it does not all fit, what appeared (the bottom) wins over the line. */
  priority?: 'first' | 'last'
  /** The screen top of `part` before the change: the page is moved so that it stays there. */
  anchorTop?: number
  focus?: boolean
  /** Only when the focus was lost (a Mantine drawer may have returned it already). */
  onlyIfFocusLost?: boolean
  /** The page is still settling (a route card loads, answers change above): keep `part` in place a while. */
  hold?: boolean
}

export interface SheetReveal {
  request(request: RevealRequest): void
  /** Set by the sheet each render: an import aims at indices, nothing may move meanwhile. */
  busy: { current: boolean }
}

function elementOf(part: Include, index: number): Element | null {
  switch (part) {
    case 'line':
      return document.querySelector(`[data-testid="sheet-group-${index}"]`)
    case 'edit':
      return document.getElementById(groupEditId(index))
    case 'name':
      return document.getElementById(groupNameId(index))
    case 'up':
      return document.getElementById(groupArrowId(index, 'up'))
    case 'down':
      return document.getElementById(groupArrowId(index, 'down'))
    case 'change': {
      // « Changer de parcours » of the block the group is in: where the panel was opened from
      const block = document
        .querySelector(`[data-testid="sheet-group-${index}"]`)
        ?.closest('[data-testid^="sheet-block-"]')
      const first = block?.getAttribute('data-testid')?.slice('sheet-block-'.length)
      return first === undefined
        ? null
        : block!.querySelector(`[data-testid="sheet-route-${first}-change"]`)
    }
    case 'title':
      return document.getElementById(groupPanelId(index))?.firstElementChild ?? null
  }
}

/** A block with no route has no « Changer » button: its group's « Modifier » stands in. */
function resolve(part: Include, index: number): Element | null {
  return elementOf(part, index) ?? (part === 'change' ? elementOf('edit', index) : null)
}

/**
 * Every action that reorders or remounts blocks asks for its scroll here, by group key, and the
 * request is applied once the sheet is in its final order (a layout effect, so before the paint):
 * the focus moves without scrolling, then the page moves the least that shows what changed.
 */
export function useSheetReveal({
  groupKeys,
  inOrder,
}: {
  groupKeys: string[]
  inOrder: boolean
}): SheetReveal {
  const pending = useRef<RevealRequest | null>(null)
  const busy = useRef(false)
  // A request made outside a render (a timer) needs a commit to be applied
  const [, wake] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useLayoutEffect(() => {
    const request = pending.current
    if (!request || !inOrder || busy.current) return
    const index = request.key !== undefined ? groupKeys.indexOf(request.key) : request.index
    if (index === undefined || index < 0) return
    const target = resolve(request.part, index)
    if (!target) return
    pending.current = null
    clearTimeout(timer.current)
    if (request.anchorTop !== undefined) {
      const dy = target.getBoundingClientRect().top - request.anchorTop
      if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, left: 0, behavior: 'instant' })
    }
    const include: Include[] =
      request.include ?? (request.part === 'line' ? ['line'] : ['line', request.part])
    const shown = include.map((part) => resolve(part, index))
    const opts = { priority: request.priority }
    if (request.focus && target instanceof HTMLElement) {
      const active = document.activeElement
      const lost = !active || active === document.body || !active.isConnected
      if (request.onlyIfFocusLost && !lost) revealNearest(shown, opts)
      else {
        target.focus({ preventScroll: true })
        revealNearest(shown, opts)
      }
    } else {
      revealNearest(shown, opts)
    }
    if (request.hold) holdAnchor(target)
  })

  const request = useCallback((next: RevealRequest) => {
    pending.current = next
    wake((n) => n + 1)
    clearTimeout(timer.current)
    // Still unresolved after 2 s (the group is gone): forget it, or it would fire on a later render
    timer.current = setTimeout(() => {
      if (pending.current === next) pending.current = null
    }, 2000)
  }, [])

  return useMemo(() => ({ request, busy }), [request])
}
