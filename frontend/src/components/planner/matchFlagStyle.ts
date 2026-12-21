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
 * basemap on screen and nothing else, in line roles only (never a marker's colour): `matchOnFoot`
 * for a stretch on foot and `matchWrongWay` for one against the traffic, two roles of their own that
 * `contracts/map-colors.yaml` checks apart from each other, from the colours of a retouch, from the
 * trace and from every slope stop; `trackChanged` for the way round the engine added and
 * `trackMuted` for what it left as drawn, the two of them dashed, since they are no gravity.
 */
export function matchFlagStyle(
  palette: MapTonePalette,
  kind: RouteMatchFlagKind
): { color: string; dashed: boolean } {
  switch (kind) {
    case RouteMatchFlagKind.ON_FOOT:
      return { color: palette.roles.matchOnFoot, dashed: false }
    case RouteMatchFlagKind.WRONG_WAY:
      return { color: palette.roles.matchWrongWay, dashed: false }
    case RouteMatchFlagKind.OFF_NETWORK:
      return { color: palette.roles.trackMuted, dashed: true }
    case RouteMatchFlagKind.DETOUR:
      return { color: palette.roles.trackChanged, dashed: true }
  }
}
