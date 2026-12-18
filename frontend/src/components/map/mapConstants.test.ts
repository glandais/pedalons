import { describe, expect, it } from 'vitest'
import { teamRouteFiltersSchema } from '@/hooks/filters/routeFilters'
import { teamRoutesHeatTilesUrl, teamRoutesTilesUrl, toRouteTileFilters } from './mapConstants'

describe('teamRoutesHeatTilesUrl (API-216)', () => {
  it('points at the heat tile of the team, the placeholders left to MapLibre', () => {
    expect(teamRoutesHeatTilesUrl('les vagabonds')).toBe(
      `${window.location.origin}/api/teams/les%20vagabonds/routes/tiles/heat/{z}/{x}/{y}.mvt`
    )
  })

  it('carries the very filters of the ordinary tile, tags included, never the sort nor the page', () => {
    const filters = toRouteTileFilters(
      teamRouteFiltersSchema.parse({
        search: 'col',
        surfaceType: 'GRAVEL',
        tags: 'abc,def',
        minDistance: '50000',
        page: '3',
        sortBy: 'NAME',
      })
    )
    const query = (url: string) => new URL(url).search
    const heat = query(teamRoutesHeatTilesUrl('t', filters))
    expect(heat).toBe(query(teamRoutesTilesUrl('t', filters)))
    const params = new URLSearchParams(heat)
    expect(params.getAll('tags')).toEqual(['abc', 'def'])
    expect(params.get('search')).toBe('col')
    expect([...params.keys()]).not.toContain('page')
    expect([...params.keys()]).not.toContain('sortBy')
  })
})
