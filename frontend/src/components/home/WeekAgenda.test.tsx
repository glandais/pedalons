import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { CalendarEventDto } from '@/api/dto'
import { paths } from '@/config/paths'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { WeekAgenda } from './WeekAgenda'

const NOW = '2026-04-10T10:00:00Z'

function event(index: number): CalendarEventDto {
  return {
    id: `e${index}`,
    title: `Sortie ${index}`,
    // One a day from tomorrow, all inside the seven days.
    start: `2026-04-${String(11 + (index % 5)).padStart(2, '0')}T07:00:00Z`,
    allDay: false,
    type: 'RIDE',
    teamSlug: 'np',
    teamName: 'Nantes Pédale',
    entitySlug: `sortie-${index}`,
    status: 'PUBLISHED',
    finished: false,
    registered: false,
    timezone: 'Europe/Paris',
  } as CalendarEventDto
}

function renderAgenda(count: number, edit: (e: CalendarEventDto) => CalendarEventDto = (e) => e) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <WeekAgenda
            nowIso={NOW}
            events={Array.from({ length: count }, (_, i) => edit(event(i)))}
            isLoading={false}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

// docs/LEDGER_*.md WEB-167, as the app: rows past the limit are named, never dropped silently.
describe('WeekAgenda', () => {
  afterEach(cleanup)

  it('names the events past the fifth row, with a link to the calendar', () => {
    renderAgenda(7)
    const more = screen.getByTestId('week-more')
    expect(more.textContent).toBe('2\u00a0autres événements au calendrier')
    expect(more.getAttribute('href')).toBe(paths.calendar())
    cleanup()
    renderAgenda(6)
    expect(screen.getByTestId('week-more').textContent).toBe('1\u00a0autre événement au calendrier')
  })

  it('says nothing more when every event has its row', () => {
    renderAgenda(5)
    expect(screen.queryByTestId('week-more')).toBeNull()
  })

  // docs/LEDGER_*.md WEB-167, R1: one state, then « J'y vais »; never « Publié ».
  it('says the state before « J’y vais », and nothing of a published event', () => {
    renderAgenda(1, (e) => ({ ...e, status: 'CANCELLED', registered: true }))
    const row = screen.getByText('Sortie 0').parentElement!
    expect(row.textContent).toBe("Sortie 0AnnuléJ'y vais")
    cleanup()
    renderAgenda(1)
    expect(screen.getByText('Sortie 0').parentElement!.textContent).toBe('Sortie 0')
  })

  // KIT §9 (2026-11-12): « Groupe » before a name of one or two characters, compact lines included.
  it('names a one-letter group « Groupe B », and a longer name as it is', () => {
    renderAgenda(1, (e) => ({ ...e, registered: true, groupName: 'B' }))
    expect(document.body.textContent).toContain('Nantes Pédale · Groupe B')
    cleanup()
    renderAgenda(1, (e) => ({ ...e, registered: true, groupName: 'Les Rapides' }))
    expect(document.body.textContent).toContain('Nantes Pédale · Les Rapides')
    expect(document.body.textContent).not.toContain('Groupe Les Rapides')
  })

  it('gives a trip and a stage the turquoise day box, a ride the indigo one (WEB-347)', () => {
    const box = () => screen.getByTestId('day-box').style.background
    renderAgenda(1)
    expect(box()).toContain('color-primary-light')
    for (const type of ['TRIP', 'TRIP_STAGE'] as const) {
      cleanup()
      renderAgenda(1, (e) => ({ ...e, type, tripSlug: 'morvan' }))
      expect(box()).toContain('color-teal-light')
    }
  })

  // docs/LEDGER_*.md API-18: the trip's row only where no stage of it says the same.
  it('lists a trip without stages, and leaves out one whose stage is listed', () => {
    renderAgenda(3, (e) =>
      e.id === 'e0'
        ? { ...e, type: 'TRIP', title: 'Voyage sans étape', entitySlug: 'sans-etape' }
        : e.id === 'e1'
          ? { ...e, type: 'TRIP', title: 'Tour du Morvan', entitySlug: 'morvan' }
          : {
              ...e,
              type: 'TRIP_STAGE',
              title: 'Étape 1',
              entitySlug: 'etape-1',
              tripSlug: 'morvan',
            }
    )
    expect(screen.getByText('Voyage sans étape').closest('a')!.getAttribute('href')).toBe(
      paths.trip('np', 'sans-etape')
    )
    expect(screen.getByText('Étape 1')).toBeTruthy()
    expect(screen.queryByText('Tour du Morvan')).toBeNull()
  })
})
