/**
 * Which teams to prepare the route generator's catalog for now: the nightly pass, by hand
 */
export interface RouteGeneratorCatalogRefreshRequest {
  /** Only this team (default: every served team of every domain) */
  teamId?: string
  /** List the teams and cells, without calling the engine or writing anything */
  dryRun: boolean
}
