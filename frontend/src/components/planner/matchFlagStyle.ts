import { RouteMatchFlagKind } from '@/api/dto'
import type { MapTonePalette } from '@/lib/mapColors.generated'
import { tRegister, type TranslationKey } from '@/lib/i18nUtils'

/** The kinds of stretch the engine flags, in the order the summary tells them (the gravest first). */
export const MATCH_FLAG_KINDS: readonly RouteMatchFlagKind[] = [
  RouteMatchFlagKind.ON_FOOT,
  RouteMatchFlagKind.WRONG_WAY,
  RouteMatchFlagKind.OFF_NETWORK,
  RouteMatchFlagKind.DETOUR,
]

/**
 * How a flagged stretch is drawn over the trace (docs/LEDGER_*.md WEB-350), from the palette of the
 * basemap on screen and nothing else: the roles `end` (the ride's end, red) for a stretch on foot,
 * `trackChanged` (the portion a retouch changed) for what the engine changed or could not make
 * legal, `trackMuted` (what was not retained) for what it left as drawn. The two that share a colour
 * differ by their dash: a way round is dashed, a way against the traffic is solid.
 */
export function matchFlagStyle(
  palette: MapTonePalette,
  kind: RouteMatchFlagKind
): { color: string; dashed: boolean } {
  switch (kind) {
    case RouteMatchFlagKind.ON_FOOT:
      return { color: palette.roles.end, dashed: false }
    case RouteMatchFlagKind.WRONG_WAY:
      return { color: palette.roles.trackChanged, dashed: false }
    case RouteMatchFlagKind.OFF_NETWORK:
      return { color: palette.roles.trackMuted, dashed: true }
    case RouteMatchFlagKind.DETOUR:
      return { color: palette.roles.trackChanged, dashed: true }
  }
}

/** What each kind says in the summary: a plural key, `{{count}}` the number of stretches. */
export const MATCH_FLAG_LABEL_KEYS: Record<RouteMatchFlagKind, TranslationKey> = {
  ON_FOOT: tRegister('planner.match.flag.ON_FOOT'),
  WRONG_WAY: tRegister('planner.match.flag.WRONG_WAY'),
  OFF_NETWORK: tRegister('planner.match.flag.OFF_NETWORK'),
  DETOUR: tRegister('planner.match.flag.DETOUR'),
}
