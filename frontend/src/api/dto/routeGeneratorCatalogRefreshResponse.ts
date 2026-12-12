import type { RouteGeneratorCatalogRefreshItem } from './routeGeneratorCatalogRefreshItem.ts'

/**
 * What the catalog pass did, or would do (dry run)
 */
export interface RouteGeneratorCatalogRefreshResponse {
  /** False when nothing started: the catalog or the generator is off or unconfigured, or a pass is already running */
  started: boolean
  /** Identity of the graph the engine serves */
  graphId?: string
  /** One entry per served team (dry run only: a started pass answers 202 with no entries, it runs in the background) */
  items: RouteGeneratorCatalogRefreshItem[]
}
