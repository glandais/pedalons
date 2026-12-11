import { useTranslation } from 'react-i18next'
import { Badge } from '@mantine/core'
import type { Practice } from '@/api/dto'
import { BADGE_VARIANTS, PRACTICE_COLORS } from '@/lib/badgeColors.generated'

/**
 * A group's practice (road, gravel, MTB), as a badge (docs/LEDGER_*.md WEB-232): in the header of a
 * group of the ride and template forms, and on the detail (group card, chosen group) — never on
 * list cards nor in the agenda. Nothing without a practice.
 */
export function PracticeBadge({
  practice,
  size = 'sm',
}: {
  practice?: Practice | null
  size?: 'xs' | 'sm' | 'md'
}) {
  const { t } = useTranslation()
  if (!practice) return null
  return (
    <Badge
      color={PRACTICE_COLORS[practice]}
      variant={BADGE_VARIANTS.Practice}
      size={size}
      style={{ flexShrink: 0 }}
      data-testid="practice-badge"
      data-practice={practice}
    >
      {t(`practice.${practice}`)}
    </Badge>
  )
}
