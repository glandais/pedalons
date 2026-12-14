import type { TeamPlaceDto } from './teamPlaceDto.ts'

/**
 * Paginated place list response
 */
export interface PlaceListResponse {
  /** List of places */
  places: TeamPlaceDto[]
  /** Total number of places */
  total: number
  /** Current page number */
  page: number
  /** Page size */
  size: number
}
