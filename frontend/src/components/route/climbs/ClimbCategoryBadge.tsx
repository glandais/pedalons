import { useTranslation } from 'react-i18next'
import type { ClimbDto } from '@/api/dto'
import { Badge, type MantineSize } from '@mantine/core'
import { BADGE_VARIANTS, CLIMB_CATEGORY_COLORS } from '@/lib/badgeColors.generated'

type ClimbCategory = NonNullable<ClimbDto['category']>

interface ClimbCategoryBadgeProps {
  category: ClimbCategory
  /** « Cat. 1 » rather than « Catégorie 1 »: a list row's. */
  short?: boolean
  size?: MantineSize
}

/** A climb's category, on the business colour code (ledger WEB-339, WEB-340). */
export function ClimbCategoryBadge({
  category,
  short = false,
  size = 'sm',
}: ClimbCategoryBadgeProps) {
  const { t } = useTranslation()
  return (
    <Badge
      color={CLIMB_CATEGORY_COLORS[category]}
      variant={BADGE_VARIANTS.ClimbCategory}
      size={size}
    >
      {short
        ? t(`routes.climbCategoryShort.${category satisfies ClimbCategory}`)
        : t(`routes.climbCategory.${category satisfies ClimbCategory}`)}
    </Badge>
  )
}
