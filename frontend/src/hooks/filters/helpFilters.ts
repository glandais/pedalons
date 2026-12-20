import { z } from 'zod'
import { COMMON_ALIAS, searchField } from './common'

/**
 * The help centre's search (docs/LEDGER_*.md WEB-370): `?q=` is all there is to its state. No
 * route prefetch reads it: the help holds no API data, and the results come from the texts.
 */
export const helpFiltersSchema = z.object({
  search: searchField,
})

export const helpFiltersAlias = { search: COMMON_ALIAS.search } as const

export const helpFilterOptions = { schema: helpFiltersSchema, alias: helpFiltersAlias } as const
