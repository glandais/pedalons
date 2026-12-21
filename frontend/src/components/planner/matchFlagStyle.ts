import { RouteMatchFlagKind } from '@/api/dto'
import type { MapTonePalette } from '@/lib/mapColors.generated'

/** The kinds of stretch the engine flags, in the order the summary tells them (the gravest first). */
export const MATCH_FLAG_KINDS: readonly RouteMatchFlagKind[] = [
  RouteMatchFlagKind.ON_FOOT,
  RouteMatchFlagKind.WRONG_WAY,
  RouteMatchFlagKind.OFF_NETWORK,
  RouteMatchFlagKind.DETOUR,
]

/**
 * How a flagged stretch is drawn over the trace (docs/LEDGER_*.md WEB-350), from the palette of the
 * basemap on screen and nothing else, in line roles only (never a marker's colour). A one-way street
 * kept has one colour of its own, `matchOneWay`, that `contracts/map-colors.yaml` checks apart from the
 * trace, a retouch and every slope stop: dashed when it is short enough to walk, solid when it is
 * ridden against the traffic. `trackChanged` is the way round the engine added and `trackMuted` what it
 * left as drawn, both dashed. Never a green: the slope colouring paints the descents with it.
 */
export function matchFlagStyle(
  palette: MapTonePalette,
  kind: RouteMatchFlagKind
): { color: string; dashed: boolean } {
  switch (kind) {
    case RouteMatchFlagKind.ON_FOOT:
      return { color: palette.roles.matchOneWay, dashed: true }
    case RouteMatchFlagKind.WRONG_WAY:
      return { color: palette.roles.matchOneWay, dashed: false }
    case RouteMatchFlagKind.OFF_NETWORK:
      return { color: palette.roles.trackMuted, dashed: true }
    case RouteMatchFlagKind.DETOUR:
      return { color: palette.roles.trackChanged, dashed: true }
  }
}
