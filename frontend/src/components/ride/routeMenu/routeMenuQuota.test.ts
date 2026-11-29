import { beforeAll, describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type { PlannerQuotaDto } from '@/api/dto'
import { createServerI18n } from '@/i18n'
import { routeMenuQuotaReason } from './routeMenuQuota'

let t: TFunction
beforeAll(async () => {
  t = (await createServerI18n('fr')).t as TFunction
})

const quota = (over: Partial<PlannerQuotaDto> = {}): PlannerQuotaDto =>
  ({ used: 20, limit: 20, resetsOn: '2026-12-01', ...over }) as PlannerQuotaDto

describe('routeMenuQuotaReason', () => {
  it('is undefined while the quota is not spent', () => {
    expect(routeMenuQuotaReason(t, 'fr', quota({ used: 3 }), false)).toBeUndefined()
    expect(routeMenuQuotaReason(t, 'fr', undefined, false)).toBeUndefined()
  })
  it('is undefined for a platform admin', () => {
    expect(routeMenuQuotaReason(t, 'fr', quota(), true)).toBeUndefined()
  })
  it('names the limit and the return month once spent', () => {
    expect(routeMenuQuotaReason(t, 'fr', quota(), false)).toBe(
      "Les 20 tracés du mois de l'équipe sont utilisés. Retour le 1er décembre."
    )
  })
})
