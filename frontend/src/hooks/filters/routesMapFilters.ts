import { z } from 'zod'

/** What a team's routes map draws: every route alike, or the ridden ones by how often they were. */
export const ROUTES_MAP_MODES = ['traces', 'heat'] as const

export type RoutesMapMode = (typeof ROUTES_MAP_MODES)[number]

const DEFAULT_ROUTES_MAP_MODE: RoutesMapMode = 'traces'

/**
 * The mode of a team's routes map, in the `?color=` the other maps name theirs with
 * (`mapColorFilters.ts`): `?color=heat`, nothing for the plain traces. Whether the reader may see
 * the heat map is the page's to say (docs/LEDGER_*.md API-216).
 */
export const routesMapModeSchema = z.object({
  mode: z.enum(ROUTES_MAP_MODES).default(DEFAULT_ROUTES_MAP_MODE).catch(DEFAULT_ROUTES_MAP_MODE),
})

export const routesMapModeAlias = { mode: 'color' } as const
