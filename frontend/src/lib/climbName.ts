import type { TFunction } from 'i18next'
import type { ClimbDto } from '@/api/dto'

/**
 * A climb's name in the reader's language (docs/LEDGER_*.md WEB-367). The backend writes the French
 * prefix (« Côte de X », « Montée du X ») in `name`; beside it, `namePlace` and `nameKind` carry
 * the bare place whenever it built that prefix. French shows `name` as it is; any other language
 * words it itself — « Climb to X », for the small and the long climb alike: English has no short
 * word that keeps the difference — and falls back on `name` where the structured fields are
 * missing (a waypoint, a pass, a peak used as is: proper names, never translated). `undefined`
 * when the climb has no name at all.
 */
export function climbName(
  climb: Pick<ClimbDto, 'name' | 'namePlace' | 'nameKind'>,
  t: TFunction,
  language: string
): string | undefined {
  if (language.toLowerCase().startsWith('fr')) return climb.name
  if (climb.namePlace && climb.nameKind) {
    return t('routes.detail.climbs.nameTo', { place: climb.namePlace })
  }
  return climb.name
}

/** The name shown for a climb: its own, else « Climb 3 ». */
export function climbLabel(
  climb: Pick<ClimbDto, 'name' | 'namePlace' | 'nameKind'>,
  number: number,
  t: TFunction,
  language: string
): string {
  return climbName(climb, t, language) ?? t('routes.detail.climbs.unnamed', { number })
}
