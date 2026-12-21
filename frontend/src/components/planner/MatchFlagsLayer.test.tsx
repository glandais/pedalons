import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { matchFlagStyle } from './matchFlagStyle'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import type { MatchFlag } from '@/lib/plannerMatch'

const seen = vi.hoisted(() => ({
  sources: [] as Record<string, unknown>[],
  layers: [] as Record<string, unknown>[],
  dark: false,
}))
vi.mock('react-map-gl/maplibre', () => ({
  Source: (props: Record<string, unknown>) => {
    seen.sources.push(props)
    return <>{props.children as never}</>
  },
  Layer: (props: Record<string, unknown>) => {
    seen.layers.push(props)
    return null
  },
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: seen.dark }) }))

import { MatchFlagsLayer } from './MatchFlagsLayer'

afterEach(() => {
  cleanup()
  seen.sources.length = 0
  seen.layers.length = 0
  seen.dark = false
})

const flags: MatchFlag[] = [
  {
    kind: 'WRONG_WAY',
    line: [
      [5, 45],
      [5.001, 45],
    ],
    lengthM: 80,
  },
  {
    kind: 'DETOUR',
    line: [
      [5.01, 45],
      [5.011, 45],
    ],
    lengthM: 300,
    addedM: 120,
  },
]

describe('MatchFlagsLayer (WEB-350)', () => {
  it('draws each flagged stretch with its own geometry, on a casing', () => {
    render(<MatchFlagsLayer flags={flags} />)
    const data = seen.sources[0].data as GeoJSON.FeatureCollection
    expect(data.features.map((f) => f.properties?.kind)).toEqual(['WRONG_WAY', 'DETOUR'])
    expect(data.features[1].geometry).toEqual({
      type: 'LineString',
      coordinates: flags[1].line,
    })
    const ids = seen.layers.map((l) => l.id)
    expect(ids).toContain('match-flags-line-casing')
    expect(ids).toContain('match-flags-line')
  })

  it.each([
    ['light', false],
    ['dark', true],
  ] as const)('takes its colours from the palette of the %s basemap', (tone, dark) => {
    seen.dark = dark
    render(<MatchFlagsLayer flags={flags} />)
    const trace = seen.layers.find((l) => l.id === 'match-flags-line')!
    const paint = trace.paint as Record<string, unknown>
    const colors = (paint['line-color'] as unknown[]).filter((x) => typeof x === 'string')
    const palette = MAP_PALETTE[tone]
    expect(colors).toContain(palette.roles.matchOneWay)
    expect(colors).toContain(palette.roles.trackChanged)
    expect(colors).toContain(palette.roles.trackMuted)
    const casing = seen.layers.find((l) => l.id === 'match-flags-line-casing')!
    expect((casing.paint as Record<string, unknown>)['line-color']).toBe(palette.casing)
  })

  it('stays mounted without a stretch, empty, to keep its place under the arrows', () => {
    render(<MatchFlagsLayer flags={[]} />)
    expect(seen.sources).toHaveLength(1)
    expect((seen.sources[0].data as GeoJSON.FeatureCollection).features).toEqual([])
    expect(seen.layers.map((l) => l.id)).toContain('match-flags-line')
  })

  it('tells a stretch on foot from one against the traffic by the dash, never by a slope colour', () => {
    for (const tone of ['light', 'dark'] as const) {
      const palette = MAP_PALETTE[tone]
      const foot = matchFlagStyle(palette, 'ON_FOOT' as never)
      const wrong = matchFlagStyle(palette, 'WRONG_WAY' as never)
      expect([foot.dashed, wrong.dashed]).toEqual([true, false])
      // The descents of the slope colouring are painted with the surface's teal
      expect(Object.values(palette.surface)).not.toContain(wrong.color)
    }
  })
})
