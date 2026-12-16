import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { TrackSurface, TrackSurfaceState, type TrackDto } from '@/api/dto'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import type { TraceLegendContent } from '@/lib/traceLegend'
import { okWeather, plain, weatherLeg } from '@/test/weatherFixtures'

const basemap = vi.hoisted(() => ({ dark: false }))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: basemap.dark }) }))
vi.mock('./MapControl', () => ({
  MapControlGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  MapControlButton: ({
    label,
    active,
    icon: _icon,
    ...props
  }: {
    label: string
    active?: boolean
    icon: React.ReactNode
  }) => <button type="button" {...props} aria-label={label} aria-pressed={active} />,
}))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { TraceScale } from '@/components/route/TraceScale'
import { MapPanelContext, useMapPanelState } from './mapPanelState'
import { TraceLegend, TraceLegendControl, type TraceOption } from './TraceLegend'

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

  it('names the surfaces of a route being drawn, dashed as on the map (WEB-285)', () => {
    const planned = { paved: 600, unpaved: 0, unknown: 100, offNetwork: 50, total: 750 }
    expect(legend({ mode: 'surface', planned })).toMatch(/^RevêtementRevêtuInconnuHors réseau/)
    const samples = [...document.querySelectorAll<HTMLElement>('[data-trace-swatch]')]
    expect(samples.map((s) => s.dataset.dashed)).toEqual([undefined, 'true', 'true'])
  })

  it('names the strokes of a retouch, only those on the map (WEB-284)', () => {
    expect(legend({ mode: 'retouch', kept: false, changed: false, others: false })).toBe(
      'Tracé actuel'
    )
    cleanup()
    expect(legend({ mode: 'retouch', kept: true, changed: false, others: false })).toBe(
      'GardéTracé actuel'
    )
    cleanup()
    expect(legend({ mode: 'retouch', kept: true, changed: true, others: true })).toBe(
      'GardéNouveau tronçonTracé actuel et autres propositions'
    )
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

describe('TraceLegendControl (WEB-283)', () => {
  const traces: TraceOption[] = [
    { id: 'a', label: 'Chill', distance: 42_000, swatch: '#111111', visible: true },
    { id: 'b', label: 'Rapide', distance: 85_500, swatch: '#222222', visible: false },
  ]
  /** A mouse on a wide window, or a finger. */
  const pointer = (fine: boolean) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('pointer: fine') === fine,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    )
  afterEach(() => vi.restoreAllMocks())

  /** The open panel is the map's to hold (`PedalonsMap`). */
  const OnMap = ({ children }: { children: React.ReactNode }) => (
    <MapPanelContext.Provider value={useMapPanelState()}>{children}</MapPanelContext.Provider>
  )
  const show = (props: React.ComponentProps<typeof TraceLegendControl>) =>
    render(
      <MantineProvider>
        <OnMap>
          <TraceLegendControl {...props} />
        </OnMap>
      </MantineProvider>
    )

  it('is open on arrival on a map of several traces, one checkbox each', async () => {
    pointer(true)
    const onTraceToggle = vi.fn()
    show({ traces, onTraceToggle })
    const list = await screen.findByTestId('trace-list')
    expect(plain(list.textContent)).toBe('Chill42,0 kmRapide85,5 km')
    const boxes = list.querySelectorAll<HTMLInputElement>('input[type=checkbox]')
    expect([...boxes].map((box) => box.checked)).toEqual([true, false])
    fireEvent.click(boxes[1])
    expect(onTraceToggle).toHaveBeenCalledWith('b')
    expect(screen.queryByTestId('trace-legend')).toBeNull()
  })

  it('folds when the map zooms on a climb, and opens again by its button (WEB-340)', async () => {
    pointer(true)
    const props = { traces, onTraceToggle: () => {} }
    const tree = (focused: boolean) => (
      <MantineProvider>
        <OnMap>
          <TraceLegendControl {...props} focused={focused} />
        </OnMap>
      </MantineProvider>
    )
    const { rerender } = render(tree(false))
    await screen.findByTestId('trace-list')
    rerender(tree(true))
    const button = screen.getByLabelText('Légende')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'true')
    rerender(tree(true))
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })

  it('waits for its button under a finger, where it is a sheet over the page', () => {
    pointer(false)
    show({ traces, onTraceToggle: () => {} })
    expect(screen.getByLabelText('Légende')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByTestId('trace-list')).toBeNull()
  })

  // A ride of several routes with a group chosen (WEB-310)
  it('names the chosen trace above its colours, the others below, without opening', async () => {
    pointer(true)
    show({
      content: { mode: 'grade' },
      traces,
      onTraceToggle: () => {},
      subject: { label: 'Chill', distance: 74300 },
    })
    expect(screen.getByLabelText('Légende')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByLabelText('Légende'))
    const subject = await screen.findByTestId('trace-subject')
    expect(plain(subject.textContent)).toBe('Chill74,3 km')
    const colours = screen.getByTestId('trace-legend')
    const others = screen.getByText('Autres parcours')
    const follows = Node.DOCUMENT_POSITION_FOLLOWING
    expect(subject.compareDocumentPosition(colours) & follows).toBeTruthy()
    expect(colours.compareDocumentPosition(others) & follows).toBeTruthy()
    expect(others.compareDocumentPosition(screen.getByTestId('trace-list')) & follows).toBeTruthy()
  })

  it('adds a checkbox per layer under the legend, and shows alone with only layers (WEB-339)', async () => {
    pointer(true)
    const onChange = vi.fn()
    show({
      content: { mode: 'grade' },
      layers: [{ id: 'climbs', label: 'Cols et montées (2)', checked: false, onChange }],
    })
    expect(screen.getByLabelText('Légende')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByLabelText('Légende'))
    const group = await screen.findByTestId('trace-layers')
    expect(group).toHaveAttribute('aria-label', 'Couches')
    const box = group.querySelector<HTMLInputElement>('input[type=checkbox]')!
    expect(box.checked).toBe(false)
    fireEvent.click(box)
    expect(onChange).toHaveBeenCalledWith(true)
    const follows = Node.DOCUMENT_POSITION_FOLLOWING
    expect(screen.getByTestId('trace-legend').compareDocumentPosition(group) & follows).toBeTruthy()
    cleanup()
    show({ layers: [{ id: 'climbs', label: 'Cols', checked: true, onChange }] })
    expect(screen.getByLabelText('Légende')).toBeInTheDocument()
  })

  it('waits for its button on a single trace, and has none with nothing to say', () => {
    pointer(true)
    show({ content: { mode: 'grade' } })
    expect(screen.getByLabelText('Légende')).toHaveAttribute('aria-pressed', 'false')
    cleanup()
    show({})
    expect(screen.queryByLabelText('Légende')).toBeNull()
  })
})
