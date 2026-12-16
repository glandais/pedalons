import { useEffect, useRef, type ReactNode } from 'react'
import { Drawer, Paper, VisuallyHidden } from '@mantine/core'
import { useMediaMatch } from '@/hooks/useResponsive'
import { framedMapWithProfileHeight } from '../routeMapLayout'

/** Room for a column beside the map; below it the detail is a sheet over the page. */
export const CLIMB_PANEL_WIDE = '(min-width: 62em)'
const COLUMN_WIDTH = 400

/** Escape meant for a field being typed in, a menu or a popover is not the panel's. */
const ESCAPE_ELSEWHERE =
  'input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"], [role="dialog"], [role="combobox"]'

interface ClimbPanelProps {
  opened: boolean
  /** The map's height (`useMapHeight`), which the column does not outgrow. */
  mapHeight: string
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
  label,
  focusOnOpen = false,
  onClose,
  children,
}: ClimbPanelProps) {
  const wide = useMediaMatch(CLIMB_PANEL_WIDE)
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
        w={COLUMN_WIDTH}
        data-testid="climb-panel"
        style={{
          outline: 'none',
          flexShrink: 0,
          maxHeight: framedMapWithProfileHeight(mapHeight),
          overflowY: 'auto',
        }}
      >
        {children}
      </Paper>
    )
  }
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="bottom"
      size="auto"
      withCloseButton={false}
      title={<VisuallyHidden>{label}</VisuallyHidden>}
      styles={{ content: { maxHeight: '85dvh' }, header: { minHeight: 0, padding: 0 } }}
    >
      <div data-testid="climb-panel">{children}</div>
    </Drawer>
  )
}
