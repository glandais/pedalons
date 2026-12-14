import type { GeoJsonPoint } from './geoJsonPoint.ts'

export interface TeamPlaceDto {
  /** Place ID (TSID) */
  id: string
  name: string
  address?: string
  link?: string
  startPlace: boolean
  endPlace: boolean
  geometry?: GeoJsonPoint
  /** Internal notes, organizers and admins only */
  notes?: string
}
