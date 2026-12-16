import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TripStageDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { TripStageBar } from './TripStageBar'

const stage = (id: string, name: string, overrides: Partial<TripStageDto> = {}) =>
  ({
    id,
    slug: id,
    name,
    dateTime: '2026-10-03T10:00:00Z',
    timezone: 'Europe/Paris',
    ...overrides,
  }) as unknown as TripStageDto

function renderBar(
  stages: TripStageDto[],
  props: Partial<React.ComponentProps<typeof TripStageBar>> = {}
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TripStageBar
            stages={stages}
            shownId={undefined}
            allTo="/voyage"
            stageTo={(s) => `/voyage/etapes/${s.slug}`}
            onStageUrl={false}
            trackStrokeOf={() => undefined}
            {...props}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('TripStageBar (WEB-329)', () => {
  afterEach(cleanup)

  it('lists the stages in the trip order, numbered, under the stage test ids', () => {
    renderBar([stage('b', 'Morvan'), stage('a', 'Jura')])
    const nav = screen.getByRole('navigation', { name: 'Étapes du voyage' })
    expect(nav).toHaveAttribute('data-testid', 'stage-bar')
    expect(screen.getByTestId('stage-bar-all')).toHaveTextContent('2 étapes')
    const items = screen.getAllByTestId('stage-bar-item')
    expect(items[0]).toHaveTextContent('1 · Morvan')
    expect(items[1]).toHaveTextContent('2 · Jura')
    expect(items[0]).toHaveAttribute('href', '/voyage/etapes/b')
  })

  it('dates each stage in its own zone', () => {
    renderBar([
      stage('a', 'Paris', { dateTime: '2026-10-03T22:30:00Z', timezone: 'Europe/Paris' }),
      stage('b', 'Lisbonne', { dateTime: '2026-10-03T22:30:00Z', timezone: 'Europe/Lisbon' }),
    ])
    const items = screen.getAllByTestId('stage-bar-item')
    expect(items[0]).toHaveTextContent('dim. 4 oct.')
    expect(items[1]).toHaveTextContent('sam. 3 oct.')
  })

  it('says the distance only when the route is known', () => {
    renderBar([
      stage('a', 'A', { route: { distance: 80000 } as TripStageDto['route'] }),
      stage('b', 'B'),
    ])
    const items = screen.getAllByTestId('stage-bar-item')
    expect(items[0].querySelector('.group-bar-sub')?.textContent).toMatch(/ · \d+/)
    expect(items[1].querySelector('.group-bar-sub')?.textContent).not.toContain('·')
  })

  it('draws a swatch only for a stage with a trace', () => {
    renderBar([stage('a', 'A'), stage('b', 'B')], {
      trackStrokeOf: (id) => (id === 'a' ? { color: '#ff0000', dashed: false } : undefined),
    })
    const items = screen.getAllByTestId('stage-bar-item')
    expect(items[0].querySelector('svg, [data-trace-swatch]')).not.toBeNull()
    expect(items[1].querySelector('svg, [data-trace-swatch]')).toBeNull()
  })

  it('marks the stage shown', () => {
    renderBar([stage('a', 'A'), stage('b', 'B')], { shownId: 'b' })
    expect(screen.getAllByTestId('stage-bar-item')[1]).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('stage-bar-all')).not.toHaveAttribute('aria-current')
  })
})
