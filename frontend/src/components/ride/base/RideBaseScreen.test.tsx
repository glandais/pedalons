import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideTemplateDto, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (k: string, o?: object) => (o ? `${k} ${JSON.stringify(o)}` : k),
    i18n: { language: 'fr' },
  }),
}))
vi.mock('@/utils/dateFormat', () => ({
  formatDepartureDay: (date: string | Date) => `jour ${new Date(date).toISOString().slice(0, 10)}`,
}))
vi.mock('@/components/ridetemplate/SaveAsTemplateModal', () => ({
  SaveAsTemplateModal: ({ rideSlug }: { rideSlug: string }) => (
    <div data-testid="save-modal">{rideSlug}</div>
  ),
}))

const lookup = vi.hoisted(() => ({ rows: [] as unknown[], params: [] as unknown[] }))
vi.mock('@/api/endpoints/publications/publications', () => ({
  useListPublications: (_team: string, params: unknown) => {
    lookup.params.push(params)
    return { data: { publications: lookup.rows }, isLoading: false }
  },
}))

import { RideBaseScreen } from './RideBaseScreen'

const TEAM = { slug: 'velo', timezone: 'Europe/Paris' } as unknown as TeamDetailDto
const template = (id: string, nextNumber?: number) =>
  ({
    id,
    slug: id,
    name: `Modèle ${id}`,
    groupCount: 1,
    nextNumber,
    groups: [{ id: 'g', name: 'A', sortOrder: 0, time: '09:30:00' }],
  }) as unknown as RideTemplateDto
const ride = (slug: string, status = 'PUBLISHED') =>
  ({
    id: slug,
    slug,
    name: `Sortie ${slug}`,
    // Saturday in Paris
    dateTime: '2026-11-28T08:30:00Z',
    timezone: 'Europe/Paris',
    status,
    groupCount: 2,
  }) as unknown as RideDto

// The day pills are radio inputs too: the bases are the buttons.
const bases = () => screen.getAllByRole('radio').filter((el) => el.tagName === 'BUTTON')

function setup(over: Partial<React.ComponentProps<typeof RideBaseScreen>> = {}) {
  const onContinue = vi.fn()
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RideBaseScreen
            team={TEAM}
            teamSlug="velo"
            templates={[template('t1', 48), template('t2')]}
            recentRides={[ride('s1'), ride('s2', 'DRAFT')]}
            recentPage={0}
            recentTotalPages={1}
            onRecentPageChange={() => {}}
            onContinue={onContinue}
            onCancel={() => {}}
            {...over}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  return { onContinue }
}

describe('RideBaseScreen', () => {
  beforeEach(() => {
    lookup.rows = []
    lookup.params = []
    vi.useFakeTimers({ toFake: ['Date'] })
    // Wednesday
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('lists templates, then recent rides, then the blank ride', () => {
    setup()
    const radios = bases()
    expect(radios).toHaveLength(5)
    expect(radios[0].textContent).toContain('Modèle t1')
    expect(radios[1].textContent).toContain('Modèle t2')
    expect(radios[2].textContent).toContain('Sortie s1')
    expect(radios[3].textContent).toContain('Sortie s2')
    expect(radios[4].textContent).toContain('rides.base.blank.name')
  })

  it('shows the number the ride will carry, or none', () => {
    setup()
    expect(screen.getByText('rides.base.templates.number {"number":48}')).toBeTruthy()
    expect(screen.getByText('rides.base.templates.unnumbered')).toBeTruthy()
  })

  it('selects the first template by default and continues with it', () => {
    const { onContinue } = setup()
    expect(bases()[0].getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByText('rides.base.continue'))
    expect(onContinue.mock.calls[0][0].kind).toBe('template')
    expect(onContinue.mock.calls[0][0].template.id).toBe('t1')
    // Sunday 08:00, no recent ride is made from it
    expect(onContinue.mock.calls[0][1]).toBe('2026-12-06T08:00:00')
  })

  it("proposes the day of the template's latest ride found by a request of its own (WEB-270)", () => {
    // Not among the recent rides shown (s1, s2): a Tuesday 18:30 ride of template t1
    lookup.rows = [
      { ...ride('vieille'), type: 'RIDE', templateId: 't1', dateTime: '2026-11-24T17:30:00Z' },
    ]
    const { onContinue } = setup()
    fireEvent.click(screen.getByText('rides.base.continue'))
    expect(lookup.params).toContainEqual(expect.objectContaining({ search: 'Modèle t1' }))
    expect(onContinue.mock.calls[0][1]).toBe('2026-12-08T18:30:00')
  })

  it('redoes a recent ride on the same weekday and hour', () => {
    const { onContinue } = setup()
    fireEvent.click(bases()[2])
    fireEvent.click(screen.getByText('rides.base.continue'))
    expect(onContinue).toHaveBeenCalledWith(
      { kind: 'ride', ride: expect.objectContaining({ slug: 's1' }) },
      '2026-12-05T09:30:00'
    )
  })

  it('offers « Enregistrer comme modèle » on a published ride, not on a draft', () => {
    setup()
    const buttons = screen.getAllByText('rides.saveAsTemplate.action')
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])
    expect(screen.getByTestId('save-modal').textContent).toBe('s1')
  })

  it('names the ride in each « Enregistrer comme modèle » button', () => {
    setup()
    expect(
      screen.getByLabelText('rides.saveAsTemplate.actionFor {"name":"Sortie s1"}')
    ).toBeTruthy()
  })

  it('keeps the ride picked when the list moves to another page', () => {
    const props = {
      team: TEAM,
      teamSlug: 'velo',
      templates: [template('t1', 48)],
      recentPage: 0,
      recentTotalPages: 2,
      onRecentPageChange: () => {},
      onCancel: () => {},
    }
    const onContinue = vi.fn()
    const ui = (recentRides: RideDto[], recentPage: number) => (
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <RideBaseScreen
              {...props}
              recentRides={recentRides}
              recentPage={recentPage}
              onContinue={onContinue}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    const { rerender } = render(ui([ride('s1')], 0))
    fireEvent.click(bases()[1])
    rerender(ui([ride('s9')], 1))
    fireEvent.click(screen.getByText('rides.base.continue'))
    expect(onContinue.mock.calls[0][0]).toEqual({
      kind: 'ride',
      ride: expect.objectContaining({ slug: 's1' }),
    })
    // Same weekday and hour as the ride kept, not the blank ride's Sunday
    expect(onContinue.mock.calls[0][1]).toBe('2026-12-05T09:30:00')
  })

  it('hides an empty section', () => {
    setup({ templates: [] })
    expect(screen.queryByTestId('ride-base-templates')).toBeNull()
    expect(screen.getByTestId('ride-base-recent')).toBeTruthy()
    cleanup()
    setup({ recentRides: [] })
    expect(screen.queryByTestId('ride-base-recent')).toBeNull()
  })
})
