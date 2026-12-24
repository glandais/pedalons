import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, o?: Record<string, unknown>) => (o ? `${key} ${JSON.stringify(o)}` : key),
    i18n: { language: 'fr' },
  }),
}))
const chartProps = vi.hoisted(() => ({ last: null as null | Record<string, unknown> }))
vi.mock('../route/ElevationChart', () => ({
  ElevationChart: (props: Record<string, unknown>) => {
    chartProps.last = props
    return <div data-testid="chart" />
  },
}))

vi.mock('../route/TraceScale', () => ({
  TraceScale: ({ hoveredPointIndex }: { hoveredPointIndex: number }) => (
    <div data-testid="scale">{hoveredPointIndex}</div>
  ),
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))

import { PlannerElevationStrip } from './PlannerElevationStrip'
import type { PlannerMappable } from '@/lib/planner'

const mappable = {
  surface: ['unpaved', 'paved', 'paved'],
  dashed: [false, false, false],
} as unknown as PlannerMappable
const stats = { paved: 600, unpaved: 300, unknown: 100, offNetwork: 0, total: 1000 }

function strip(extra: Partial<Parameters<typeof PlannerElevationStrip>[0]> = {}) {
  return render(
    <MantineProvider>
      <PlannerElevationStrip
        mappable={mappable}
        hoveredIndex={-1}
        onHoverIndex={() => {}}
        height={100}
        surfaceStats={stats}
        {...extra}
      />
    </MantineProvider>
  )
}

describe('PlannerElevationStrip surface mode', () => {
  afterEach(cleanup)

  it('offers the grade / surface switch and reports the choice', () => {
    const onColorByChange = vi.fn()
    strip({ colorBy: 'grade', onColorByChange })
    expect(screen.queryByTestId('planner-surface-legend')).toBeNull()
    fireEvent.click(screen.getByText('planner.colorBy.surface'))
    expect(onColorByChange).toHaveBeenCalledWith('surface')
  })

  it('shows the legend and the summary in surface mode, and colours the chart by surface', () => {
    strip({ colorBy: 'surface', onColorByChange: () => {} })
    expect(screen.getByTestId('planner-surface-legend')).toBeTruthy()
    for (const k of ['paved', 'unpaved', 'unknown']) {
      expect(screen.getByText(`planner.surface.${k}`)).toBeTruthy()
    }
    // Only what the route is made of, and all but asphalt dashed as on the map (WEB-285, WEB-403)
    expect(screen.queryByText('planner.surface.offNetwork')).toBeNull()
    const dashes = [...document.querySelectorAll<HTMLElement>('[data-trace-swatch]')]
    expect(dashes.map((s) => s.dataset.dashed)).toEqual([undefined, 'true', 'true'])
    expect(screen.queryByTestId('scale')).toBeNull()
    expect(screen.getByTestId('planner-surface-summary').textContent).toContain(
      '{"unpaved":30,"unknown":10}'
    )
    expect(chartProps.last?.colorBy).toBe('surface')
    const surfaceAt = chartProps.last?.surfaceAt as (i: number) => string
    expect(surfaceAt(0)).not.toBe(surfaceAt(1))
  })

  it('puts the scale of the grade above the profile, following the hovered point (WEB-285)', () => {
    strip({ colorBy: 'grade', onColorByChange: () => {}, hoveredIndex: 2 })
    expect(screen.getByTestId('scale').textContent).toBe('2')
    cleanup()
    strip({ colorBy: 'grade', onColorByChange: () => {}, mappable: null })
    expect(screen.queryByTestId('scale')).toBeNull()
  })

  it('has no switch when nobody listens to it', () => {
    strip({})
    expect(screen.queryByTestId('planner-color-by')).toBeNull()
  })
})
