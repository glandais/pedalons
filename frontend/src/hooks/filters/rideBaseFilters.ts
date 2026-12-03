import { z } from 'zod'
import { COMMON_ALIAS, pageField } from './common'

/** The page of the recent rides on the « Sur quelle base » screen: `?p=` (docs/LEDGER_*.md WEB-270). */
export const rideBaseFiltersSchema = z.object({
  page: pageField,
})

export const rideBaseFiltersAlias = COMMON_ALIAS
