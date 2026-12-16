import { useEffect, useRef, type ReactNode } from 'react'
import { Drawer, Paper } from '@mantine/core'
import { useMediaMatch } from '@/hooks/useResponsive'
import { framedMapWithProfileHeight } from '../routeMapLayout'

/** Room for a column beside the map; below it the detail is a sheet over the page. */
export const CLIMB_PANEL_WIDE = '(min-width: 62em)'

/** The threshold of `.detail-layout` (index.css): the page's side column lies beside the map from it. */
export const PUBLICATION_COLUMN_WIDE = '(min-width: 64em)'
const COLUMN_WIDTH = 400

/** Escape meant for a field being typed in, a menu or a popover is not the panel's. */
const ESCAPE_ELSEWHERE =
  'input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"], [role="dialog"], [role="combobox"]'

interface ClimbPanelProps {
  opened: boolean
  /** The map's height (`useMapHeight`), which a column beside the map does not outgrow. */
  mapHeight?: string
  /** The width from which the detail is a column rather than a sheet; `CLIMB_PANEL_WIDE` by default. */
  wideQuery?: string
  /**
   * `beside`: a fixed column next to the map (a route's page). `column`: the full width of the page's
   * side column, taking all its room (a ride's or a trip's page).
   */
  placement?: 'beside' | 'column'
  /** The climb's name: the accessible name of the column or the sheet. */
  label: string
  /** Move the focus into the column on opening (a computer, from the list). */
  focusOnOpen?: boolean
  onClose: () => void
  children: ReactNode
}

/**
 * Where a climb's detail opens (ledger WEB-339): a column beside the map on a computer, taking the
 * room of the page's side, or a sheet from the bottom on a phone. The detail carries its own back
 * button; Escape closes either.
 */
export function ClimbPanel({
  opened,
  mapHeight,
  wideQuery = CLIMB_PANEL_WIDE,
  placement = 'beside',
  label,
  focusOnOpen = false,
  onClose,
  children,
}: ClimbPanelProps) {
  const wide = useMediaMatch(wideQuery)
  const columnRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (opened && wide && focusOnOpen) columnRef.current?.focus({ preventScroll: true })
  }, [opened, wide, focusOnOpen])

  useEffect(() => {
    if (!opened || !wide) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const target = event.target
      if (target instanceof Element && target.closest(ESCAPE_ELSEWHERE)) return
      onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [opened, wide, onClose])

  if (wide) {
    if (!opened) return null
    return (
      <Paper
        ref={columnRef}
        role="region"
        aria-label={label}
        tabIndex={-1}
        withBorder
        p="md"
        w={placement === 'beside' ? COLUMN_WIDTH : undefined}
        data-testid="climb-panel"
        style={
          placement === 'beside'
            ? {
                outline: 'none',
                flexShrink: 0,
                maxHeight: mapHeight ? framedMapWithProfileHeight(mapHeight) : undefined,
                overflowY: 'auto',
              }
            : { outline: 'none' }
        }
      >
        {children}
      </Paper>
    )
  }
  return (
    // Named by `aria-label`, not by a hidden title: the detail's own heading already says the climb.
    <Drawer.Root
      opened={opened}
      onClose={onClose}
      position="bottom"
      size="auto"
      styles={{
        content: { maxHeight: '85dvh' },
        // Room for the focus ring of « ← Montées », the sheet's first control
        body: { paddingTop: 'var(--mantine-spacing-md)' },
      }}
    >
      <Drawer.Overlay />
      <Drawer.Content aria-label={label}>
        <Drawer.Body>
          <div data-testid="climb-panel">{children}</div>
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
