import type { ReactNode } from 'react'
import { Box } from '@mantine/core'

interface StickyActionsProps {
  /** `modal`: at the foot of the dialog, edge to edge. `page`: at the foot of the screen, as wide as the form. */
  in: 'modal' | 'page'
  children: ReactNode
  'data-testid'?: string
}

/**
 * The actions of a long form (« Annuler », « Enregistrer »), stuck at the foot of what scrolls
 * instead of waiting at its end (docs/LEDGER_*.md WEB-336). Last child of the form — of the dialog's
 * body in a modal: it sticks within its parent only, and what follows it would be covered.
 */
export function StickyActions({
  in: place,
  children,
  'data-testid': testId = 'sticky-actions',
}: StickyActionsProps) {
  return (
    <Box className={`sticky-actions sticky-actions--${place}`} data-testid={testId}>
      {children}
    </Box>
  )
}
