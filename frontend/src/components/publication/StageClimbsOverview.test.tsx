import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteDetailDto, TripStageDto } from '@/api/dto'

vi.mock('@mantine/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/hooks')>()),
  useElementSize: () => ({ ref: () => {}, width: 600, height: 140 }),
}))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { StageClimbsOverview } from './StageClimbsOverview'

afterEach(cleanup)

const climb = (n: number, extra: object = {}) => ({
  startDistance: n * 10_000,
  endDistance: n * 10_000 + 2000,
  elevationGain: 100,
  averageGradient: 5,
  category: 'CAT3',
  ...extra,
})
const route = (slug: string, climbs: object[]) =>
  ({
    slug,
    name: slug,
    distance: 48_000,
    elevationGain: 1150,
    tracks: [
      {
        line: {
          coordinates: Array.from({ length: 6 }, (_, i) => [5, 45, 100 + i * 10, i * 10_000]),
        },
        climbs,
      },
    ],
  }) as unknown as RouteDetailDto
const stage = (n: number, routeSlug?: string) =>
  ({
    id: `s${n}`,
    slug: `etape-${n}`,
    name: `Étape ${n}`,
    route: routeSlug ? { slug: routeSlug } : undefined,
  }) as unknown as TripStageDto

function show(stages: TripStageDto[], routes: RouteDetailDto[]) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <StageClimbsOverview
            stages={stages}
            routesBySlug={new Map(routes.map((r) => [r.slug, r]))}
            stageTo={(s) => `/v/etapes/${s.slug}`}
            trackStrokeOf={() => ({ color: '#123456', dashed: false })}
            trackIndexOf={() => 0}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const text = (id: string) => screen.getByTestId(id).textContent?.replace(/\s/g, ' ')

describe('StageClimbsOverview (WEB-340)', () => {
  it('sums the trip up, naming the passes', () => {
    show(
      [stage(1, 'a'), stage(2, 'b')],
      [
        route('a', [climb(1, { name: 'Col A' }), climb(2, { name: 'Col B' })]),
        route('b', [climb(1, { elevationGain: 170 })]),
      ]
    )
    expect(text('trip-climbs-summary')).toBe('3 montées · 2 cols · 370 m de dénivelé en montée')
  })

  it('leaves out the passes when none is named', () => {
    show([stage(1, 'a')], [route('a', [climb(1)])])
    expect(text('trip-climbs-summary')).toBe('1 montée · 100 m de dénivelé en montée')
  })

  it('has a card per stage, « Pas de parcours » for one without route', () => {
    show([stage(1, 'a'), stage(2)], [route('a', [climb(1)])])
    expect(screen.getAllByTestId('trip-climbs-stage')).toHaveLength(2)
    expect(screen.getByText('Pas de parcours')).toBeTruthy()
    expect(screen.getByTestId('child-climb-link').getAttribute('href')).toBe(
      '/v/etapes/etape-1?montee=1'
    )
  })

  it('marks every climb on the profile with a mouse-only link to its stage', () => {
    show([stage(1, 'a'), stage(2, 'b')], [route('a', [climb(1), climb(2)]), route('b', [climb(1)])])
    expect(screen.getByTestId('trip-climbs-profile').getAttribute('role')).toBe('img')
    expect(screen.getAllByTestId('trip-climbs-mark-bar')).toHaveLength(3)
    const marks = screen.getAllByTestId('trip-climbs-mark')
    expect(marks.map((m) => m.getAttribute('href'))).toEqual([
      '/v/etapes/etape-1?montee=1',
      '/v/etapes/etape-1?montee=2',
      '/v/etapes/etape-2?montee=1',
    ])
    for (const m of marks) {
      expect(m.getAttribute('aria-hidden')).toBe('true')
      expect(m.getAttribute('tabindex')).toBe('-1')
    }
  })

  it('is nothing without a climb', () => {
    show([stage(1, 'a')], [route('a', [])])
    expect(screen.queryByTestId('trip-climbs-overview')).toBeNull()
  })
})
