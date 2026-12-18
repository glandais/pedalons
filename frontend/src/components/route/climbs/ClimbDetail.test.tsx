import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { TrackSurface, TrackSurfaceState, type TrackDto } from '@/api/dto'
import { climbRefs } from '@/lib/climbSections'

vi.mock('@mantine/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/hooks')>()),
  useElementSize: () => ({ ref: () => {}, width: 400, height: 180 }),
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { ClimbDetail } from './ClimbDetail'

afterEach(cleanup)

const part = (startDistance: number, endDistance: number, grade: number) => ({
  startDistance,
  endDistance,
  grade,
  elevationGain: 0,
})

/** A point every 50 m: 5 % up to 1 000 m, 14 % over the next 250 m, then 5 %. */
function coordinates() {
  const coords: number[][] = []
  let z = 100
  for (let m = 0; m <= 2000; m += 50) {
    coords.push([5 + m / 100000, 45, z, m])
    const g = m >= 1000 && m < 1250 ? 0.14 : 0.05
    z += g * 50
  }
  return coords
}

const CLIMB = {
  startDistance: 0,
  endDistance: 2000,
  elevationGain: 130,
  averageGradient: 6.5,
  maxGradient: 12.4,
  category: 'CAT3',
  name: 'Col du Test',
  parts: [part(0, 2000, 6)],
}

function track(extra: Partial<TrackDto> = {}): TrackDto {
  return {
    line: { type: 'LineString', coordinates: coordinates() },
    climbs: [CLIMB],
    ...extra,
  } as unknown as TrackDto
}

function show(t: TrackDto, onBack = () => {}) {
  const tracks = [t]
  return render(
    <MantineProvider>
      <ClimbDetail climb={climbRefs(tracks)[0]} tracks={tracks} onBack={onBack} />
    </MantineProvider>
  )
}

describe('ClimbDetail (WEB-339)', () => {
  it('heads with the category and the name, and goes back', () => {
    const onBack = vi.fn()
    show(track(), onBack)
    expect(screen.getByRole('heading', { name: 'Col du Test' })).toBeTruthy()
    expect(screen.getByText('3ème Catégorie')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Revenir à la liste des montées'))
    expect(onBack).toHaveBeenCalled()
  })

  it('gives the figures, the altitudes at the foot and the top read on the track', () => {
    show(track())
    const text = (screen.getByTestId('climb-figures').textContent ?? '').replace(/\s/g, ' ')
    expect(text).toContain('Longueur')
    expect(text).toContain('Dénivelé')
    expect(text).toContain('Pente moyenne')
    expect(text).toContain('Pente maximale')
    expect(text).toContain('Altitude au pied')
    expect(text).toContain('Altitude au sommet')
    expect(text).toContain('100')
  })

  it('writes the steep stretch it finds', () => {
    show(track())
    const lines = screen.getAllByTestId('climb-ramp-line').map((n) => n.textContent)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^1\d\s%\ssur\s\d+\sm,\sà\s1,1\skm$/)
  })

  it('counts its km from the start of the route on a second track (MOB-265)', () => {
    const tracks = [track({ climbs: [] }), track()]
    render(
      <MantineProvider>
        <ClimbDetail climb={climbRefs(tracks)[0]} tracks={tracks} onBack={() => {}} />
      </MantineProvider>
    )
    const text = (screen.getByTestId('climb-detail').textContent ?? '').replace(/\s/g, ' ')
    expect(text).toMatch(/2,0\D+4,0 km/)
    expect(screen.getByTestId('climb-ramp-line').textContent).toMatch(/à\s3,1\skm$/)
    // Read in the track's own frame: the altitude at the foot is still the track's first
    expect(screen.getByTestId('climb-figures').textContent).toContain('100')
    expect(screen.getAllByRole('listitem', { hidden: true })[0].textContent).toContain('2')
  })

  it('has no altitude to give for a track without one', () => {
    const t = track()
    t.line.coordinates = t.line.coordinates.map((c) => [c[0], c[1], NaN, c[3]])
    show(t)
    expect(screen.getByTestId('climb-figures').textContent).toContain('—')
  })

  it('says the surface is being computed', () => {
    show(track({ surfaceState: TrackSurfaceState.PENDING }))
    expect(screen.getByText('Revêtement de la montée')).toBeTruthy()
    expect(screen.getByTestId('route-surface-pending')).toBeTruthy()
  })

  it('shows the surface of the climb alone', () => {
    show(
      track({
        surfaceState: TrackSurfaceState.READY,
        surfaces: [
          { from: 0, to: 1500, surface: TrackSurface.PAVED },
          { from: 1500, to: 5000, surface: TrackSurface.GRAVEL },
        ],
      })
    )
    const legend = screen.getByTestId('route-surface-legend').textContent ?? ''
    expect(legend).toContain('75 %')
    expect(legend).toContain('25 %')
  })

  it('shows no surface section without spans', () => {
    show(track())
    expect(screen.queryByText('Revêtement de la montée')).toBeNull()
    expect(screen.queryByTestId('route-surface-summary')).toBeNull()
  })

  it('says « en cours » for its own track while another one has its surface', () => {
    const own = track({ surfaceState: TrackSurfaceState.PENDING })
    const other = track({
      climbs: [],
      surfaceState: TrackSurfaceState.READY,
      surfaces: [{ from: 0, to: 2000, surface: TrackSurface.PAVED }],
    })
    const tracks = [own, other]
    render(
      <MantineProvider>
        <ClimbDetail climb={climbRefs(tracks)[0]} tracks={tracks} onBack={() => {}} />
      </MantineProvider>
    )
    expect(screen.getByTestId('route-surface-pending')).toBeTruthy()
  })

  it('hides the surface heading when its own track has none and another has', () => {
    const own = track({ surfaceState: TrackSurfaceState.UNAVAILABLE })
    const other = track({
      climbs: [],
      surfaceState: TrackSurfaceState.READY,
      surfaces: [{ from: 0, to: 2000, surface: TrackSurface.PAVED }],
    })
    const tracks = [own, other]
    render(
      <MantineProvider>
        <ClimbDetail climb={climbRefs(tracks)[0]} tracks={tracks} onBack={() => {}} />
      </MantineProvider>
    )
    expect(screen.queryByText('Revêtement de la montée')).toBeNull()
  })
})
