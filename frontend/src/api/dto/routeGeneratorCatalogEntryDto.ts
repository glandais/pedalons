import type { CompassPoint } from './compassPoint.ts'
import type { GeneratedRouteDto } from './generatedRouteDto.ts'

/**
 * One loop of the route generator's catalog: the one prepared for a bearing
 */
export interface RouteGeneratorCatalogEntryDto {
  /** The bearing the loop was asked towards */
  bearing: CompassPoint
  /** The loop */
  route: GeneratedRouteDto
}
