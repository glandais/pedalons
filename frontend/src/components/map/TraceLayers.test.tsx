import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MAP_PALETTE, MAP_STROKE } from '@/lib/mapColors.generated'

const seen = vi.hoisted(() => ({ layers: [] as Record<string, unknown>[], dark: false }))

vi.mock('react-map-gl/maplibre', () => ({
  Layer: (props: Record<string, unknown>) => {
    seen.layers.push(props)
    return null
  },
}))
vi.mock('@/hooks/useMapStyle', () => ({
  useMapStyle: () => ({ darkBasemap: seen.dark }),
}))

import {
  casingPaint,
  dashGapPaint,
  HEAT_SORT_KEY,
  heatColor,
  TraceLayers,
  tracePaint,
} from './TraceLayers'
import { TraceSwatch } from './TraceSwatch'

afterEach(() => {
  cleanup()
  seen.layers.length = 0
  seen.dark = false
})

describe('casingPaint / tracePaint', () => {
  it('draws the casing solid, the trace width plus the casing each side', () => {
    expect(casingPaint('#ffffff', { stroke: 'track' })).toEqual({
      'line-color': '#ffffff',
      'line-width': 10,
      'line-opacity': 1,
    })
  })

  it('draws the trace opaque with the width of its stroke', () => {
    expect(tracePaint('#3b5bdb', { stroke: 'track' })).toEqual({
      'line-color': '#3b5bdb',
      'line-width': 6,
      'line-opacity': 1,
    })
  })

  it('uses the selected geometry when asked', () => {
    expect(tracePaint('#000', { stroke: 'track', selected: true })['line-width']).toBe(8)
    expect(casingPaint('#fff', { stroke: 'track', selected: true })['line-width']).toBe(12)
  })

  it('dashes with the stroke dash, or the muted one', () => {
    expect(tracePaint('#000', { stroke: 'trackMuted', dashed: true })['line-dasharray']).toEqual(
      MAP_STROKE.trackMuted.dash
    )
    expect(tracePaint('#000', { stroke: 'track', dashed: true })['line-dasharray']).toEqual([
      2, 1.5,
    ])
    expect(tracePaint('#000', { stroke: 'track' })).not.toHaveProperty('line-dasharray')
  })

  it('paints the gaps of the dash with the casing, at the width of the trace (WEB-298)', () => {
    const { 'line-width': width, 'line-dasharray': dash } = dashGapPaint('#fff', {
      stroke: 'track',
    })
    expect(width).toBe(6)
    const [drawn, gap] = MAP_STROKE.trackMuted.dash
    expect(dash).toEqual([gap, drawn])
  })

  it('widens with the zoom on the map of every route', () => {
    expect(tracePaint('#000', { stroke: 'mass' })['line-width']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      6,
      1,
      10,
      2.5,
      14,
      4,
    ])
    expect(casingPaint('#fff', { stroke: 'mass' })['line-width']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      6,
      3,
      10,
      4.5,
      14,
      6,
    ])
  })

  it('widens the heat map with the zoom and, at each zoom, with the rides (API-216)', () => {
    const width = tracePaint('#000', { stroke: 'heat' })['line-width'] as unknown[]
    expect(width.slice(0, 4)).toEqual(['interpolate', ['linear'], ['zoom'], 6])
    // The zoom is the outermost input, as MapLibre demands; one even step per stop of the ramp.
    expect(width[4]).toEqual([
      'interpolate',
      ['linear'],
      ['get', 'rides'],
      ...[1, 1, 2, 1.375, 5, 1.75, 10, 2.125, 20, 2.5],
    ])
    const casing = casingPaint('#fff', { stroke: 'heat' })['line-width'] as unknown[]
    expect((casing[4] as unknown[]).slice(3, 5)).toEqual([1, 3])
  })

  it('colours the heat map from the stops of the tone', () => {
    expect(
      heatColor([
        { rides: 1, color: '#111111' },
        { rides: 5, color: '#222222' },
      ])
    ).toEqual(['interpolate', ['linear'], ['get', 'rides'], 1, '#111111', 5, '#222222'])
  })

  it('switches the fades off on request', () => {
    const paint = tracePaint('#000', { stroke: 'track', noTransition: true })
    expect(paint['line-width-transition']).toEqual({ duration: 0 })
    expect(paint['line-opacity-transition']).toEqual({ duration: 0 })
  })
})

describe('TraceLayers', () => {
  const byId = (id: string) => seen.layers.find((l) => l.id === id)

  it('puts the casing under the trace and keeps the trace id', () => {
    render(<TraceLayers id="route-line" stroke="track" color="#3b5bdb" />)
    expect(seen.layers.map((l) => l.id)).toEqual(['route-line-casing', 'route-line'])
    expect((byId('route-line-casing')!.paint as Record<string, unknown>)['line-color']).toBe(
      MAP_PALETTE.light.casing
    )
    expect(byId('route-line')?.layout).toMatchObject({ 'line-cap': 'round', 'line-join': 'round' })
  })

  it('takes the casing of a dark basemap', () => {
    seen.dark = true
    render(<TraceLayers id="t" stroke="track" color="#ffd43b" />)
    expect((byId('t-casing')!.paint as Record<string, unknown>)['line-color']).toBe(
      MAP_PALETTE.dark.casing
    )
  })

  it('dashes the whole trace with a butt cap, the casing staying plain', () => {
    render(<TraceLayers id="t" stroke="trackMuted" color="#5c5f66" dashed />)
    expect(byId('t')?.layout).toMatchObject({ 'line-cap': 'butt' })
    expect(byId('t')?.paint).toHaveProperty('line-dasharray')
    expect(byId('t-casing')?.paint).not.toHaveProperty('line-dasharray')
  })

  it('gives the features a filter dashes a dash of their own (WEB-403)', () => {
    render(
      <TraceLayers id="t" stroke="track" color="#000" dashed={['has', 'x']} dash={[1.4, 0.6]} />
    )
    expect(byId('t-dashed')?.paint).toMatchObject({ 'line-dasharray': [1.4, 0.6] })
    expect(byId('t')?.paint).not.toHaveProperty('line-dasharray')
  })

  it('dashes by default a stroke that has a dash of its own, unless dashed is false', () => {
    render(<TraceLayers id="g" stroke="trackGhost" color="#999" />)
    expect((byId('g')!.paint as Record<string, unknown>)['line-dasharray']).toEqual([
      ...MAP_STROKE.trackGhost.dash,
    ])
    expect(byId('g')?.layout).toMatchObject({ 'line-cap': 'butt' })
    render(<TraceLayers id="s" stroke="trackGhost" color="#999" dashed={false} />)
    expect(byId('s')?.paint).not.toHaveProperty('line-dasharray')
  })

  it('orders the features of both layers by the sort key, and passes none without it', () => {
    render(<TraceLayers id="h" stroke="heat" color="#e03131" sortKey={HEAT_SORT_KEY} />)
    expect(byId('h')?.layout).toHaveProperty('line-sort-key', ['get', 'rides'])
    expect(byId('h-casing')?.layout).toHaveProperty('line-sort-key', ['get', 'rides'])
    render(<TraceLayers id="t" stroke="track" color="#3b5bdb" />)
    expect(byId('t')?.layout).not.toHaveProperty('line-sort-key')
  })

  it('never passes an undefined filter or visibility to the map (MapLibre refuses the layer)', () => {
    render(<TraceLayers id="t" stroke="track" color="#3b5bdb" />)
    for (const l of seen.layers) {
      expect(l).not.toHaveProperty('filter')
      expect(l.layout).not.toHaveProperty('visibility')
    }
  })

  it('hands every layer the source its parent <Source> clones it with', () => {
    // A <Source> sets `source` on its direct children only: the nested layers get it from here, or
    // MapLibre refuses them ("missing required property source") and no trace is drawn.
    render(
      <TraceLayers id="t" stroke="track" color="#3b5bdb" dashed={['==', 1, 1]} source="route" />
    )
    expect(seen.layers).toHaveLength(3)
    for (const l of seen.layers) expect(l.source).toBe('route')
  })

  it('inserts every layer under beforeId, and passes none without it', () => {
    render(
      <TraceLayers
        id="h"
        stroke="climb"
        color="#495057"
        dashed={['has', 'x']}
        beforeId="route-line-casing"
      />
    )
    expect(seen.layers).toHaveLength(3)
    for (const l of seen.layers) expect(l.beforeId).toBe('route-line-casing')
    seen.layers.length = 0
    render(<TraceLayers id="t" stroke="track" color="#3b5bdb" />)
    for (const l of seen.layers) expect(l).not.toHaveProperty('beforeId')
  })

  it('adds a dashed layer for the features a filter matches, and takes them off the plain one', () => {
    const unknown = ['==', ['get', 'surface'], 'UNKNOWN']
    render(
      <TraceLayers
        id="t"
        stroke="track"
        color={['get', 'color']}
        filter={['has', 'color']}
        dashed={unknown as never}
        sourceLayer="routes"
        visibility="none"
      />
    )
    expect(seen.layers.map((l) => l.id)).toEqual(['t-casing', 't', 't-dashed'])
    expect(byId('t')?.filter).toEqual(['all', ['has', 'color'], ['!', unknown]])
    expect(byId('t-dashed')?.filter).toEqual(['all', ['has', 'color'], unknown])
    expect(byId('t-dashed')?.layout).toMatchObject({ 'line-cap': 'butt', visibility: 'none' })
    for (const l of seen.layers) expect(l['source-layer']).toBe('routes')
  })
})

describe('TraceSwatch', () => {
  it('is edged with the casing of the tone', () => {
    render(
      <MantineProvider>
        <TraceSwatch color="#ffd43b" variant="bar" />
      </MantineProvider>
    )
    const el = document.querySelector('[data-trace-swatch="bar"]') as HTMLElement
    expect(el.style.background).toContain('rgb(255, 212, 59)')
    expect(el.style.border).toContain('1.5px solid')
    expect(screen.queryByText('x')).toBeNull()
  })

  it('shows the casing in the gaps of a dashed one', () => {
    render(
      <MantineProvider>
        <TraceSwatch color="#5c5f66" dashed />
      </MantineProvider>
    )
    const el = document.querySelector('[data-trace-swatch="dot"]') as HTMLElement
    expect(el.dataset.dashed).toBe('true')
    expect(el.style.background).toContain('repeating-linear-gradient')
  })
})
