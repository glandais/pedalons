import {
  ListViewMode,
  NearType,
  RouteSortBy,
  SortDirection,
  type ListRoutesParams,
  type SurfaceType,
  type WindDirection,
} from '@/api/dto'
import { practiceSurfaces } from '@/lib/practice'
import type { RoutePickerContext } from '@/lib/routePickerContext'

/**
 * The route picker's filters, the presets the ride form gives them and the list request they make
 * (docs/LEDGER_*.md WEB-232, plan `2026-11-29-sortie-choix-du-parcours.md` §4.2 and §9).
 */

/**
 * The proximity preset: routes starting within this distance of the ride's start — on the place
 * itself, by default (docs/LEDGER_*.md WEB-242). « Partout » lifts it.
 */
export const PICKER_DEFAULT_RADIUS_M = 300
export const PICKER_RADIUS_CHOICES_M = [300, 5_000, 15_000, 30_000] as const
export const PICKER_PAGE_SIZE = 20

/** What the ride form presets: the proximity, the practice's surfaces, the departure's wind. */
export type PickerPreset = 'near' | 'surface' | 'wind'

export interface PickerFilters {
  search: string
  /** Meters. */
  minDistance?: number
  maxDistance?: number
  surfaces: SurfaceType[]
  wind?: WindDirection
  /** Meters around the ride's start; only sent with a start in the context. */
  radiusM?: number
  sortBy?: RouteSortBy
  sortDir: SortDirection
}

/** The filters a freshly opened picker starts from. Without a context: none (a trip's overall route). */
export function pickerPresets(context: RoutePickerContext | undefined): PickerFilters {
  const filters: PickerFilters = { search: '', surfaces: [], sortDir: SortDirection.DESC }
  if (!context) return filters
  if (context.start) filters.radiusM = PICKER_DEFAULT_RADIUS_M
  if (context.practice) filters.surfaces = practiceSurfaces(context.practice)
  if (context.wind) filters.wind = context.wind
  // The routes left aside longest first, the never-used ones last (docs/LEDGER_*.md WEB-232).
  if (context.canSortByLastUsed) {
    filters.sortBy = RouteSortBy.LAST_USED
    filters.sortDir = SortDirection.ASC
  }
  return filters
}

/** The presets still in force, in the order of the chips. */
export function activePresets(
  filters: PickerFilters,
  context: RoutePickerContext | undefined
): PickerPreset[] {
  const presets: PickerPreset[] = []
  if (filters.radiusM !== undefined && context?.start) presets.push('near')
  if (filters.surfaces.length > 0) presets.push('surface')
  if (filters.wind) presets.push('wind')
  return presets
}

export function liftPreset(filters: PickerFilters, preset: PickerPreset): PickerFilters {
  switch (preset) {
    case 'near':
      return { ...filters, radiusM: undefined }
    case 'surface':
      return { ...filters, surfaces: [] }
    case 'wind':
      return { ...filters, wind: undefined }
  }
}

/** Every filter off; the sort stays. */
export function liftAll(filters: PickerFilters): PickerFilters {
  return {
    search: '',
    surfaces: [],
    sortDir: filters.sortDir,
    ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
  }
}

export function hasFilters(filters: PickerFilters): boolean {
  return (
    filters.search !== '' ||
    filters.minDistance !== undefined ||
    filters.maxDistance !== undefined ||
    filters.surfaces.length > 0 ||
    filters.wind !== undefined ||
    filters.radiusM !== undefined
  )
}

/**
 * The list request. Without a context it is exactly the picker's historical one (a trip's overall route, whose query
 * key must not change); with one, keys left undefined are not written (the cache key depends on it).
 */
export function pickerListParams(
  filters: PickerFilters,
  context: RoutePickerContext | undefined,
  page: number
): ListRoutesParams {
  // A team administrator's list includes the deleted routes, which a ride or a stage cannot use.
  if (!context) {
    return {
      page,
      size: PICKER_PAGE_SIZE,
      search: filters.search || undefined,
      excludeDeleted: true,
    }
  }
  const params: ListRoutesParams = {
    page,
    size: PICKER_PAGE_SIZE,
    excludeDeleted: true,
    view: ListViewMode.COMPACT,
  }
  if (filters.search) params.search = filters.search
  if (filters.minDistance !== undefined) params.minDistance = filters.minDistance
  if (filters.maxDistance !== undefined) params.maxDistance = filters.maxDistance
  if (filters.surfaces.length > 0) params.surfaceType = filters.surfaces
  if (filters.wind) params.windDirection = filters.wind
  if (filters.radiusM !== undefined && context.start) {
    params.nearLat = context.start.lat
    params.nearLon = context.start.lng
    params.nearRadius = filters.radiusM
    params.nearType = NearType.START
  }
  const sortBy =
    filters.sortBy === RouteSortBy.LAST_USED && !context.canSortByLastUsed
      ? undefined
      : filters.sortBy
  if (sortBy) {
    params.sortBy = sortBy
    params.sortDir = filters.sortDir
  }
  return params
}
