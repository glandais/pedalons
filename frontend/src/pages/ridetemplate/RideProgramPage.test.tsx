import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { act, render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { formatInTimeZone } from 'date-fns-tz'
import type { ReactNode } from 'react'
import { frenchT } from '@/test/frenchT'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({
  templates: [] as unknown[],
  rides: [] as unknown[],
  pastRides: [] as unknown[],
  pastLoading: false,
  mutate: vi.fn(),
  listParams: [] as unknown[],
  team: {} as Record<string, unknown>,
}))

vi.mock('@/api/endpoints/teams/teams', () => ({
  useGetTeam: () => ({
    data: {
      id: 't1',
      slug: 'velo',
      name: 'Vélo club',
      timezone: 'Europe/Paris',
      role: 'ORGANIZER',
      enableRides: true,
      enableRoutes: true,
      ...state.team,
    },
    isLoading: false,
  }),
  getGetTeamDashboardQueryKey: (slug: string) => ['dashboard', slug],
  prefetchGetTeamQuery: async () => {},
}))
vi.mock('@/api/endpoints/ride-templates/ride-templates', () => ({
  useListTemplates: () => ({
    data: { templates: state.templates, total: state.templates.length },
    isLoading: false,
    isError: false,
  }),
  useCreateRidesFromTemplate: () => ({ mutate: state.mutate, isPending: false }),
  getListTemplatesQueryKey: (slug: string) => ['templates', slug],
  prefetchListTemplatesQuery: async () => {},
}))
vi.mock('@/api/endpoints/publications/publications', () => ({
  useListPublications: (
    _team: string,
    params: unknown,
    options: { query: { enabled: boolean } }
  ) => {
    const past = (params as { when?: string }).when === 'PAST'
    // The template's last past ride is a second read (WEB-408): only the upcoming one is recorded.
    if (options.query.enabled && !past) state.listParams.push(params)
    const rows = past ? state.pastRides : state.rides
    const loading = past && state.pastLoading
    return {
      data:
        options.query.enabled && !loading
          ? { publications: rows, total: rows.length, page: 0, size: 26 }
          : undefined,
      isLoading: loading,
      isError: false,
      isPlaceholderData: false,
    }
  },
  listPublications: async () => ({}),
  getListPublicationsQueryKey: (slug: string, params?: unknown) => ['publications', slug, params],
  prefetchListPublicationsQuery: async () => {},
}))
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({ data: { routes: [{ slug: 'monts', name: 'Les monts' }] } }),
}))
// The layout's tabs and role checks are its own test's business.
vi.mock('@/components/team/TeamAdminLayout', () => ({
  TeamAdminLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/common/PrefetchLink', async () => {
  const { Link } = await import('react-router-dom')
  return { PrefetchLink: Link }
})
vi.mock('@/components/common/Rendezvous', () => ({
  Rendezvous: ({
    date,
    zone,
    template,
  }: {
    date: Date | string
    zone: string
    template?: (text: string) => string
  }) => {
    const text = formatInTimeZone(date, zone, 'yyyy-MM-dd HH:mm')
    return <span>{template ? template(text) : text}</span>
  },
}))
// The panel has its own test: here, what opens it and what its answers do to the table.
vi.mock('@/components/ridetemplate/ProgrammeRoutePanel', () => ({
  ProgrammeRoutePanel: ({
    target,
    onClose,
    onChosen,
  }: {
    target: { ride: { slug: string }; group: { id: string; name: string } }
    onClose: () => void
    onChosen: () => void
  }) => (
    <div data-testid="panel">
      {`${target.ride.slug} ${target.group.id} ${target.group.name}`}
      <button onClick={onClose}>fermer</button>
      <button onClick={onChosen}>choisi</button>
    </div>
  ),
}))
// Mantine's picker is a popover: a plain field holding the wall time stands in for it.
vi.mock('@/components/common/WallDateTimePicker', () => ({
  WallDateTimePicker: ({
    label,
    value,
    onChange,
  }: {
    label: string
    value?: string
    onChange: (v: string | undefined) => void
  }) => (
    <label>
      {label}
      <input value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  ),
}))

import { paths } from '@/config/paths'
import { RideProgramPage } from './RideProgramPage'

const TEMPLATE = {
  id: 'tpl1',
  slug: 'dimanche',
  name: 'Sortie du dimanche',
  nextNumber: 12,
  groupCount: 2,
  team: { slug: 'velo' },
  groups: [
    { id: 'g1', name: 'A', sortOrder: 0 },
    { id: 'g2', name: 'B', sortOrder: 1 },
  ],
  tags: [],
}

const RIDE = {
  id: 'r1',
  slug: 'sortie-du-dimanche-11',
  name: 'Sortie du dimanche #11',
  // 08:00 in Paris
  dateTime: '2026-03-01T07:00:00Z',
  timezone: 'Europe/Paris',
  status: 'DRAFT',
  permissions: { canEdit: true },
  templateId: 'tpl1',
  // A list row: the groups come in groupSummaries only.
  groups: [],
  groupSummaries: [
    { id: 'rg1', name: 'A', sortOrder: 0, routeSlug: 'monts' },
    { id: 'rg2', name: 'B', sortOrder: 1 },
  ],
}

let search = ''
function Search() {
  search = useLocation().search
  return null
}

function setup(url: string) {
  const client = new QueryClient()
  // A new element each time: the same one would let React skip the render
  const ui = () => (
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route
              path={paths.rideProgram(':teamSlug')}
              element={
                <>
                  <RideProgramPage />
                  <Search />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  const view = render(ui())
  return { rerender: () => view.rerender(ui()) }
}

// The canonical address in the tests' language, so the page never redirects away.
const PAGE = paths.rideProgram('velo')

describe('RideProgramPage (WEB-254)', () => {
  beforeEach(() => {
    state.templates = [TEMPLATE]
    state.rides = [RIDE]
    state.pastRides = []
    state.pastLoading = false
    state.mutate = vi.fn()
    state.listParams = []
    state.team = {}
  })
  afterEach(cleanup)

  it('without a template in the address, offers the templates', () => {
    setup(PAGE)
    const list = screen.getByTestId('ride-program-templates')
    expect(within(list).getByText('Sortie du dimanche')).toBeInTheDocument()
    expect(screen.queryByTestId('ride-program-form')).toBeNull()

    fireEvent.click(within(list).getByRole('button', { name: /Programmer des dates/ }))
    expect(search).toContain('template=dimanche')
    expect(screen.getByTestId('ride-program-form')).toBeInTheDocument()
  })

  it('tells two templates of the same name apart (WEB-411)', () => {
    state.templates = [
      {
        ...TEMPLATE,
        groups: [{ id: 'g1', name: 'A', sortOrder: 0, time: '08:30:00' }],
        startPlace: { name: 'Place du marché' },
      },
      { ...TEMPLATE, id: 'tpl2', slug: 'dimanche-2', groupCount: 9 },
    ]
    setup(PAGE)
    const list = screen.getByTestId('ride-program-templates')
    expect(within(list).getByText('2 groupes · Départ 08:30 · Place du marché')).toBeInTheDocument()
    expect(within(list).getByText('9 groupes')).toBeInTheDocument()
  })

  it('reads the template’s upcoming rides through the template filter', () => {
    setup(`${PAGE}?template=dimanche`)
    expect(state.listParams.at(-1)).toMatchObject({
      type: 'RIDE',
      when: 'UPCOMING',
      template: 'tpl1',
      view: 'COMPACT',
    })
  })

  const firstDate = () =>
    (screen.getByLabelText('Première date et heure') as HTMLInputElement).value

  it('with nothing upcoming, takes the day and hour of the last past ride (WEB-408)', () => {
    state.rides = []
    // Wednesday 18:30 in Paris
    state.pastRides = [{ ...RIDE, dateTime: '2026-02-11T17:30:00Z' }]
    setup(`${PAGE}?template=dimanche`)
    expect(firstDate()).toMatch(/T18:30:00$/)
    expect(new Date(`${firstDate()}Z`).getUTCDay()).toBe(3)
  })

  it('with no ride at all, takes the earliest group time of the template (WEB-408)', () => {
    state.rides = []
    state.templates = [
      {
        ...TEMPLATE,
        groups: [
          { id: 'g1', name: 'A', sortOrder: 0, time: '09:00:00' },
          { id: 'g2', name: 'B', sortOrder: 1, time: '08:45:00' },
        ],
      },
    ]
    setup(`${PAGE}?template=dimanche`)
    expect(firstDate()).toMatch(/T08:45:00$/)
  })

  it('does not set the first date before the past rides answered (WEB-408)', () => {
    state.pastLoading = true
    setup(`${PAGE}?template=dimanche`)
    expect(screen.queryByTestId('ride-program-form')).toBeNull()
  })

  it('proposes eight weeks after the last ride, and creates the checked ones', () => {
    setup(`${PAGE}?template=dimanche`)
    const dates = screen.getByTestId('ride-program-dates')
    const boxes = within(dates).getAllByRole('checkbox')
    expect(boxes).toHaveLength(8)
    expect(within(dates).getByText('2026-03-08 08:00')).toBeInTheDocument()
    expect(within(dates).getByText('2026-04-26 08:00')).toBeInTheDocument()
    expect(screen.getByTestId('ride-program-submit')).toHaveTextContent('Créer 8 brouillons')

    // A Sunday off.
    fireEvent.click(boxes[1])
    expect(screen.getByTestId('ride-program-submit')).toHaveTextContent('Créer 7 brouillons')
    fireEvent.click(screen.getByTestId('ride-program-submit'))

    expect(state.mutate).toHaveBeenCalledTimes(1)
    const [variables] = state.mutate.mock.calls[0]
    expect(variables.teamSlug).toBe('velo')
    expect(variables.templateSlug).toBe('dimanche')
    expect(variables.data.dateTimes).toHaveLength(7)
    expect(variables.data.dateTimes[0]).toBe('2026-03-08T08:00:00')
    expect(variables.data.dateTimes).not.toContain('2026-03-15T08:00:00')
  })

  it('says what of the template the drafts will not get (API-339)', () => {
    state.templates = [
      {
        ...TEMPLATE,
        groups: [{ ...TEMPLATE.groups[0], routeUnavailable: true }, TEMPLATE.groups[1]],
      },
    ]
    setup(`${PAGE}?template=dimanche`)
    expect(screen.getByTestId('ride-program-losses')).toHaveTextContent('Parcours non repris : 1')
  })

  it('says whether the drafts came with their routes (API-339)', () => {
    const shown = vi.spyOn(notifications, 'show')
    setup(`${PAGE}?template=dimanche`)
    fireEvent.click(screen.getByTestId('ride-program-submit'))
    const [, options] = state.mutate.mock.calls[0]
    const draft = (routeSlug?: string) => ({ groupSummaries: [{ routeSlug }] })
    act(() => options.onSuccess({ rides: [draft('monts'), draft('lac')] }))
    expect(shown).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: '2 brouillons créés, avec leurs parcours.' })
    )
    act(() => options.onSuccess({ rides: [draft('monts'), draft()] }))
    expect(shown).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: '2 brouillons créés : choisissez leurs parcours dans le tableau.',
      })
    )
    shown.mockRestore()
  })

  describe('scheduled publication (WEB-410)', () => {
    // The proposed dates start on 8 March: 5 days before it, at 18:00, is already past.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-03-05T09:00:00Z'))
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    const tick = () =>
      fireEvent.click(
        screen.getByRole('checkbox', { name: 'Programmer la publication de chaque sortie' })
      )
    const lines = () => screen.queryAllByTestId('ride-program-publication')
    const submit = () => screen.getByTestId('ride-program-submit')

    it('sends nothing and shows nothing while the box is off', () => {
      setup(`${PAGE}?template=dimanche`)
      expect(lines()).toHaveLength(0)
      fireEvent.click(submit())
      expect(state.mutate.mock.calls[0][0].data).not.toHaveProperty('publication')
    })

    it('says under each checked date what becomes of it, and sends the rule', () => {
      setup(`${PAGE}?template=dimanche`)
      tick()
      expect(lines()).toHaveLength(8)
      expect(lines()[0]).toHaveTextContent('est déjà passée')
      expect(lines()[1]).toHaveTextContent('Publication : 2026-03-10 18:00')
      expect(screen.getByTestId('ride-program-unscheduled')).toHaveTextContent(
        '1 sortie restera en brouillon'
      )
      expect(submit()).toBeEnabled()

      fireEvent.click(within(screen.getByTestId('ride-program-dates')).getAllByRole('checkbox')[0])
      expect(lines()).toHaveLength(7)
      expect(screen.queryByTestId('ride-program-unscheduled')).toBeNull()
      fireEvent.click(submit())
      expect(state.mutate.mock.calls[0][0].data.publication).toEqual({
        daysBefore: 5,
        time: '18:00',
      })
    })

    it('waits for a number of days and a time', () => {
      setup(`${PAGE}?template=dimanche`)
      tick()
      fireEvent.change(screen.getByLabelText('Heure de publication'), { target: { value: '' } })
      expect(screen.getByText(/Indiquez un nombre de jours/)).toBeInTheDocument()
      expect(submit()).toBeDisabled()
      fireEvent.change(screen.getByLabelText('Heure de publication'), {
        target: { value: '09:00' },
      })
      fireEvent.change(screen.getByLabelText('Jours avant la sortie'), { target: { value: '' } })
      expect(submit()).toBeDisabled()
    })

    it('counts the scheduled rides on the answer', () => {
      const shown = vi.spyOn(notifications, 'show')
      setup(`${PAGE}?template=dimanche`)
      tick()
      fireEvent.click(submit())
      const [, options] = state.mutate.mock.calls[0]
      const draft = (publishAt?: string) => ({ groupSummaries: [], publishAt })
      act(() => options.onSuccess({ rides: [draft(), draft('2026-03-10T17:00:00Z')] }))
      expect(shown).toHaveBeenLastCalledWith(
        expect.objectContaining({
          message: '2 brouillons créés, avec leurs parcours. Publication programmée : 1 sur 2.',
        })
      )
      shown.mockRestore()
    })
  })

  it('recalls in the table when a draft is published (WEB-410)', () => {
    const publishAt = '2026-02-24T17:00:00Z'
    state.rides = [
      { ...RIDE, publishAt },
      { ...RIDE, id: 'r2' },
      { ...RIDE, id: 'r3', status: 'PUBLISHED', publishAt },
    ]
    setup(`${PAGE}?template=dimanche`)
    const rows = screen.getAllByTestId('ride-program-row')
    const line = 'Publication programmée pour le 2026-02-24 18:00'
    expect(within(rows[0]).getByText(line)).toBeInTheDocument()
    expect(within(rows[1]).queryByText(line)).toBeNull()
    expect(within(rows[2]).queryByText(line)).toBeNull()
  })

  it('keeps a date left out unchecked once the others are created', () => {
    setup(`${PAGE}?template=dimanche`)
    const boxes = () => within(screen.getByTestId('ride-program-dates')).getAllByRole('checkbox')
    fireEvent.click(boxes()[1])
    fireEvent.click(screen.getByTestId('ride-program-submit'))
    const [, options] = state.mutate.mock.calls[0]
    act(() => options.onSuccess({ rides: Array(7).fill({ groupSummaries: [] }) }))
    expect(boxes()[1]).not.toBeChecked()
  })

  it('unchecks a date already in the programme, which can be checked again', () => {
    setup(`${PAGE}?template=dimanche`)
    fireEvent.change(screen.getByLabelText('Première date et heure'), {
      target: { value: '2026-03-01T08:00:00' },
    })
    expect(screen.getByTestId('ride-program-already')).toHaveTextContent('Déjà au programme')
    const first = within(screen.getByTestId('ride-program-dates')).getAllByRole('checkbox')[0]
    expect(first).not.toBeChecked()
    expect(screen.getByTestId('ride-program-submit')).toHaveTextContent('Créer 7 brouillons')

    fireEvent.click(first)
    expect(first).toBeChecked()
    expect(screen.getByTestId('ride-program-submit')).toHaveTextContent('Créer 8 brouillons')
  })

  it('adds an isolated date', () => {
    setup(`${PAGE}?template=dimanche`)
    fireEvent.change(screen.getByLabelText('Ajouter une autre date'), {
      target: { value: '2026-03-11T18:30:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Ajouter cette date/ }))
    expect(screen.getByTestId('ride-program-submit')).toHaveTextContent('Créer 9 brouillons')
    fireEvent.click(screen.getByTestId('ride-program-submit'))
    expect(state.mutate.mock.calls[0][0].data.dateTimes).toContain('2026-03-11T18:30:00')
  })

  it('shows the programme as dates × groups, with the routes to come', () => {
    setup(`${PAGE}?template=dimanche`)
    const table = screen.getByTestId('ride-program-table')
    expect(within(table).getByRole('columnheader', { name: 'A' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'B' })).toBeInTheDocument()
    const row = within(table).getByTestId('ride-program-row')
    expect(within(row).getByText('2026-03-01 08:00')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Les monts' })).toBeInTheDocument()
    expect(within(row).getByText('Parcours à venir')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: /Ouvrir la feuille/ })).toHaveAttribute(
      'href',
      expect.stringContaining('sortie-du-dimanche-11')
    )
  })

  describe('figures, speeds and what each ride lacks (WEB-254)', () => {
    // The units bind with a no-break space.
    const texts = (testId: string) =>
      screen.queryAllByTestId(testId).map((el) => el.textContent?.replace(/\s/g, ' '))
    const monts = { routeSlug: 'monts', distance: 80000, elevationGain: 650 }
    const [a, b] = RIDE.groupSummaries

    it('shows a shared route’s figures once, outside its link', () => {
      state.rides = [
        {
          ...RIDE,
          groupSummaries: [
            { ...a, ...monts },
            { ...b, ...monts },
          ],
        },
      ]
      setup(`${PAGE}?template=dimanche`)
      expect(texts('ride-program-figures')).toEqual([expect.stringMatching(/^80(,0)? km650 m$/)])
      expect(screen.getByRole('link', { name: 'Les monts' })).toBeInTheDocument()
    })

    it('shows only the figure it has, a flat route included, and nothing without any', () => {
      state.rides = [
        { ...RIDE, groupSummaries: [{ ...a, elevationGain: 0 }, b] },
        { ...RIDE, id: 'r2' },
      ]
      setup(`${PAGE}?template=dimanche`)
      expect(texts('ride-program-figures')).toEqual(['0 m'])
    })

    it('puts the template’s speed under each column, the ride’s own under « Autres groupes »', () => {
      state.templates = [
        { ...TEMPLATE, groups: [{ ...TEMPLATE.groups[0], averageSpeed: 28 }, TEMPLATE.groups[1]] },
      ]
      const other = { id: 'rg3', name: 'Découverte', sortOrder: 2, averageSpeed: 20, ...monts }
      state.rides = [{ ...RIDE, groupSummaries: [{ ...a, averageSpeed: 31 }, b, other] }]
      setup(`${PAGE}?template=dimanche`)
      expect(texts('ride-program-speed')).toEqual(['28 km/h', '20 km/h'])
      expect(screen.getByRole('columnheader', { name: /^A\s*28/ })).toBeInTheDocument()
      expect(screen.getByRole('columnheader', { name: 'B' })).toBeInTheDocument()
      expect(texts('ride-program-figures')).toHaveLength(1)
    })

    it('says how many routes are missing, or that the ride is ready', () => {
      const ready = { ...RIDE, groupSummaries: [a, { ...b, routeSlug: 'monts' }] }
      const publishAt = '2026-02-24T17:00:00Z'
      state.rides = [
        RIDE,
        { ...RIDE, id: 'r2', publishAt, groupSummaries: [{ ...a, routeSlug: undefined }, b] },
        { ...ready, id: 'r3' },
        { ...ready, id: 'r4', publishAt },
        // Not among the routes read: nothing is promised.
        { ...ready, id: 'r5', groupSummaries: [{ ...a, routeSlug: 'inconnu' }] },
      ]
      setup(`${PAGE}?template=dimanche`)
      const said = screen
        .getAllByTestId('ride-program-row')
        .map((row) => within(row).queryByTestId('ride-program-state')?.textContent)
      expect(said).toEqual([
        'Il manque 1 parcours',
        'Il manque 2 parcours',
        'Prête à publier',
        undefined,
        undefined,
      ])
    })

    it('says nothing of the routes in a team without them', () => {
      state.team = { enableRoutes: false }
      setup(`${PAGE}?template=dimanche`)
      expect(texts('ride-program-state')).toEqual([])
    })
  })

  const chooseButtons = () => screen.queryAllByRole('button', { name: /^Choisir un parcours pour/ })

  it('offers a route for each group of a draft still waiting, named by group and date', () => {
    state.rides = [
      {
        ...RIDE,
        groupSummaries: [...RIDE.groupSummaries, { id: 'rg3', name: 'Découverte', sortOrder: 2 }],
      },
    ]
    setup(`${PAGE}?template=dimanche`)
    expect(chooseButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/pour B, dim\. 1 mars/),
      expect.stringMatching(/pour Découverte, dim\. 1 mars/),
    ])
    expect(screen.getAllByText('Parcours à venir')).toHaveLength(2)
    fireEvent.click(chooseButtons()[1])
    expect(screen.getByTestId('panel')).toHaveTextContent('sortie-du-dimanche-11 rg3 Découverte')
  })

  it.each([
    ['a published ride', { status: 'PUBLISHED' }, {}],
    ['a ride the reader may not edit', { permissions: { canEdit: false } }, {}],
    ['a team without routes', {}, { enableRoutes: false }],
    ['a team without rides', {}, { enableRides: false }],
  ])('offers no route on %s, only « Parcours à venir »', (_case, ride, team) => {
    state.rides = [{ ...RIDE, ...ride }]
    state.team = team
    setup(`${PAGE}?template=dimanche`)
    expect(screen.getByText('Parcours à venir')).toBeInTheDocument()
    expect(chooseButtons()).toHaveLength(0)
  })

  it('gives the focus back to the button when the panel closes without a choice', async () => {
    setup(`${PAGE}?template=dimanche`)
    fireEvent.click(chooseButtons()[0])
    fireEvent.click(screen.getByText('fermer'))
    expect(screen.queryByTestId('panel')).toBeNull()
    await waitFor(() => expect(chooseButtons()[0]).toHaveFocus())
  })

  it('moves the focus to the route once the table shows it, in a cell shared with its neighbour', async () => {
    const view = setup(`${PAGE}?template=dimanche`)
    fireEvent.click(chooseButtons()[0])
    fireEvent.click(screen.getByText('choisi'))
    expect(screen.queryByTestId('panel')).toBeNull()
    await waitFor(() => expect(chooseButtons()[0]).toHaveFocus())

    state.rides = [
      {
        ...RIDE,
        groupSummaries: RIDE.groupSummaries.map((g) => ({ ...g, routeSlug: 'monts' })),
      },
    ]
    view.rerender()
    expect(screen.queryByText('Parcours à venir')).toBeNull()
    expect(screen.getByRole('link', { name: 'Les monts' })).toHaveFocus()
  })

  it('says when the template has no upcoming ride', () => {
    state.rides = []
    setup(`${PAGE}?template=dimanche`)
    expect(screen.getByText('Aucune sortie à venir pour ce modèle')).toBeInTheDocument()
    expect(screen.getByTestId('ride-program-form')).toBeInTheDocument()
  })

  it('without any template, leads to creating one', () => {
    state.templates = []
    setup(PAGE)
    expect(screen.getByText('Aucun modèle de sortie')).toBeInTheDocument()
  })
})
