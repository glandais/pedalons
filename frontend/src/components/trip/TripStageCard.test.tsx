import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TripStageDto } from '@/api/dto'
import { paths } from '@/config/paths'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('../common/MediaDisplay', () => ({
  MediaDisplay: () => <div data-testid="media" />,
}))

import { TripStageCard } from './TripStageCard'
import { stageIsOver } from '@/utils/publicationEnd'

const stage = {
  id: 's2',
  slug: 'munster-gerardmer',
  name: 'Munster → Gérardmer',
  dateTime: '2027-05-15T06:30:00Z',
  timezone: 'Europe/Paris',
  averageSpeed: 20,
  media: { markdown: 'Montée du col de la Schlucht', assets: { attachments: [], images: [] } },
  startPlace: { name: 'Gîte du Kalblin' },
  endPlace: { name: 'Auberge du lac' },
  route: { slug: 'schlucht', distance: 72_000, elevationGain: 1_650, media: { assets: {} } },
  sortOrder: 1,
  stageIndex: 2,
  stageCount: 3,
} as unknown as TripStageDto

/** Shows the navigation state the last click carried. */
function LocationProbe() {
  const location = useLocation()
  return <div data-testid="state">{JSON.stringify(location.state)}</div>
}

function renderCard(
  overrides: Partial<TripStageDto> = {},
  trackStroke?: { color: string; dashed: boolean }
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LocationProbe />
          <TripStageCard
            stage={{ ...stage, ...overrides }}
            index={1}
            teamSlug="np"
            tripSlug="vosges"
            trackStroke={trackStroke}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('TripStageCard (WEB-155)', () => {
  afterEach(cleanup)

  it("links its name — the card's only link — to the stage's page", () => {
    renderCard()
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('href')).toBe(paths.stage('np', 'vosges', 'munster-gerardmer'))
    expect(links[0].textContent).toContain('Munster → Gérardmer')
  })

  it('leaves the description to the stage page, no button inside the link', () => {
    renderCard()
    expect(screen.queryByTestId('media')).toBeNull()
    expect(screen.queryByText('Montée du col de la Schlucht')).toBeNull()
    expect(screen.getAllByRole('link')[0].querySelector('button')).toBeNull()
  })

  // docs/LEDGER_*.md WEB-167, R11: one line « départ → arrivée », under the date.
  it('gives its places on one line « départ → arrivée », and its facts, like a group card', () => {
    renderCard()
    expect(screen.getByTestId('stage-places').textContent).toBe('Gîte du Kalblin → Auberge du lac')
    expect(screen.getByText(/^72(,0)? km$/)).toBeTruthy()
    expect(screen.getByText(/^1[\s\u202f]?650 m$/)).toBeTruthy()
  })

  it('gives the name its whole line and the date under it, outside the link', () => {
    renderCard()
    const link = screen.getAllByRole('link')[0]
    const departure = screen.getByTestId('departure-line')
    expect(link.contains(departure)).toBe(false)
    // The date follows the name in the reading order, the places follow the date.
    const places = screen.getByTestId('stage-places')
    expect(link.compareDocumentPosition(departure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      departure.compareDocumentPosition(places) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('does not repeat « départ → arrivée » when the name says it word for word', () => {
    renderCard({
      startPlace: { name: 'Munster' } as TripStageDto['startPlace'],
      endPlace: { name: 'Gérardmer' } as TripStageDto['endPlace'],
    })
    expect(screen.queryByTestId('stage-places')).toBeNull()
    cleanup()
    renderCard({ endPlace: undefined })
    expect(screen.getByTestId('stage-places').textContent).toBe('Gîte du Kalblin')
  })

  it("carries no « GPS »: it is beside the stage's name in its view (WEB-329)", () => {
    renderCard()
    expect(screen.queryByTestId('gps-button')).toBeNull()
    cleanup()
    renderCard({ route: undefined })
    expect(screen.queryByTestId('gps-button')).toBeNull()
  })

  it('keeps the scroll when its link is followed (WEB-329)', () => {
    renderCard()
    fireEvent.click(screen.getAllByRole('link')[0])
    expect(JSON.parse(screen.getByTestId('state').textContent!)).toEqual({ keepScroll: true })
  })

  it('ends a stage at its estimated arrival, else three hours after its departure', () => {
    const departure = Date.parse('2027-05-15T06:30:00Z')
    const at = (hours: number) => departure + hours * 3_600_000
    expect(stageIsOver({ dateTime: '2027-05-15T06:30:00Z' }, at(2.9))).toBe(false)
    expect(stageIsOver({ dateTime: '2027-05-15T06:30:00Z' }, at(3))).toBe(true)
    const withArrival = {
      dateTime: '2027-05-15T06:30:00Z',
      estimatedArrival: '2027-05-15T12:30:00Z',
    }
    expect(stageIsOver(withArrival, at(5))).toBe(false)
    expect(stageIsOver(withArrival, at(6))).toBe(true)
  })

  // docs/LEDGER_*.md WEB-167, R10: the colour of its trace after its name, as the app's card.
  it('recalls its trace’s colour after its name, and nothing without a trace', () => {
    renderCard({}, { color: '#3b5bdb', dashed: false })
    const bar = screen.getByTestId('stage-track-color')
    expect(bar.querySelector<HTMLElement>('[data-trace-swatch]')!.style.background).toBe(
      'rgb(59, 91, 219)'
    )
    // After the name, inside the name's link, before its chevron.
    expect(bar.closest('a')?.textContent).toContain('Munster → Gérardmer')
    cleanup()
    renderCard()
    expect(screen.queryByTestId('stage-track-color')).toBeNull()
  })
})
