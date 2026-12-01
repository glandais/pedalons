import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideRequest, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const point = (lng: number, lat: number) => ({ type: 'Point', coordinates: [lng, lat] })

const state = vi.hoisted(() => ({
  places: {} as Record<string, unknown>,
  routes: {} as Record<string, unknown>,
  bulk: [] as Array<Record<string, unknown>>,
  weatherCalls: [] as Array<{ point: unknown; at: unknown }>,
  picker: undefined as Record<string, unknown> | undefined,
  create: undefined as Record<string, unknown> | undefined,
  generator: undefined as Record<string, unknown> | undefined,
  derive: undefined as Record<string, unknown> | undefined,
  edit: undefined as Record<string, unknown> | undefined,
}))

vi.mock('@/api/endpoints/places/places', () => ({
  useGetPlace: (_team: string, id: string) => ({ data: state.places[id], isError: false }),
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useCreateRoute: () => ({ mutateAsync: vi.fn() }),
  useGetRoute: (_team: string, slug: string, o?: { query?: { enabled?: boolean } }) => ({
    data: o?.query?.enabled === false ? undefined : state.routes[slug],
    isError: false,
  }),
}))
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({
    data: { routes: state.bulk },
    isLoading: false,
    isFetching: false,
    failedSlugs: new Set<string>(),
  }),
}))
vi.mock('@/hooks/useEventTimezone', () => ({
  chainCandidate: () => null,
  zoneSource: () => undefined,
  useZoneResolver: () => () => null,
  useLastKnown: (v: string) => v,
}))
vi.mock('@/hooks/useZoneMention', () => ({ useZoneMention: () => undefined }))
vi.mock('@/hooks/useDepartureWeather', () => ({
  useDepartureWeather: (_team: string, p: unknown, at: unknown) => {
    state.weatherCalls.push({ point: p, at })
    return p && at ? { kind: 'loading' } : { kind: 'idle' }
  },
  departureWind: () => 'WEST',
}))
vi.mock('./RideFormWeather', () => ({
  RideFormWeather: ({ source, state: s }: { source: string; state: { kind: string } }) =>
    s.kind === 'idle' ? null : <div data-testid="weather">{source}</div>,
}))
vi.mock('../common/PlaceSelect', () => ({ PlaceSelect: () => null }))
vi.mock('../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('../common/TeamMemberAutocomplete', () => ({ TeamMemberAutocomplete: () => null }))
vi.mock('@/components/tag', () => ({ TagPicker: () => null }))
vi.mock('@/components/visibility/VisibilitySelector', () => ({ VisibilitySelector: () => null }))
vi.mock('@/components/common/WallDateTimePicker', () => ({ WallDateTimePicker: () => null }))
vi.mock('../route/RoutePreview', () => ({
  RoutePreview: ({ actions }: { actions?: React.ReactNode }) => (
    <div data-testid="preview">{actions}</div>
  ),
  RoutePreviewCard: ({
    route,
    actions,
  }: {
    route?: { name: string }
    actions?: React.ReactNode
  }) => (
    <div data-testid="group-preview">
      <span>{route?.name}</span>
      {actions}
    </div>
  ),
}))
vi.mock('../route/RoutePickerModal', () => ({
  RoutePickerModal: (props: Record<string, unknown>) => {
    state.picker = props
    return null
  },
}))
vi.mock('../route/CreateRouteModal', () => ({
  CreateRouteModal: (props: Record<string, unknown>) => {
    state.create = props
    return null
  },
}))
vi.mock('../route/EditRouteModal', () => ({
  EditRouteModal: (props: Record<string, unknown>) => {
    state.edit = props
    return null
  },
}))
vi.mock('../routeGenerator/RouteGeneratorModal', () => ({
  RouteGeneratorModal: (props: Record<string, unknown>) => {
    state.generator = props
    return null
  },
}))
vi.mock('../routeRetouch/RouteDeriveModal', () => ({
  RouteDeriveModal: (props: Record<string, unknown>) => {
    state.derive = props
    return null
  },
}))
vi.mock('./RealignEndButton', () => ({
  RealignEndButton: (props: { testId: string; onRealign: (offer: unknown) => void }) => (
    <button data-testid={props.testId} onClick={() => props.onRealign({ available: true })}>
      realign
    </button>
  ),
}))
vi.mock('./routeMenu/RideRouteMenu', () => ({
  RideRouteMenu: (props: {
    testId: string
    onSelect: () => void
    onGenerate?: () => void
    onDraw: () => void
    sameAs?: Array<{ key: string; routeSlug: string; label: string }>
    onSameAs?: (s: { key: string; routeSlug: string; label: string }) => void
  }) => (
    <div data-testid={props.testId}>
      <button onClick={props.onSelect}>{props.testId}-select</button>
      <button onClick={props.onGenerate}>{props.testId}-generate</button>
      <button onClick={props.onDraw}>{props.testId}-draw</button>
      {props.sameAs?.map((s) => (
        <button key={s.key} title={s.label} onClick={() => props.onSameAs?.(s)}>
          {props.testId}-same-{s.key}
        </button>
      ))}
    </div>
  ),
}))

import { defaultMedia } from '@/lib/apiUtils'
import { RideEditor } from './RideEditor'

const team = {
  slug: 'velo-club',
  name: 'Vélo Club',
  role: 'ORGANIZER',
  enableRides: true,
  enableRoutes: true,
  visibility: 'PUBLIC',
  timezone: 'Europe/Paris',
} as unknown as TeamDetailDto

const baseValues = (over: Partial<RideRequest> = {}): RideRequest =>
  ({
    name: 'Sortie du dimanche',
    media: defaultMedia(),
    dateTime: '2030-05-05T09:00:00',
    visibility: 'PUBLIC',
    status: 'PUBLISHED',
    tagIds: [],
    groups: [
      { name: 'Groupe A', practice: 'GRAVEL' },
      { name: 'Groupe B', routeSlug: 'r-b' },
    ],
    ...over,
  }) as unknown as RideRequest

function renderEditor(values: RideRequest, onSubmit = vi.fn()) {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RideEditor
          team={team}
          teamSlug="velo-club"
          allowedVisibilities={['PUBLIC']}
          initialValues={values}
          onSubmit={onSubmit}
          onCancel={vi.fn()}
          isPending={false}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
  return { onSubmit }
}

beforeEach(() => {
  state.places = { p1: { geometry: point(4.8, 45.7) } }
  state.routes = {}
  state.bulk = []
  state.weatherCalls = []
  state.picker = state.create = state.generator = state.derive = state.edit = undefined
})
afterEach(cleanup)

describe('RideEditor, actions on a chosen route (WEB-238)', () => {
  const canEdit = { canEdit: true, canDelete: true }

  it('opens the ride route in a new tab and edits it in a dialog', () => {
    state.routes = { 'r-ride': { slug: 'r-ride', permissions: canEdit } }
    renderEditor(baseValues({ routeSlug: 'r-ride' }))
    const view = screen.getByTestId('ride-route-view')
    expect(view.getAttribute('href')).toContain('/r-ride')
    expect(view.getAttribute('target')).toBe('_blank')
    expect(state.edit?.routeSlug).toBeNull()
    fireEvent.click(screen.getByTestId('ride-route-edit'))
    expect(state.edit?.routeSlug).toBe('r-ride')
    const close = state.edit!.onClose as () => void
    act(() => close())
    expect(state.edit?.routeSlug).toBeNull()
  })

  it('edits a group route', () => {
    state.bulk = [{ slug: 'r-b', name: 'B', permissions: canEdit }]
    renderEditor(baseValues())
    expect(screen.getByTestId('group-route-1-view')).toBeTruthy()
    expect(screen.queryByTestId('group-route-0-view')).toBeNull()
    fireEvent.click(screen.getByTestId('group-route-1-edit'))
    expect(state.edit?.routeSlug).toBe('r-b')
  })

  it('shows a group route with the same card as the ride’s, from the bulk read (WEB-239)', () => {
    state.bulk = [{ slug: 'r-b', name: 'Boucle B', permissions: canEdit }]
    renderEditor(baseValues())
    const cards = screen.getAllByTestId('group-preview')
    expect(cards).toHaveLength(1)
    expect(cards[0].textContent).toContain('Boucle B')
  })

  it('carries open, edit and remove inside the card; removing takes the route off (WEB-240)', async () => {
    state.routes = { 'r-ride': { slug: 'r-ride', permissions: canEdit } }
    state.bulk = [{ slug: 'r-b', name: 'Boucle B', permissions: canEdit }]
    const { onSubmit } = renderEditor(baseValues({ routeSlug: 'r-ride' }))
    const rideCard = screen.getByTestId('preview')
    for (const action of ['view', 'edit', 'remove']) {
      expect(rideCard.querySelector(`[data-testid="ride-route-${action}"]`)).toBeTruthy()
    }
    const groupCard = screen.getByTestId('group-preview')
    // The ride has a route: removing the group's own rides the ride's
    const groupRemove = groupCard.querySelector('[data-testid="group-route-1-remove"]')!
    expect(groupRemove.getAttribute('aria-label')).toBe('Rouler celui de la sortie')
    fireEvent.click(groupRemove)
    fireEvent.click(screen.getByTestId('ride-route-remove'))
    expect(screen.queryByTestId('preview')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].routeSlug).toBeUndefined()
    expect(onSubmit.mock.calls[0][0].groups[1].routeSlug).toBeUndefined()
  })

  it('offers no edit on a route the backend does not let the caller edit', () => {
    state.bulk = [{ slug: 'r-b', name: 'B', permissions: { canEdit: false, canDelete: false } }]
    renderEditor(baseValues())
    expect(screen.getByTestId('group-route-1-view')).toBeTruthy()
    expect(screen.queryByTestId('group-route-1-edit')).toBeNull()
  })
})

describe('RideEditor, « Recaler l’arrivée » (WEB-242)', () => {
  const canEdit = { canEdit: true, canDelete: true }

  it('offers it under a route ending away from the ride’s finish, and opens the retouch on it', () => {
    state.places = { p1: { geometry: point(4.8, 45.7) }, p2: { geometry: point(4.9, 45.7) } }
    // Starts on the place, ends ~200 m from the finish: over the 100 m threshold
    state.routes = {
      'r-ride': {
        slug: 'r-ride',
        permissions: canEdit,
        start: point(4.8, 45.7),
        end: point(4.9026, 45.7),
      },
    }
    renderEditor(baseValues({ routeSlug: 'r-ride', startPlaceId: 'p1', endPlaceId: 'p2' }))
    expect(screen.getByTestId('route-gap-notice')).toBeTruthy()
    fireEvent.click(screen.getByTestId('ride-route-realign'))
    expect(state.derive).toMatchObject({
      routeSlug: 'r-ride',
      variant: 'realign',
      endPlaceId: 'p2',
    })
    expect(state.derive?.onEdit).toBeTypeOf('function')
  })

  it('targets the start place for a loop, and offers nothing when only the start is away', () => {
    state.places = { p1: { geometry: point(4.8, 45.7) } }
    state.bulk = [
      {
        slug: 'r-b',
        name: 'B',
        permissions: canEdit,
        start: point(4.81, 45.7),
        end: point(4.8, 45.7),
      },
      {
        slug: 'r-c',
        name: 'C',
        permissions: canEdit,
        start: point(4.8, 45.7),
        end: point(4.81, 45.7),
      },
    ]
    renderEditor(
      baseValues({
        startPlaceId: 'p1',
        groups: [
          { name: 'Groupe A', routeSlug: 'r-b' },
          { name: 'Groupe B', routeSlug: 'r-c' },
        ],
      } as Partial<RideRequest>)
    )
    expect(screen.queryByTestId('group-route-0-realign')).toBeNull()
    fireEvent.click(screen.getByTestId('group-route-1-realign'))
    expect(state.derive).toMatchObject({ routeSlug: 'r-c', variant: 'realign', endPlaceId: 'p1' })
  })
})

describe('RideEditor, route menu and practice', () => {
  it('sends the practice picked for a group', async () => {
    const { onSubmit } = renderEditor(baseValues())
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].groups[0].practice).toBe('GRAVEL')
  })

  it('copies the route of another group with « Même parcours que »', async () => {
    const { onSubmit } = renderEditor(baseValues())
    fireEvent.click(screen.getByText('group-route-menu-0-same-1'))
    // The first group now has the route of the second one, so it no longer offers it.
    expect(screen.queryByText('group-route-menu-0-same-1')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].groups[0].routeSlug).toBe('r-b')
  })

  it('names the ride and the groups riding the same route on one line (WEB-241)', () => {
    renderEditor(
      baseValues({
        routeSlug: 'r-b',
        groups: [
          { name: 'Groupe A' },
          { name: 'Groupe B', routeSlug: 'r-b' },
          { name: 'Groupe C', routeSlug: 'r-b' },
          { name: 'Groupe D', routeSlug: 'r-d' },
        ],
      } as Partial<RideRequest>)
    )
    const lines = screen
      .getAllByText(/^group-route-menu-0-same-/)
      .map((el) => [el.textContent, el.getAttribute('title')])
    expect(lines).toEqual([
      ['group-route-menu-0-same-ride', 'La sortie, Groupe B et Groupe C'],
      ['group-route-menu-0-same-3', 'Groupe D'],
    ])
    // A group riding one of them is not offered its own route
    expect(
      screen.getAllByText(/^group-route-menu-1-same-/).map((el) => el.getAttribute('title'))
    ).toEqual(['Groupe D'])
  })

  it('opens the drawing dialog with the profile and surface of the practice', () => {
    renderEditor(baseValues())
    fireEvent.click(screen.getByText('group-route-menu-0-draw'))
    expect(state.create).toMatchObject({
      isOpen: true,
      initialDraw: true,
      initialProfile: 'GRAVEL',
      initialSurfaceType: 'GRAVEL',
    })
  })

  it('opens the generator from the start place with the practice type', () => {
    renderEditor(baseValues({ startPlaceId: 'p1' }))
    fireEvent.click(screen.getByText('group-route-menu-0-generate'))
    expect(state.generator).toMatchObject({
      opened: true,
      initialParams: { start: { lat: 45.7, lng: 4.8 }, type: 'GRAVEL' },
    })
  })

  it('tells the generator which ride places have no position', () => {
    state.places = {
      p1: { name: 'Gare', geometry: point(4.8, 45.7) },
      p2: { name: 'Col' },
    }
    renderEditor(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    fireEvent.click(screen.getByText('group-route-menu-0-generate'))
    expect(state.generator).toMatchObject({
      initialParams: { start: { lat: 45.7, lng: 4.8 }, unplaced: { end: 'Col' } },
    })
    expect((state.generator!.initialParams as { end?: unknown }).end).toBeUndefined()
  })

  it('tells the picker the practice, the subject and the wind of the target group', () => {
    renderEditor(baseValues({ startPlaceId: 'p1' }))
    fireEvent.click(screen.getByText('group-route-menu-0-select'))
    expect(state.picker).toMatchObject({
      isOpen: true,
      context: {
        practice: 'GRAVEL',
        subject: { kind: 'group', name: 'Groupe A' },
        wind: 'WEST',
        canSortByLastUsed: true,
        start: { lat: 45.7, lng: 4.8 },
      },
    })
  })

  it('shows the gap when a group route starts far from the start place', () => {
    state.bulk = [{ slug: 'r-b', name: 'B', start: point(5.8, 45.7), end: point(5.8, 45.7) }]
    renderEditor(baseValues({ startPlaceId: 'p1' }))
    expect(screen.getByTestId('route-gap-notice')).toBeTruthy()
  })

  it('shows no forecast without a place or a route', () => {
    renderEditor(baseValues())
    expect(screen.queryByTestId('weather')).toBeNull()
    expect(state.weatherCalls.every((c) => c.point === undefined)).toBe(true)
  })

  it('shows the forecast of the start place', () => {
    renderEditor(baseValues({ startPlaceId: 'p1' }))
    expect(screen.getByTestId('weather').textContent).toBe('startPlace')
  })
})
