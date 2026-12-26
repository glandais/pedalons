import { useState } from 'react'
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
  // Filters as the server does: by the template's id, by a word of the ride's name
  useListPublications: (
    _team: string,
    params: { template?: string; search?: string },
    options: { query: { enabled: boolean } }
  ) => {
    if (!options.query.enabled) return { data: undefined, isLoading: false }
    lookup.params.push(params)
    const publications = (lookup.rows as RideDto[]).filter(
      (row) =>
        (!params.template || row.templateId === params.template) &&
        (!params.search || row.name.includes(params.search))
    )
    return { data: { publications }, isLoading: false }
  },
}))

const read = vi.hoisted(() => ({
  ride: undefined as unknown,
  loading: false,
  asked: [] as string[],
}))
vi.mock('@/api/endpoints/rides/rides', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useGetRide: (_team: string, slug: string, options: { query: { enabled: boolean } }) => {
    if (!options.query.enabled) return { data: undefined, isLoading: false }
    read.asked.push(slug)
    return { data: read.ride, isLoading: read.loading }
  },
}))

import { RideBaseScreen } from './RideBaseScreen'

/** The screen with the address that answers it, at once unless `onBaseChange` is given. */
function Screen({
  base: initial,
  onBaseChange,
  ...props
}: Omit<React.ComponentProps<typeof RideBaseScreen>, 'onBaseChange'> & {
  onBaseChange?: (base: string | undefined) => void
}) {
  const [base, setBase] = useState(initial)
  return (
    <RideBaseScreen
      {...props}
      base={onBaseChange ? initial : base}
      onBaseChange={onBaseChange ?? setBase}
    />
  )
}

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
  const ui = (more: typeof over = {}) => (
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Screen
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
            {...more}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  const { rerender } = render(ui())
  return { onContinue, rerender: (more: typeof over) => rerender(ui(more)) }
}

describe('RideBaseScreen', () => {
  beforeEach(() => {
    lookup.rows = []
    lookup.params = []
    read.ride = undefined
    read.loading = false
    read.asked = []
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
    // No recent ride is made from it: Sunday, at its group's time (WEB-408)
    expect(onContinue.mock.calls[0][1]).toBe('2026-12-06T09:30:00')
  })

  describe('the template last used (WEB-405)', () => {
    const madeFrom = (slug: string, templateId?: string) => ({ ...ride(slug), templateId })
    const checked = () => bases().filter((el) => el.getAttribute('aria-checked') === 'true')

    it('is the default one, without moving its card', () => {
      setup({ recentRides: [madeFrom('s1'), madeFrom('s2', 'gone'), madeFrom('s3', 't2')] })
      expect(bases()[0].textContent).toContain('Modèle t1')
      expect(checked()).toHaveLength(1)
      expect(checked()[0].textContent).toContain('Modèle t2')
    })

    it('is the one the address leaves unwritten', () => {
      const onBaseChange = vi.fn()
      setup({ base: 'blank', onBaseChange, recentRides: [madeFrom('s1', 't2')] })
      fireEvent.click(bases()[0])
      expect(onBaseChange).toHaveBeenLastCalledWith('template:t1')
      fireEvent.click(bases()[1])
      expect(onBaseChange).toHaveBeenLastCalledWith(undefined)
    })

    it('is named when the recent rides turn a page, and written on the others', () => {
      const onRecentPageChange = vi.fn()
      const onBaseChange = vi.fn()
      const { rerender } = setup({
        recentRides: [madeFrom('s1', 't2')],
        recentTotalPages: 2,
        onRecentPageChange,
        onBaseChange,
      })
      fireEvent.click(screen.getByRole('button', { name: /next/i }))
      expect(onRecentPageChange).toHaveBeenCalledWith(1, 'template:t2')
      rerender({ base: 'template:t2', recentPage: 1, recentRides: [madeFrom('s9', 't1')] })
      expect(checked()[0].textContent).toContain('Modèle t2')
      fireEvent.click(bases()[0])
      expect(onBaseChange).toHaveBeenLastCalledWith('template:t1')
    })
  })

  it("proposes the day of the template's latest ride found by a request of its own (WEB-270)", () => {
    // Not among the recent rides shown (s1, s2): a Tuesday 18:30 ride of template t1
    lookup.rows = [
      { ...ride('vieille'), type: 'RIDE', templateId: 't1', dateTime: '2026-11-24T17:30:00Z' },
    ]
    const { onContinue } = setup()
    fireEvent.click(screen.getByText('rides.base.continue'))
    expect(lookup.params).toContainEqual(expect.objectContaining({ template: 't1' }))
    expect(onContinue.mock.calls[0][1]).toBe('2026-12-08T18:30:00')
  })

  describe("the template's last ride is found by its id, not its name (WEB-419)", () => {
    const past = (name: string, templateId: string, dateTime: string) => ({
      ...ride(`${templateId}-${dateTime}`),
      type: 'RIDE',
      name,
      templateId,
      dateTime,
    })
    const proposedFor = (index: number, templates: RideTemplateDto[]) => {
      const { onContinue } = setup({ templates })
      fireEvent.click(bases()[index])
      fireEvent.click(screen.getByText('rides.base.continue'))
      cleanup()
      expect(onContinue.mock.calls[0][0].template.id).toBe(templates[index].id)
      return onContinue.mock.calls[0][1]
    }

    it('keeps the day and hour of a template renamed since', () => {
      // Tuesday 18:30 in Paris
      lookup.rows = [past('Ancien nom #3', 't1', '2026-11-24T17:30:00Z')]
      expect(proposedFor(0, [template('t1')])).toBe('2026-12-08T18:30:00')
    })

    it('tells apart two templates of the same name', () => {
      const templates = ['t1', 't2'].map((id) => ({ ...template(id), name: 'Sortie club' }))
      // Tuesday 18:30, and Thursday 19:00 under the name its template had then
      lookup.rows = [
        past('Sortie club #3', 't1', '2026-11-24T17:30:00Z'),
        past('Sortie du jeudi #8', 't2', '2026-11-26T18:00:00Z'),
      ]
      expect(proposedFor(0, templates)).toBe('2026-12-08T18:30:00')
      expect(proposedFor(1, templates)).toBe('2026-12-03T19:00:00')
    })

    it("proposes Sunday for a template without a past ride, whatever another's is called", () => {
      lookup.rows = [past('Modèle t1 #3', 't2', '2026-11-24T17:30:00Z')]
      expect(proposedFor(0, [template('t1'), template('t2')])).toBe('2026-12-06T09:30:00')
    })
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
            <Screen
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

  describe('the base in the address (WEB-270)', () => {
    const checked = () => bases().filter((el) => el.getAttribute('aria-checked') === 'true')
    const cont = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'rides.base.continue' })

    it('opens on the base it names', () => {
      for (const [base, text] of [
        ['template:t2', 'Modèle t2'],
        ['ride:s2', 'Sortie s2'],
        ['blank', 'rides.base.blank.name'],
      ]) {
        setup({ base })
        expect(checked()).toHaveLength(1)
        expect(checked()[0].textContent).toContain(text)
        expect(cont().disabled).toBe(false)
        cleanup()
      }
      expect(read.asked).toEqual([])
    })

    it('writes the base picked, the default one as nothing', () => {
      const onBaseChange = vi.fn()
      const { rerender } = setup({ onBaseChange })
      fireEvent.click(bases()[2])
      expect(onBaseChange).toHaveBeenLastCalledWith('ride:s1')
      rerender({ base: 'ride:s1' })
      fireEvent.click(bases()[0])
      expect(onBaseChange).toHaveBeenLastCalledWith(undefined)
    })

    it('writes a ride even when it is the default: it is only the first of its page', () => {
      const onBaseChange = vi.fn()
      setup({ templates: [], onBaseChange, base: 'blank' })
      fireEvent.click(bases()[0])
      expect(onBaseChange).toHaveBeenLastCalledWith('ride:s1')
    })

    it('answers a click at once, and waits for the address before « Continuer »', () => {
      const { rerender } = setup({ onBaseChange: () => {} })
      fireEvent.click(bases()[4])
      expect(checked()[0].textContent).toContain('rides.base.blank.name')
      expect(cont().disabled).toBe(true)
      rerender({ base: 'blank' })
      expect(checked()[0].textContent).toContain('rides.base.blank.name')
      expect(cont().disabled).toBe(false)
    })

    it('follows an address that moves by itself', () => {
      const { rerender } = setup({ base: 'blank', onBaseChange: () => {} })
      rerender({ base: undefined })
      expect(checked()[0].textContent).toContain('Modèle t1')
      expect(cont().disabled).toBe(false)
    })

    it('falls back on the default when the template is gone', () => {
      const { onContinue } = setup({ base: 'template:disparu' })
      expect(checked()[0].textContent).toContain('Modèle t1')
      fireEvent.click(cont())
      expect(onContinue.mock.calls[0][0]).toMatchObject({
        kind: 'template',
        template: { id: 't1' },
      })
    })

    it('reads a ride that is not on the page shown, and waits for it', () => {
      read.loading = true
      const { onContinue, rerender } = setup({ base: 'ride:s9' })
      expect(read.asked).toContain('s9')
      expect(checked()).toHaveLength(0)
      expect(cont().disabled).toBe(true)
      read.loading = false
      read.ride = ride('s9')
      rerender({})
      fireEvent.click(cont())
      expect(onContinue).toHaveBeenCalledWith(
        { kind: 'ride', ride: expect.objectContaining({ slug: 's9' }) },
        '2026-12-05T09:30:00'
      )
    })

    it('falls back on the default when that ride is gone, never on a blank ride', () => {
      const { onContinue } = setup({ base: 'ride:disparue', templates: [] })
      expect(checked()[0].textContent).toContain('Sortie s1')
      fireEvent.click(cont())
      expect(onContinue.mock.calls[0][0]).toMatchObject({ kind: 'ride', ride: { slug: 's1' } })
    })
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
