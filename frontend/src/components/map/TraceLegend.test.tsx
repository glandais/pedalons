import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { TrackSurface, TrackSurfaceState, type TrackDto } from '@/api/dto'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import type { TraceLegendContent } from '@/lib/traceLegend'
import { okWeather, plain, weatherLeg } from '@/test/weatherFixtures'

const basemap = vi.hoisted(() => ({ dark: false }))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: basemap.dark }) }))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { TraceScale } from '@/components/route/TraceScale'
import { TraceLegend } from './TraceLegend'

afterEach(() => {
  cleanup()
  basemap.dark = false
})

/** `#rrggbb` as jsdom writes it back. */
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

function legend(content: TraceLegendContent) {
  render(
    <MantineProvider>
      <TraceLegend content={content} />
    </MantineProvider>
  )
  return plain(screen.getByTestId('trace-legend').textContent)
}

describe('TraceLegend (WEB-282)', () => {
  it('gives the grade its ramp and its stops', () => {
    expect(legend({ mode: 'grade' })).toBe('Pente≤ −304812≥ 18 %')
  })

  it('explains the equivalent grade on the same ramp, with the credit', () => {
    const text = legend({
      mode: 'difficulty',
      leg: weatherLeg(undefined),
      attribution: okWeather.attribution,
    })
    expect(text).toContain('Comme une pente de≤ −304812≥ 18 %')
    expect(text).toContain('La pente et le vent ensemble')
    expect(text).toContain('Prévisions Open-Meteo.com')
    expect(text).not.toContain('Vent inconnu')
  })

  it('names the neutral colour only where some wind is unknown', () => {
    expect(legend({ mode: 'wind', leg: weatherLeg(undefined), unknownWind: true })).toContain(
      'Vent inconnu'
    )
  })

  it('lists the surface classes present, the unknown one dashed, without a share', () => {
    basemap.dark = true
    const tracks = [
      {
        line: { type: 'LineString', coordinates: [] },
        climbs: [],
        surfaceState: TrackSurfaceState.READY,
        surfaces: [
          { from: 0, to: 600, surface: TrackSurface.PAVED },
          { from: 600, to: 1000, surface: TrackSurface.UNKNOWN },
        ],
      } as TrackDto,
    ]
    expect(legend({ mode: 'surface', tracks })).toBe(
      'RevêtementAsphalteInconnu© contributeurs OpenStreetMap'
    )
    const swatches = document.querySelectorAll<HTMLElement>('[data-trace-swatch]')
    expect([...swatches].map((s) => s.dataset.dashed)).toEqual([undefined, 'true'])
    // The basemap's tone, whatever the theme: a dark one here under the light theme
    expect(swatches[0].style.background).toBe(rgb(MAP_PALETTE.dark.surface.PAVED))
  })

  describe('default speed', () => {
    it('speaks of the group by default', () => {
      expect(legend({ mode: 'wind', leg: weatherLeg(undefined) })).toMatch(/groupe/)
    })

    it('speaks of the track for a GPX preview, without the word group', () => {
      const text = legend({ mode: 'wind', leg: weatherLeg(undefined), subject: 'track' })
      expect(text).toMatch(/vitesse par défaut/)
      expect(text).not.toMatch(/groupe/)
    })

    it('says nothing about the speed once it was given', () => {
      const leg = weatherLeg(undefined, { speedIsDefault: false, averageSpeed: 30 })
      expect(legend({ mode: 'wind', leg, subject: 'track' })).not.toMatch(/par défaut/)
    })
  })
})

describe('TraceScale (WEB-282)', () => {
  // A steady 5 %: 50 m up every kilometre
  const tracks = [
    {
      line: {
        type: 'LineString',
        coordinates: Array.from({ length: 5 }, (_, i) => [5, 45 + i * 0.009, i * 50, i * 1000]),
      },
      climbs: [],
    } as unknown as TrackDto,
  ]

  function scale(content: TraceLegendContent, hoveredPointIndex: number) {
    render(
      <MantineProvider>
        <TraceScale content={content} tracks={tracks} hoveredPointIndex={hoveredPointIndex} />
      </MantineProvider>
    )
  }

  it('puts its cursor at the hovered point’s grade, and none without a hovered point', () => {
    scale({ mode: 'grade' }, 2)
    const cursor = screen.getByTestId('trace-ramp-cursor')
    expect(parseFloat(cursor.style.left)).toBeCloseTo((8 / 21) * 100, 1)
    cleanup()
    scale({ mode: 'grade' }, -1)
    expect(screen.getByTestId('trace-scale')).toBeTruthy()
    expect(screen.queryByTestId('trace-ramp-cursor')).toBeNull()
  })

  it('is absent in the surface mode', () => {
    scale({ mode: 'surface', tracks }, 2)
    expect(screen.queryByTestId('trace-scale')).toBeNull()
  })
})
