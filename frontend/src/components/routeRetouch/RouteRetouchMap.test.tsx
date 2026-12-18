import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RetouchedRouteDto } from '@/api/dto'
import { MAP_PALETTE } from '@/lib/mapColors.generated'

const seen = vi.hoisted(() => ({
  layers: [] as Record<string, unknown>[],
  moved: [] as string[],
  legend: undefined as unknown,
  initialViewState: undefined as unknown,
  fitted: [] as unknown[],
  click: undefined as ((event: unknown) => void) | undefined,
}))

vi.mock('react-map-gl/maplibre', () => ({
  Source: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Layer: (props: Record<string, unknown>) => {
    seen.layers.push(props)
    return null
  },
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('@/hooks/useDefaultMapView', () => ({ useDefaultMapView: () => undefined }))
vi.mock('@/hooks/useResolvedColorScheme', () => ({ useResolvedColorScheme: () => 'light' }))
vi.mock('../map/TraceLegend', () => ({
  TraceLegendControl: ({ content }: { content: unknown }) => {
    seen.legend = content
    return null
  },
}))
interface MapProps {
  children?: React.ReactNode
  onClick?: (event: unknown) => void
  initialViewState?: unknown
}
vi.mock('../map/PedalonsMap', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  return {
    PedalonsMap: forwardRef(({ children, onClick, initialViewState }: MapProps, ref) => {
      seen.click = onClick
      seen.initialViewState = initialViewState
      useImperativeHandle(ref, () => ({
        getMap: () => ({
          getLayer: () => true,
          getLayersOrder: () => [] as string[],
          moveLayer: (id: string) => seen.moved.push(id),
          on: () => undefined,
          off: () => undefined,
        }),
        fitBounds: (bounds: unknown) => seen.fitted.push(bounds),
        getBounds: () => ({ contains: () => true }),
        easeTo: () => undefined,
      }))
      return <div>{children}</div>
    }),
  }
})
vi.mock('../map/MapMarkers', () => ({ StartMarker: () => null, EndMarker: () => null }))
vi.mock('@/lib/polyline', () => ({
  decode2: () => [
    [5, 45],
    [5.1, 45.1],
    [5.2, 45.2],
    [5.3, 45.3],
  ],
}))

import { markPanelDismissed } from '../map/mapPanelState'
import { RouteRetouchMap } from './RouteRetouchMap'

const candidate = (startIndex: number, endIndex: number) =>
  ({
    polyline: 'x',
    bounds: { minLon: 5, minLat: 45, maxLon: 6, maxLat: 46 },
    changed: { startIndex, endIndex },
  }) as unknown as RetouchedRouteDto

const paintOf = (id: string) =>
  seen.layers.find((l) => l.id === id)?.paint as Record<string, unknown>

const ui = (selected: number, hovered: number | null = null) => (
  <MantineProvider>
    <RouteRetouchMap
      original={[
        [5, 45],
        [5.3, 45.3],
      ]}
      candidates={[candidate(1, 2), candidate(1, 2), candidate(1, 2)]}
      selected={selected}
      hovered={hovered}
      placing={false}
      onPick={() => undefined}
      height="400px"
    />
  </MantineProvider>
)

const show = (selected: number, hovered: number | null = null) => render(ui(selected, hovered))

afterEach(() => {
  cleanup()
  seen.layers.length = 0
  seen.moved = []
  seen.fitted = []
})

describe('RouteRetouchMap (BRAND-12)', () => {
  it('draws the original and the other proposals muted, the kept one in the track colour', () => {
    show(1)
    const { trackMuted, track } = MAP_PALETTE.light.roles
    expect(paintOf('retouch-original-line')['line-color']).toBe(trackMuted)
    expect(paintOf('retouch-line-0')['line-color']).toBe(trackMuted)
    expect(paintOf('retouch-line-1')['line-color']).toBe(track)
    expect(paintOf('retouch-line-0')).toHaveProperty('line-dasharray')
    expect(paintOf('retouch-line-1')).not.toHaveProperty('line-dasharray')
  })

  it('takes the hovered proposal to the track colour as well', () => {
    show(1, 2)
    expect(paintOf('retouch-line-2')['line-color']).toBe(MAP_PALETTE.light.roles.track)
  })

  it('draws the kept proposal over the others and the changed stretch over everything', () => {
    show(0)
    const lines = seen.layers
      .map((l) => String(l.id))
      .filter((id) => id.startsWith('retouch-') && id.includes('line') && !id.endsWith('casing'))
    expect(lines).toEqual([
      'retouch-original-line',
      'retouch-line-1',
      'retouch-line-2',
      'retouch-line-0',
      'retouch-changed-line',
    ])
    expect(paintOf('retouch-changed-line')['line-color']).toBe(MAP_PALETTE.light.roles.trackChanged)
  })

  it('moves the kept or hovered proposal over the others when it changes, the changed stretch last', () => {
    const { rerender } = show(0)
    expect(seen.moved.slice(-2)).toEqual(['retouch-changed-line-casing', 'retouch-changed-line'])
    expect(seen.moved.slice(0, 3)).toEqual([
      'retouch-line-0-casing',
      'retouch-line-0',
      'retouch-arrows-0',
    ])

    seen.moved = []
    rerender(ui(2))
    expect(seen.moved).toEqual([
      'retouch-line-2-casing',
      'retouch-line-2',
      'retouch-arrows-2',
      'retouch-changed-line-casing',
      'retouch-changed-line',
    ])

    seen.moved = []
    rerender(ui(2, 1))
    expect(seen.moved.slice(0, 3)).toEqual([
      'retouch-line-1-casing',
      'retouch-line-1',
      'retouch-arrows-1',
    ])
    expect(seen.moved.slice(-2)).toEqual(['retouch-changed-line-casing', 'retouch-changed-line'])
  })
})

describe('RouteRetouchMap legend (WEB-284)', () => {
  const map = (candidates: RetouchedRouteDto[], onPick = vi.fn()) => (
    <MantineProvider>
      <RouteRetouchMap
        original={[
          [5, 45],
          [5.3, 45.3],
        ]}
        candidates={candidates}
        selected={0}
        hovered={null}
        placing
        onPick={onPick}
        height="400px"
      />
    </MantineProvider>
  )

  it('names what is drawn: the current track alone, then the proposals', () => {
    const { rerender } = render(map([]))
    expect(seen.legend).toEqual({ mode: 'retouch', kept: false, changed: false, others: false })
    rerender(map([candidate(1, 2)]))
    expect(seen.legend).toEqual({ mode: 'retouch', kept: true, changed: true, others: false })
    rerender(map([candidate(1, 2), candidate(1, 2)]))
    expect(seen.legend).toEqual({ mode: 'retouch', kept: true, changed: true, others: true })
  })

  it('does not take the press that closes a panel for a finish', () => {
    vi.useFakeTimers()
    const onPick = vi.fn()
    render(map([], onPick))
    const click = () => seen.click?.({ lngLat: { lat: 45, lng: 5 } })
    markPanelDismissed()
    click()
    expect(onPick).not.toHaveBeenCalled()
    vi.advanceTimersByTime(600)
    click()
    expect(onPick).toHaveBeenCalledWith({ lat: 45, lng: 5 })
    vi.useRealTimers()
  })

  it('shows the tap hint until a finish is placed, not after (WEB-201)', () => {
    const at = (end?: { lat: number; lng: number }) => (
      <MantineProvider>
        <RouteRetouchMap
          original={[
            [5, 45],
            [5.3, 45.3],
          ]}
          candidates={[]}
          selected={0}
          hovered={null}
          end={end}
          endSnapM={500}
          placing
          onPick={() => undefined}
          height="400px"
        />
      </MantineProvider>
    )
    const { rerender, queryByRole } = render(at())
    expect(queryByRole('status')).not.toBeNull()
    rerender(at({ lat: 45.2, lng: 5.2 }))
    expect(queryByRole('status')).toBeNull()
  })

  it('opens on the whole route, then frames the proposals with it (WEB-231)', () => {
    const { rerender } = render(map([]))
    expect(seen.initialViewState).toMatchObject({
      bounds: [
        [5, 45],
        [5.3, 45.3],
      ],
    })
    rerender(map([candidate(1, 2)]))
    expect(seen.fitted.at(-1)).toEqual([
      [5, 45],
      [6, 46],
    ])
  })
})
