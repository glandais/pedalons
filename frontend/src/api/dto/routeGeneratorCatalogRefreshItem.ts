import type { Outcome } from './outcome.ts'
import type { RouteGeneratorType } from './routeGeneratorType.ts'

/**
 * One team of the catalog pass
 */
export interface RouteGeneratorCatalogRefreshItem {
  /** ID of the team */
  teamId: string
  /** Slug of the team */
  teamSlug: string
  /** PLANNED in a dry run; NO_START when the team has neither a default start place nor a location */
  outcome: Outcome
  /** The ride types prepared */
  types: RouteGeneratorType[]
  /** Cells planned: types x distance bands x 8 bearings */
  cells: number
}
