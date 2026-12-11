import { z } from 'zod'
import { COMMON_ALIAS, pageField } from './common'

/**
 * The « Sur quelle base » screen (docs/LEDGER_*.md WEB-270): the base picked (`?base=`,
 * `template:<slug>`, `ride:<slug>` or `blank`; absent, the default one) and the page of the recent
 * rides (`?p=`).
 */
export const rideBaseFiltersSchema = z.object({
  base: z
    .string()
    .regex(/^(?:blank|(?:template|ride):[^:]+)$/)
    .optional()
    .catch(undefined),
  page: pageField,
})

export const rideBaseFiltersAlias = COMMON_ALIAS
