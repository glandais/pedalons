import { useTranslation } from 'react-i18next'
import type { ClimbDto } from '@/api/dto'
import { climbLabel } from '@/lib/climbName'

/** `(climb, number) => name` in the reader's language, « Climb 3 » when unnamed (WEB-367). */
export function useClimbLabel() {
  const { t, i18n } = useTranslation()
  return (climb: Pick<ClimbDto, 'name' | 'namePlace' | 'nameKind'>, number: number) =>
    climbLabel(climb, number, t, i18n?.resolvedLanguage ?? i18n?.language ?? 'fr')
}
