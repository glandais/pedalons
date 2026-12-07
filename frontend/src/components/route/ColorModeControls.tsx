import { Stack } from '@mantine/core'
import type { TrackDto } from '@/api/dto'
import type { WindColorMode } from '@/hooks/useWindColorMode'
import { ColorByControl } from './ColorByControl'
import { RouteSurfaceSummary } from './RouteSurfaceSummary'

/**
 * Under a route's map, what its line is coloured by (`useWindColorMode`): the switch « Pente |
 * Revêtement | Météo | Difficulté » (drawn only with two modes or more), then the surface's breakdown
 * — a group's page, a solo ride's, a trip stage's (ledger WEB-115, WEB-118). What the colours say is
 * the map's « Légende » panel and the scale above the profile (docs/LEDGER_*.md WEB-282).
 */
export function ColorModeControls({ mode, tracks }: { mode: WindColorMode; tracks: TrackDto[] }) {
  return (
    <Stack gap="xs">
      <ColorByControl value={mode.colorBy} onChange={mode.setColorBy} options={mode.options} />
      <RouteSurfaceSummary tracks={tracks} />
    </Stack>
  )
}
