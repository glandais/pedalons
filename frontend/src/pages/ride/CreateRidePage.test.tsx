import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import type { RideRequest } from '@/api/dto'
import type { SheetPersistence } from '@/components/ride/form/rideFormTypes'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideTemplateDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

// The leave guard needs a data router; the page is mounted under a plain one here
vi.mock('@/hooks/useLeaveGuard', () => ({
  useLeaveGuard: () => ({ dialog: null, release: vi.fn() }),
}))

const state = vi.hoisted(() => ({
  template: undefined as RideTemplateDto | undefined,
  templateLoading: false,
  templateSlugs: [] as Array<{ slug: string; enabled: boolean }>,
  mutate: vi.fn(),
  baseTemplates: [] as RideTemplateDto[],
  baseRides: [] as RideDto[],
  copyRide: undefined as RideDto | undefined,
  copyRideLoading: false,
  copyTemplates: [] as RideTemplateDto[],
  copyTemplatesLoading: false,
  copyKeep: undefined as unknown,
  copyLosses: undefined as { routes: number; leaders: number } | undefined,
  lastRides: [] as RideDto[],
  lastRidesLoading: false,
  lastRidesAsked: [] as Array<string | undefined>,
  defaults: {} as { defaultStartPlace?: { id: string }; defaultEndPlace?: { id: string } },
}))

vi.mock('@/pages/ride/rideFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/ride/rideFormData')>()),
  RECENT_RIDES_PAGE_SIZE: 5,
  useRideBaseData: (_team: string, _page: number, enabled: boolean) => ({
    templates: {
      isLoading: false,
      data: enabled
        ? { templates: state.baseTemplates, total: state.baseTemplates.length }
        : undefined,
    },
    recent: {
      isLoading: false,
      data: enabled
        ? {
            publications: state.baseRides.map((r) => ({ ...r, type: 'RIDE' })),
            total: state.baseRides.length,
          }
        : undefined,
    },
  }),
  useTemplateLastRides: (_team: string, templateId?: string) => {
    state.lastRidesAsked.push(templateId)
    return {
      rides: templateId === undefined ? [] : state.lastRides,
      loading: templateId !== undefined && state.lastRidesLoading,
    }
  },
  useRideCopyKeep: () => ({
    keep: state.copyKeep,
    loading: false,
    losses: state.copyLosses,
  }),
  useRideCopySource: (_team: string, slug?: string) => ({
    ride: {
      data: slug ? state.copyRide : undefined,
      isLoading: !!slug && state.copyRideLoading,
    },
    templates: {
      data: { templates: state.copyTemplates },
      isLoading: state.copyTemplatesLoading,
    },
  }),
  useCreateRideFormData: () => ({
    team: {
      data: {
        slug: 'velo-club',
        name: 'Vélo Club',
        role: 'ORGANIZER',
        enableRides: true,
        enableRoutes: true,
        visibility: 'PUBLIC',
        timezone: 'Europe/Paris',
        ...state.defaults,
      },
      isLoading: false,
    },
  }),
}))
vi.mock('../../api/endpoints/rides/rides', () => ({
  useCreateRide: () => ({ mutate: state.mutate, isPending: false }),
  useChangeRideSlug: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteRide: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGetRide: () => ({ data: undefined, isLoading: false }),
  getGetRideQueryKey: (team: string, slug: string) => ['ride', team, slug],
}))
vi.mock('../../api/endpoints/ride-templates/ride-templates', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/endpoints/ride-templates/ride-templates')>()),
  getGetTemplateQueryKey: (team: string, slug: string) => ['template', team, slug],
  useGetTemplate: (_team: string, slug: string, options: { query: { enabled: boolean } }) => {
    state.templateSlugs.push({ slug, enabled: options.query.enabled })
    return options.query.enabled
      ? {
          data: state.templateLoading ? undefined : state.template,
          isLoading: state.templateLoading,
        }
      : { data: undefined, isLoading: false }
  },
}))
// The page's data (templates, copies, default places): what it hands the sheet, and what the
// sheet's first save sends. The sheet's own saving is CreateRidePage.sheet.test.tsx.
vi.mock('@/pages/ride/rideSheetSave', () => ({
  saveSheetRide: (teamSlug: string, data: unknown) => {
    state.mutate({ teamSlug, data })
    return Promise.resolve({ id: 'r9', slug: 'neuve', version: 1, status: 'DRAFT', groups: [] })
  },
}))
vi.mock('../../components/ride/sheet/LazyRideSheet', () => ({
  LazyRideSheet: ({
    initialValues,
    persistence,
    timezone,
    initialLeaders,
  }: {
    initialLeaders?: Record<string, { displayName: string }>
    initialValues: {
      name: string
      dateTime: string
      groups: Array<{ name: string }>
      startPlaceId?: string
      endPlaceId?: string
    }
    persistence: SheetPersistence
    timezone?: string
  }) => (
    <div>
      <div data-testid="editor">{initialValues.name || '(vide)'}</div>
      <div data-testid="date">{initialValues.dateTime}</div>
      <div data-testid="groups">{initialValues.groups.map((g) => g.name).join(',')}</div>
      <div data-testid="zone">{timezone ?? '-'}</div>
      <div data-testid="leaders">
        {Object.values(initialLeaders ?? {})
          .map((l) => l.displayName)
          .join(',')}
      </div>
      <div data-testid="places">
        {initialValues.startPlaceId ?? '-'}|{initialValues.endPlaceId ?? '-'}
      </div>
      <button
        onClick={async () => {
          const ride = await persistence.save(initialValues as unknown as RideRequest, {
            silent: false,
          })
          if (ride) persistence.onCreated?.(ride)
        }}
      >
        submit
      </button>
    </div>
  ),
}))
vi.mock('../../components/ride/base/RideBaseScreen', () => ({
  RideBaseScreen: ({
    onContinue,
    recentPage,
    onRecentPageChange,
    base,
    onBaseChange,
  }: {
    onContinue: (choice: unknown, dateTime: string) => void
    recentPage: number
    onRecentPageChange: (page: number) => void
    base?: string
    onBaseChange: (base: string | undefined) => void
  }) => (
    <div data-testid="base-screen">
      <div data-testid="recent-page">{recentPage}</div>
      <div data-testid="base">{base ?? '-'}</div>
      <button onClick={() => onRecentPageChange(2)}>next-page</button>
      <button onClick={() => onBaseChange('ride:sortie-passee')}>base-ride</button>
      <button onClick={() => onBaseChange(undefined)}>base-default</button>
      <button
        onClick={() =>
          onContinue({ kind: 'template', template: state.baseTemplates[0] }, '2026-12-12T09:30:00')
        }
      >
        pick-template
      </button>
      <button
        onClick={() =>
          onContinue({ kind: 'ride', ride: state.baseRides[0] }, '2026-12-12T09:30:00')
        }
      >
        pick-ride
      </button>
    </div>
  ),
}))

import { CreateRidePage } from './CreateRidePage'

const TEMPLATE = {
  id: 't1',
  slug: 'sortie-du-dimanche',
  name: 'Sortie du dimanche',
  markdown: '',
  visibility: 'PUBLIC',
  status: 'DRAFT',
  tags: [],
  groups: [{ name: 'Groupe A', routeSlug: 'monts-d-or' }],
} as unknown as RideTemplateDto

function Address() {
  const { search } = useLocation()
  return <div data-testid="address">{search}</div>
}

function renderAt(url: string, routerState?: unknown, client = new QueryClient()) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter
          initialEntries={[
            {
              pathname: url.split('?')[0],
              search: url.includes('?') ? `?${url.split('?')[1]}` : '',
              state: routerState,
            },
          ]}
        >
          <Routes>
            <Route path="/teams/:teamSlug/rides/new" element={<CreateRidePage />} />
          </Routes>
          <Address />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('CreateRidePage — « Créer depuis un modèle »', () => {
  beforeEach(() => {
    state.template = TEMPLATE
    state.templateLoading = false
    state.templateSlugs = []
    state.mutate = vi.fn()
    state.baseTemplates = []
    state.baseRides = []
  })
  afterEach(cleanup)

  it('fills the form from the template named in the URL (mobile dashboard)', () => {
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(state.templateSlugs).toContainEqual({ slug: 'sortie-du-dimanche', enabled: true })
    expect(screen.getByTestId('editor').textContent).toBe('Sortie du dimanche')
  })

  it('waits for the template rather than showing an empty form', () => {
    state.templateLoading = true
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('falls back to the plain form when the template cannot be read', () => {
    state.template = undefined
    renderAt('/teams/velo-club/rides/new?template=disparu')

    expect(screen.getByTestId('editor').textContent).toBe('(vide)')
  })

  it('numbers the ride when the template counts its rides (API-108)', () => {
    state.template = { ...TEMPLATE, nextNumber: 42 }
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(screen.getByTestId('editor').textContent).toBe('Sortie du dimanche #42')
  })

  it('prefers the router state, and then reads nothing', () => {
    renderAt('/teams/velo-club/rides/new', { template: { ...TEMPLATE, name: 'Depuis le web' } })

    expect(state.templateSlugs.every((c) => !c.enabled)).toBe(true)
    expect(screen.getByTestId('editor').textContent).toBe('Depuis le web')
  })

  it("carries a group's practice from the template into the creation request", () => {
    state.template = {
      ...TEMPLATE,
      groups: [{ name: 'Groupe A', practice: 'MTB' }],
    } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    fireEvent.click(screen.getByText('submit'))

    expect(state.mutate).toHaveBeenCalledTimes(1)
    expect(state.mutate.mock.calls[0][0].data.groups[0].practice).toBe('MTB')
  })

  it('copies the routes and captains the template keeps, and says what it cannot (API-339)', () => {
    state.template = {
      ...TEMPLATE,
      groups: [
        { name: 'A', routeSlug: 'monts', leader: { id: 'u1', displayName: 'Léa' } },
        { name: 'B', routeUnavailable: true, leaderUnavailable: true },
      ],
    } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(screen.getByTestId('leaders').textContent).toBe('Léa')
    expect(screen.getByTestId('ride-template-losses')).toBeTruthy()
    fireEvent.click(screen.getByText('submit'))
    const groups = state.mutate.mock.calls[0][0].data.groups
    expect(groups[0]).toMatchObject({ routeSlug: 'monts', leaderId: 'u1' })
    expect(groups[1].routeSlug).toBeUndefined()
  })

  it("prefills the ride's start and end places from the template", () => {
    state.template = {
      ...TEMPLATE,
      startPlace: { id: 'p1', name: 'Place' },
      endPlace: { id: 'p2', name: 'Parc' },
    } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    fireEvent.click(screen.getByText('submit'))

    const data = state.mutate.mock.calls[0][0].data
    expect(data.startPlaceId).toBe('p1')
    expect(data.endPlaceId).toBe('p2')
  })
})

describe('CreateRidePage — the day proposed for a template without ?date= (WEB-408)', () => {
  const url = '/teams/velo-club/rides/new?template=sortie-du-dimanche'
  const date = () => screen.getByTestId('date').textContent!
  beforeEach(() => {
    state.template = {
      ...TEMPLATE,
      groups: [
        { name: 'A', sortOrder: 0, time: '09:00:00' },
        { name: 'B', sortOrder: 1, time: '08:30:00' },
      ],
    } as unknown as RideTemplateDto
    state.templateLoading = false
    state.lastRides = []
    state.lastRidesLoading = false
    state.lastRidesAsked = []
  })
  afterEach(() => {
    cleanup()
    state.lastRides = []
    state.lastRidesLoading = false
  })

  it('is a Sunday at the earliest group time', () => {
    renderAt(url)
    expect(date()).toMatch(/T08:30:00$/)
    expect(new Date(`${date()}Z`).getUTCDay()).toBe(0)
  })

  it("takes the weekday and hour of the template's last ride", () => {
    // Wednesday 18:15 in Paris
    state.lastRides = [
      { templateId: 't1', dateTime: '2026-02-11T17:15:00Z', timezone: 'Europe/Paris' } as RideDto,
    ]
    renderAt(url)
    expect(date()).toMatch(/T18:15:00$/)
    expect(new Date(`${date()}Z`).getUTCDay()).toBe(3)
  })

  it("asks for the past rides by the template's id, not its name (WEB-419)", () => {
    renderAt(url)
    expect(new Set(state.lastRidesAsked)).toEqual(new Set(['t1']))
  })

  it('waits for the past rides before the editor is seeded', () => {
    state.lastRidesLoading = true
    renderAt(url)
    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('keeps ?date= without reading them', () => {
    state.lastRidesLoading = true
    renderAt(`${url}&date=2026-12-12T09:30`)
    expect(date()).toBe('2026-12-12T09:30:00')
    expect(new Set(state.lastRidesAsked)).toEqual(new Set([undefined]))
  })
})

describe('CreateRidePage — the team default places', () => {
  beforeEach(() => {
    state.template = TEMPLATE
    state.templateLoading = false
    state.templateSlugs = []
    state.baseTemplates = []
    state.baseRides = []
    state.defaults = { defaultStartPlace: { id: 'ts' }, defaultEndPlace: { id: 'te' } }
  })
  afterEach(() => {
    cleanup()
    state.defaults = {}
  })

  it('prefills a new ride with the default start and end', () => {
    renderAt('/teams/velo-club/rides/new?blank=1')
    expect(screen.getByTestId('places').textContent).toBe('ts|te')
  })

  it('leaves them empty when the team has none', () => {
    state.defaults = {}
    renderAt('/teams/velo-club/rides/new?blank=1')
    expect(screen.getByTestId('places').textContent).toBe('-|-')
  })

  it('a ride from a template without places gets none of the defaults', () => {
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')
    expect(screen.getByTestId('places').textContent).toBe('-|-')
  })

  it("a ride from a template takes only the template's places", () => {
    state.template = { ...TEMPLATE, startPlace: { id: 'tpl-s' } } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')
    expect(screen.getByTestId('places').textContent).toBe('tpl-s|-')
  })
})

const RECENT = {
  id: 'r1',
  slug: 'sortie-passee',
  name: 'Social ride #47',
  // Saturday in Paris
  dateTime: '2026-11-28T08:30:00Z',
  timezone: 'Asia/Tokyo',
  visibility: 'PUBLIC',
  status: 'PUBLISHED',
  templateId: 't1',
  media: { markdown: 'Texte', assets: {} },
  tags: [],
  groups: [
    { id: 'g1', name: 'Groupe A', sortOrder: 0, routeSlug: 'monts', leader: { id: 'u1' } },
    { id: 'g2', name: 'Groupe B', sortOrder: 1 },
  ],
} as unknown as RideDto

describe('CreateRidePage — « Sur quelle base »', () => {
  beforeEach(() => {
    state.template = TEMPLATE
    state.templateLoading = false
    state.templateSlugs = []
    state.mutate = vi.fn()
    state.baseTemplates = [TEMPLATE]
    state.baseRides = [RECENT]
    state.copyRide = RECENT
    state.copyRideLoading = false
    state.copyTemplates = []
    state.copyTemplatesLoading = false
  })
  afterEach(cleanup)

  it('shows the screen, not the editor, on a bare address', () => {
    renderAt('/teams/velo-club/rides/new')
    expect(screen.getByTestId('base-screen')).toBeTruthy()
    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('opens the blank editor straight away when there is nothing to start from', () => {
    state.baseTemplates = []
    state.baseRides = []
    renderAt('/teams/velo-club/rides/new')
    expect(screen.queryByTestId('base-screen')).toBeNull()
    expect(screen.getByTestId('editor').textContent).toBe('(vide)')
  })

  it('skips the screen when a template is named', () => {
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')
    expect(screen.queryByTestId('base-screen')).toBeNull()
    renderAt('/teams/velo-club/rides/new', { template: TEMPLATE })
    expect(screen.getAllByTestId('editor')).toHaveLength(2)
  })

  it('hides « Changer de base » when there was nothing to start from', () => {
    state.baseTemplates = []
    state.baseRides = []
    renderAt('/teams/velo-club/rides/new')
    expect(screen.queryByText('rides.create.changeBase')).toBeNull()
    cleanup()
    renderAt('/teams/velo-club/rides/new?blank=1')
    expect(screen.getByText('rides.create.changeBase')).toBeTruthy()
  })

  it('keeps the base picked in the address, with the page it is on (WEB-270)', () => {
    renderAt('/teams/velo-club/rides/new?p=1')
    fireEvent.click(screen.getByText('base-ride'))
    expect(screen.getByTestId('base').textContent).toBe('ride:sortie-passee')
    expect(screen.getByTestId('recent-page').textContent).toBe('1')
    // Another page keeps the base
    fireEvent.click(screen.getByText('next-page'))
    expect(screen.getByTestId('base').textContent).toBe('ride:sortie-passee')
    expect(screen.getByTestId('recent-page').textContent).toBe('2')
    fireEvent.click(screen.getByText('base-default'))
    expect(screen.getByTestId('address').textContent).toBe('?p=2')
  })

  it('« Changer de base » goes back to the base and the page it was picked on (WEB-270)', () => {
    renderAt('/teams/velo-club/rides/new?p=1')
    fireEvent.click(screen.getByText('pick-ride'))
    expect(screen.getByTestId('address').textContent).toBe(
      '?from=sortie-passee&date=2026-12-12T09:30:00&p=1'
    )
    fireEvent.click(screen.getByText('rides.create.changeBase'))
    expect(screen.getByTestId('base').textContent).toBe('ride:sortie-passee')
    expect(screen.getByTestId('recent-page').textContent).toBe('1')
  })

  it('« Changer de base » goes back to a template or a blank ride too (WEB-270)', () => {
    const at = (url: string, routerState?: unknown) => {
      renderAt(`/teams/velo-club/rides/new${url}`, routerState)
      fireEvent.click(screen.getByText('rides.create.changeBase'))
      const base = screen.getByTestId('base').textContent
      cleanup()
      return base
    }
    expect(at('?template=sortie-du-dimanche')).toBe('template:sortie-du-dimanche')
    expect(at('', { template: TEMPLATE })).toBe('template:sortie-du-dimanche')
    expect(at('?blank=1')).toBe('blank')
  })

  it('opens a blank form on ?blank=1 at ?date=', () => {
    renderAt('/teams/velo-club/rides/new?blank=1&date=2026-12-12T09:30')
    expect(screen.getByTestId('editor').textContent).toBe('(vide)')
    expect(screen.getByTestId('date').textContent).toBe('2026-12-12T09:30:00')
  })

  it('copies the ride of ?from=, keeping its zone and sending its template id', () => {
    state.copyTemplates = [{ ...TEMPLATE, id: 't1', name: 'Social ride', nextNumber: 48 }]
    renderAt('/teams/velo-club/rides/new?from=sortie-passee&date=2026-12-12T09:30')
    expect(screen.getByTestId('editor').textContent).toBe('Social ride #48')
    expect(screen.getByTestId('groups').textContent).toBe('Groupe A,Groupe B')
    expect(screen.getByTestId('zone').textContent).toBe('Asia/Tokyo')
    expect(screen.getByTestId('date').textContent).toBe('2026-12-12T09:30:00')

    fireEvent.click(screen.getByText('submit'))
    const data = state.mutate.mock.calls[0][0].data
    expect(data.templateId).toBe('t1')
    expect(data.status).toBe('DRAFT')
    expect(data.groups[0].leaderId).toBe('u1')
  })

  it('keeps the original name and does not attach the copy when the template is not found (WEB-269)', () => {
    state.copyTemplates = [{ ...TEMPLATE, id: 'autre', nextNumber: 9 }]
    renderAt('/teams/velo-club/rides/new?from=sortie-passee')
    expect(screen.getByTestId('editor').textContent).toBe('Social ride #47')
    fireEvent.click(screen.getByText('submit'))
    expect(state.mutate.mock.calls[0][0].data.templateId).toBeUndefined()
  })

  it('clears the routes and captains that are gone, and says so (WEB-271)', () => {
    state.copyKeep = { routeSlugs: new Set<string>(), leaderIds: new Set<string>() }
    state.copyLosses = { routes: 1, leaders: 1 }
    renderAt('/teams/velo-club/rides/new?from=sortie-passee')
    expect(screen.getByTestId('ride-copy-losses').textContent).toContain(
      'rides.create.copyLosses.routes'
    )
    fireEvent.click(screen.getByText('submit'))
    const group = state.mutate.mock.calls[0][0].data.groups[0]
    expect(group.routeSlug).toBeUndefined()
    expect(group.leaderId).toBeUndefined()
    state.copyKeep = undefined
    state.copyLosses = undefined
  })

  it('gives a ride copied from a ride with no group one group (WEB-271)', () => {
    state.copyRide = { ...RECENT, groups: [] } as unknown as RideDto
    renderAt('/teams/velo-club/rides/new?from=sortie-passee')
    expect(screen.getByTestId('groups').textContent).toBe('rides.create.form.groups.defaultName')
  })

  it('keeps the page of the recent rides in the address (WEB-270)', () => {
    renderAt('/teams/velo-club/rides/new?p=1')
    expect(screen.getByTestId('recent-page').textContent).toBe('1')
    fireEvent.click(screen.getByText('next-page'))
    expect(screen.getByTestId('recent-page').textContent).toBe('2')
  })

  it('numbers the copy from its template when it is found', () => {
    state.copyTemplates = [{ ...TEMPLATE, id: 't1', name: 'Social ride', nextNumber: 48 }]
    renderAt('/teams/velo-club/rides/new?from=sortie-passee')
    expect(screen.getByTestId('editor').textContent).toBe('Social ride #48')
  })

  it('waits for the templates of the copied ride before showing the editor', () => {
    state.copyTemplatesLoading = true
    renderAt('/teams/velo-club/rides/new?from=sortie-passee')
    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('falls back to the blank form when the ride cannot be read', () => {
    state.copyRide = undefined
    renderAt('/teams/velo-club/rides/new?from=disparue')
    expect(screen.getByTestId('editor').textContent).toBe('(vide)')
  })

  it('remounts the editor on the template picked on the screen', () => {
    renderAt('/teams/velo-club/rides/new')
    fireEvent.click(screen.getByText('pick-template'))

    expect(screen.queryByTestId('base-screen')).toBeNull()
    expect(screen.getByTestId('editor').textContent).toBe('Sortie du dimanche')
    expect(screen.getByTestId('date').textContent).toBe('2026-12-12T09:30:00')
  })

  it('hands the template picked to the editor through the cache, not the router state', () => {
    const client = new QueryClient()
    renderAt('/teams/velo-club/rides/new', undefined, client)
    fireEvent.click(screen.getByText('pick-template'))
    expect(client.getQueryData(['template', 'velo-club', TEMPLATE.slug])).toEqual(TEMPLATE)
  })

  it('refreshes the templates once a ride made from one is created (the number moved)', async () => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche', undefined, client)
    fireEvent.click(screen.getByText('submit'))
    await waitFor(() => expect(invalidate).toHaveBeenCalled())

    const predicates = invalidate.mock.calls
      .map(
        ([filters]) =>
          (filters as { predicate?: (q: { queryKey: unknown[] }) => boolean }).predicate
      )
      .filter((p): p is NonNullable<typeof p> => !!p)
    const hits = (key: unknown[]) => predicates.some((p) => p({ queryKey: key }))
    expect(hits(['/api/teams/velo-club/ride-templates', { page: 0, size: 50 }])).toBe(true)
    expect(hits(['/api/teams/velo-club/ride-templates/sortie-du-dimanche'])).toBe(true)
    expect(hits(['/api/teams/autre/ride-templates'])).toBe(false)
  })

  it('leaves the templates alone when the ride has none', async () => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    renderAt('/teams/velo-club/rides/new?blank=1', undefined, client)
    fireEvent.click(screen.getByText('submit'))
    await waitFor(() => expect(invalidate).toHaveBeenCalled())
    const templateHits = invalidate.mock.calls.filter(([filters]) =>
      (filters as { predicate?: (q: { queryKey: unknown[] }) => boolean }).predicate?.({
        queryKey: ['/api/teams/velo-club/ride-templates'],
      })
    )
    expect(templateHits).toHaveLength(0)
  })

  it('opens the ride picked on the screen as a copy', () => {
    renderAt('/teams/velo-club/rides/new')
    fireEvent.click(screen.getByText('pick-ride'))

    expect(screen.getByTestId('editor').textContent).toBe('Social ride #47')
    expect(screen.getByTestId('zone').textContent).toBe('Asia/Tokyo')
  })
})
