import { describe, expect, it } from 'vitest'
import { Practice, RouteSortBy, SortDirection, SurfaceType, WindDirection } from '@/api/dto'
import type { RoutePickerContext } from '@/lib/routePickerContext'
import {
  PICKER_DEFAULT_RADIUS_M,
  activePresets,
  hasFilters,
  liftAll,
  liftPreset,
  pickerListParams,
  pickerPresets,
} from './routePickerFilters'

const ctx = (over: Partial<RoutePickerContext> = {}): RoutePickerContext => ({
  subject: { kind: 'ride' },
  canSortByLastUsed: false,
  ...over,
})
const full = ctx({
  start: { lat: 45, lng: 5 },
  practice: Practice.GRAVEL,
  wind: WindDirection.WEST,
  canSortByLastUsed: true,
})

describe('pickerPresets', () => {
  it('is empty without a context', () => {
    expect(pickerPresets(undefined)).toEqual({
      search: '',
      surfaces: [],
      sortDir: SortDirection.DESC,
    })
  })

  it('presets from the context', () => {
    expect(pickerPresets(full)).toEqual({
      search: '',
      surfaces: [SurfaceType.GRAVEL, SurfaceType.MIXED],
      wind: WindDirection.WEST,
      radiusM: PICKER_DEFAULT_RADIUS_M,
      sortBy: RouteSortBy.LAST_USED,
      sortDir: SortDirection.DESC,
    })
  })

  it('presets nothing from an empty context', () => {
    const p = pickerPresets(ctx())
    expect(p.radiusM).toBeUndefined()
    expect(p.surfaces).toEqual([])
    expect(p.wind).toBeUndefined()
    expect(p.sortBy).toBeUndefined()
  })
})

describe('presets lifting', () => {
  it('lists active presets in order', () => {
    expect(activePresets(pickerPresets(full), full)).toEqual(['near', 'surface', 'wind'])
    expect(activePresets({ ...pickerPresets(full), radiusM: 5000 }, ctx())).toEqual([
      'surface',
      'wind',
    ])
  })

  it('lifts one preset', () => {
    const f = pickerPresets(full)
    expect(liftPreset(f, 'near').radiusM).toBeUndefined()
    expect(liftPreset(f, 'surface').surfaces).toEqual([])
    expect(liftPreset(f, 'wind').wind).toBeUndefined()
  })

  it('lifts all but the sort', () => {
    const lifted = liftAll({ ...pickerPresets(full), search: 'x', minDistance: 1 })
    expect(lifted).toEqual({
      search: '',
      surfaces: [],
      sortBy: RouteSortBy.LAST_USED,
      sortDir: SortDirection.DESC,
    })
    expect(hasFilters(lifted)).toBe(false)
  })

  it('hasFilters sees each filter', () => {
    const base = pickerPresets(undefined)
    expect(hasFilters(base)).toBe(false)
    expect(hasFilters({ ...base, search: 'a' })).toBe(true)
    expect(hasFilters({ ...base, maxDistance: 5 })).toBe(true)
    expect(hasFilters({ ...base, radiusM: 5000 })).toBe(true)
  })
})

describe('pickerListParams', () => {
  it('is the historical request without a context', () => {
    const params = pickerListParams(pickerPresets(undefined), undefined, 0)
    expect(JSON.stringify(params)).toBe('{"page":0,"size":20,"excludeDeleted":true}')
    expect(Object.keys(params).sort()).toEqual(['excludeDeleted', 'page', 'search', 'size'])
    expect(pickerListParams({ ...pickerPresets(undefined), search: 'a' }, undefined, 2)).toEqual({
      page: 2,
      size: 20,
      search: 'a',
      excludeDeleted: true,
    })
  })

  it('sends the presets with a context, no undefined keys', () => {
    const params = pickerListParams(pickerPresets(full), full, 1)
    expect(params).toEqual({
      page: 1,
      size: 20,
      excludeDeleted: true,
      view: 'COMPACT',
      surfaceType: ['GRAVEL', 'MIXED'],
      windDirection: 'WEST',
      nearLat: 45,
      nearLon: 5,
      nearRadius: 15000,
      nearType: 'START',
      sortBy: 'LAST_USED',
      sortDir: 'DESC',
    })
    expect(Object.values(params)).not.toContain(undefined)
  })

  it('never sends LAST_USED without the right', () => {
    const c = ctx({ practice: Practice.ROAD })
    const params = pickerListParams({ ...pickerPresets(c), sortBy: RouteSortBy.LAST_USED }, c, 0)
    expect('sortBy' in params).toBe(false)
    expect('sortDir' in params).toBe(false)
  })

  it('omits proximity once lifted', () => {
    const params = pickerListParams(liftPreset(pickerPresets(full), 'near'), full, 0)
    expect('nearRadius' in params).toBe(false)
  })
})
