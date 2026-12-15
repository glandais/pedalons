import { z } from 'zod'
import { COMMON_ALIAS, pageField, sizeField } from './common'

/** One page of a programme: 26 rides, the most one programme creates at once (WEB-254). */
export const RIDE_PROGRAM_PAGE_SIZE = 26

/**
 * The programme page's address: `?template=<slug>` (the same in both languages, like every list
 * filter) and the page of its rides, `?p=`.
 */
export const rideProgramFiltersSchema = z.object({
  template: z
    .string()
    .max(250)
    .optional()
    .catch(undefined),
  page: pageField,
  size: sizeField(RIDE_PROGRAM_PAGE_SIZE),
})

export const rideProgramFiltersAlias = { page: COMMON_ALIAS.page } as const
