import type { TFunction } from 'i18next'
import type { PlannerQuotaDto } from '@/api/dto'
import { isPlannerQuotaSpent, resetMonthName } from '@/lib/plannerQuota'

/**
 * Why the entries that spend the team's monthly planner quota are greyed out, or undefined when
 * the quota is not spent (or the reader is exempt).
 */
export function routeMenuQuotaReason(
  t: TFunction,
  language: string,
  quota: PlannerQuotaDto | null | undefined,
  isPlatformAdmin: boolean
): string | undefined {
  if (!isPlannerQuotaSpent(quota, isPlatformAdmin) || quota?.limit == null) return undefined
  return t('rides.routeMenu.quotaSpent', {
    limit: quota.limit,
    month: resetMonthName(quota.resetsOn, language),
  })
}
