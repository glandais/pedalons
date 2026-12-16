import { z } from 'zod'

/**
 * The climb open on a route's page, by its number in the list (1-based): a shared link opens the
 * route on that climb's detail (ledger WEB-339). A number the route has no climb for is the page's to
 * ignore (`useClimbSelection`).
 */
export const climbFiltersSchema = z.object({
  climb: z.coerce.number().int().min(1).optional().catch(undefined),
})

export const climbFiltersAlias = { climb: 'montee' } as const
