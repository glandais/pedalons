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
vi.mock('../RideFormWeather', () => ({
  RideFormWeather: ({ source, state: s }: { source: string; state: { kind: string } }) =>
    s.kind === 'idle' ? null : <div data-testid="weather">{source}</div>,
}))
vi.mock('../../common/PlaceSelect', () => ({ PlaceSelect: () => null }))
vi.mock('../../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('../../common/TeamMemberAutocomplete', () => ({ TeamMemberAutocomplete: () => null }))
vi.mock('@/components/tag', () => ({ TagPicker: () => null }))
vi.mock('@/components/visibility/VisibilitySelector', () => ({ VisibilitySelector: () => null }))
vi.mock('@/components/common/WallDateTimePicker', () => ({ WallDateTimePicker: () => null }))
vi.mock('../../route/RoutePreview', () => ({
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
vi.mock('../../route/RoutePickerModal', () => ({
  RoutePickerModal: (props: Record<string, unknown>) => {
    state.picker = props
    return null
  },
}))
vi.mock('../../route/CreateRouteModal', () => ({
  CreateRouteModal: (props: Record<string, unknown>) => {
    state.create = props
    return null
  },
}))
vi.mock('../../route/EditRouteModal', () => ({
  EditRouteModal: (props: Record<string, unknown>) => {
    state.edit = props
    return null
  },
}))
vi.mock('../../routeGenerator/RouteGeneratorModal', () => ({
  RouteGeneratorModal: (props: Record<string, unknown>) => {
    state.generator = props
    return null
  },
}))
vi.mock('../../routeRetouch/RouteDeriveModal', () => ({
  RouteDeriveModal: (props: Record<string, unknown>) => {
    state.derive = props
    return null
  },
}))
vi.mock('../RealignEndButton', () => ({
  RealignEndButton: (props: { testId: string; onRealign: (offer: unknown) => void }) => (
    <button
      type="button"
      data-testid={props.testId}
      onClick={() => props.onRealign({ available: true })}
    >
      realign
    </button>
  ),
}))
vi.mock('../routeMenu/RideRouteMenu', () => ({
  RideRouteMenu: (props: {
    testId: string
    onSelect: () => void
    onGenerate?: () => void
    onDraw: () => void
    selectLabel?: string
    compactLabel?: string
    sameAs?: Array<{ key: string; routeSlug: string; label: string }>
    onSameAs?: (s: { key: string; routeSlug: string; label: string }) => void
  }) => (
    <div data-testid={props.testId}>
      <span data-testid={`${props.testId}-label`}>{props.selectLabel ?? props.compactLabel}</span>
      {props.compactLabel && <span data-testid={`${props.testId}-compact`} />}
      <button type="button" onClick={props.onSelect}>
        {props.testId}-select
      </button>
      <button type="button" onClick={props.onGenerate}>
        {props.testId}-generate
      </button>
      <button type="button" onClick={props.onDraw}>
        {props.testId}-draw
      </button>
      {props.sameAs?.map((s) => (
        <button type="button" key={s.key} title={s.label} onClick={() => props.onSameAs?.(s)}>
          {props.testId}-same-{s.key}
        </button>
      ))}
    </div>
  ),
}))

import { defaultMedia } from '@/lib/apiUtils'
import { RideSheet } from './RideSheet'

const team = {
  slug: 'velo-club',
  name: 'Vélo Club',
  role: 'ORGANIZER',
  enableRides: true,
  enableRoutes: true,
  enableGroupCapacity: true,
  enableGroupLeader: true,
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
      { name: 'Groupe A', routeSlug: 'r-b' },
      { name: 'Groupe B', routeSlug: 'r-b' },
      { name: 'Groupe C' },
    ],
    ...over,
  }) as unknown as RideRequest

function renderSheet(
  values: RideRequest,
  onSubmit = vi.fn(),
  extra: { participantCounts?: Record<string, number> } = {}
) {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RideSheet
          team={team}
          teamSlug="velo-club"
          allowedVisibilities={['PUBLIC']}
          initialValues={values}
          onSubmit={onSubmit}
          onCancel={vi.fn()}
          isPending={false}
          {...extra}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
  return { onSubmit }
}

const save = async (onSubmit: ReturnType<typeof vi.fn>) => {
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalled())
  return onSubmit.mock.calls[0][0] as RideRequest
}

beforeEach(() => {
  state.places = { p1: { geometry: point(4.8, 45.7) } }
  state.bulk = []
  state.weatherCalls = []
  state.picker = state.create = state.generator = state.derive = state.edit = undefined
})
afterEach(cleanup)

describe('RideSheet, blocks', () => {
  it('joins the groups on one route and gives the others a block each', () => {
    renderSheet(baseValues())
    const block0 = screen.getByTestId('sheet-block-0')
    expect(block0.querySelector('[data-testid="sheet-group-0"]')).toBeTruthy()
    expect(block0.querySelector('[data-testid="sheet-group-1"]')).toBeTruthy()
    expect(screen.getByTestId('sheet-block-2')).toBeTruthy()
    expect(screen.getByTestId('sheet-route-menu-0')).toBeTruthy()
    expect(screen.getByTestId('sheet-route-menu-2')).toBeTruthy()
    expect(screen.queryByTestId('sheet-route-menu-1')).toBeNull()
    // « Donner un autre parcours » only inside a block of several groups
    expect(screen.getByTestId('sheet-group-0-route-menu')).toBeTruthy()
    expect(screen.getByTestId('sheet-group-1-route-menu')).toBeTruthy()
    expect(screen.queryByTestId('sheet-group-2-route-menu')).toBeNull()
    expect(screen.getByTestId('sheet-route-menu-0-label').textContent).toBe(
      'Changer pour les 2 groupes'
    )
  })

  it('shows one block for a ride with one group, which cannot lose it', () => {
    renderSheet(baseValues({ groups: [{ name: 'Groupe A' }] } as Partial<RideRequest>))
    expect(screen.getAllByTestId(/^sheet-block-/)).toHaveLength(1)
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    expect(screen.queryByTestId('sheet-group-0-remove')).toBeNull()
  })

  it('stops offering the removal at the last group', () => {
    renderSheet(
      baseValues({ groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    fireEvent.click(screen.getByTestId('sheet-group-1-remove'))
    expect(screen.queryByTestId('sheet-group-1')).toBeNull()
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    expect(screen.queryByTestId('sheet-group-0-remove')).toBeNull()
  })

  it('asks before removing a group with riders, and keeps one group', async () => {
    renderSheet(
      baseValues({
        groups: [
          { id: 'g1', name: 'Groupe A' },
          { id: 'g2', name: 'Groupe B' },
        ],
      } as Partial<RideRequest>),
      vi.fn(),
      { participantCounts: { g2: 3 } }
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    fireEvent.click(screen.getByTestId('sheet-group-1-remove'))
    expect(screen.getByTestId('sheet-group-1')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer le groupe' }))
    await waitFor(() => expect(screen.queryByTestId('sheet-group-1')).toBeNull())
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    expect(screen.queryByTestId('sheet-group-0-remove')).toBeNull()
  })

  it('says a folded group has an error', async () => {
    const { onSubmit } = renderSheet(
      baseValues({ groups: [{ name: '' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/Ce groupe a une erreur/)).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getAllByText(/Ce groupe a une erreur/)).toHaveLength(1)
  })

  it('names the group on its buttons and tells whether its fields are open', () => {
    renderSheet(
      baseValues({ groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    const edit = screen.getByTestId('sheet-group-1-edit')
    expect(edit.getAttribute('aria-label')).toBe('Modifier Groupe B')
    expect(edit.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(edit)
    expect(edit.getAttribute('aria-label')).toBe('Fermer la modification de Groupe B')
    expect(edit.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(edit.getAttribute('aria-controls')!)).toBeTruthy()
    expect(screen.getByTestId('sheet-group-1-remove').getAttribute('aria-label')).toBe(
      'Retirer Groupe B'
    )
  })

  it('gives a ride without a group one', async () => {
    const { onSubmit } = renderSheet(baseValues({ groups: [] }))
    expect(screen.getAllByTestId(/^sheet-block-/)).toHaveLength(1)
    const sent = await save(onSubmit)
    expect(sent.groups).toEqual([{ name: 'Groupe 1' }])
  })
})

describe('RideSheet, order', () => {
  it('saves the groups in the order the sheet shows them', async () => {
    const { onSubmit } = renderSheet(
      baseValues({
        groups: [{ name: 'A', routeSlug: 'r1' }, { name: 'B' }, { name: 'C', routeSlug: 'r1' }],
      } as Partial<RideRequest>)
    )
    const block0 = screen.getByTestId('sheet-block-0')
    expect(block0.querySelector('[data-testid="sheet-group-1"]')).toBeTruthy()
    expect(block0.textContent).toContain('C')
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.name)).toEqual(['A', 'C', 'B'])
  })

  it('reorders the groups when a route change separates a block', async () => {
    const { onSubmit } = renderSheet(
      baseValues({
        groups: [
          { name: 'A', routeSlug: 'r1' },
          { name: 'B', routeSlug: 'r1' },
          { name: 'C', routeSlug: 'r1' },
        ],
      } as Partial<RideRequest>)
    )
    // B leaves the block and C stays with A: the sheet shows A, C, then B
    fireEvent.click(screen.getByText('sheet-group-1-route-menu-select'))
    act(() => (state.picker!.onSelect as (r: unknown) => void)({ slug: 'r2' }))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.name)).toEqual(['A', 'C', 'B'])
  })

  it('offers an arrow only when the move changes what is seen', () => {
    renderSheet(
      baseValues({
        groups: [{ name: 'A', routeSlug: 'r1' }, { name: 'B', routeSlug: 'r1' }, { name: 'C' }],
      } as Partial<RideRequest>)
    )
    // B is the last of its block: moving it below C would leave the sheet as it is
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    const down = screen.getAllByLabelText('Déplacer vers le bas')[0] as HTMLButtonElement
    expect(down.disabled).toBe(true)
  })
})

describe('RideSheet, routes of a block', () => {
  it('changes the route of every group of the block', async () => {
    const { onSubmit } = renderSheet(baseValues())
    fireEvent.click(screen.getByText('sheet-route-menu-0-select'))
    expect((state.picker!.context as { subject: { name: string } }).subject.name).toBe(
      'Groupe A et Groupe B'
    )
    act(() => (state.picker!.onSelect as (r: unknown) => void)({ slug: 'r-x' }))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-x', 'r-x', undefined])
  })

  it('takes one group out of its block with « Donner un autre parcours »', async () => {
    const { onSubmit } = renderSheet(baseValues())
    fireEvent.click(screen.getByText('sheet-group-1-route-menu-select'))
    act(() => (state.picker!.onSelect as (r: unknown) => void)({ slug: 'r-y' }))
    expect(screen.getByTestId('sheet-block-1')).toBeTruthy()
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-y', undefined])
  })

  it('merges the block of a group in another with « Même parcours que »', () => {
    renderSheet(baseValues())
    fireEvent.click(screen.getByText('sheet-route-menu-2-same-0'))
    expect(screen.getAllByTestId(/^sheet-block-/)).toHaveLength(1)
    expect(screen.getByTestId('sheet-route-menu-0-label').textContent).toBe(
      'Changer pour les 3 groupes'
    )
  })

  it('takes the route off the whole block', async () => {
    state.bulk = [{ slug: 'r-b', name: 'B', permissions: { canEdit: true, canDelete: true } }]
    const { onSubmit } = renderSheet(baseValues())
    const remove = screen.getByTestId('sheet-route-0-remove')
    expect(remove.getAttribute('aria-label')).toBe('Retirer le parcours des 2 groupes')
    fireEvent.click(remove)
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual([undefined, undefined, undefined])
  })

  it('realigns the finish of a block on a new route for all its groups', async () => {
    state.places = { p1: { geometry: point(4.8, 45.7) }, p2: { geometry: point(4.9, 45.7) } }
    state.bulk = [
      {
        slug: 'r-b',
        name: 'B',
        permissions: { canEdit: true, canDelete: true },
        start: point(4.8, 45.7),
        end: point(4.9026, 45.7),
      },
    ]
    const { onSubmit } = renderSheet(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    fireEvent.click(screen.getByTestId('sheet-route-0-realign'))
    expect(state.derive!.routeSlug).toBe('r-b')
    act(() => (state.derive!.onOpen as (h: unknown) => void)({ polyline: 'x' }))
    act(() => (state.create!.onRouteCreated as (r: unknown) => void)({ slug: 'r-new' }))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-new', 'r-new', undefined])
  })

  it('sends the route on the groups only', async () => {
    const { onSubmit } = renderSheet(baseValues())
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-b', undefined])
    expect(sent).not.toHaveProperty('routeSlug')
  })
})

describe('RideSheet, a group', () => {
  it('reads a group, and edits it in place on demand', () => {
    renderSheet(
      baseValues({
        groups: [{ name: 'Groupe A', time: '09:30:00', maxParticipants: 12 }],
      } as Partial<RideRequest>)
    )
    const line = screen.getByTestId('sheet-group-0')
    expect(line.textContent).toContain('Groupe A')
    expect(line.textContent).toContain('09:30')
    expect(line.textContent).not.toContain('09:30:00')
    expect(line.textContent).toContain('12\u00a0personnes au plus')
    expect(line.textContent).not.toContain('Capitaine')
    expect(line.querySelector('input')).toBeNull()
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    // Opened across the block, below the groups and the route, each field with its label
    const panel = document.getElementById('sheet-group-0-fields')!
    expect(panel).toBeTruthy()
    expect(line.contains(panel)).toBe(false)
    expect(screen.getByTestId('sheet-block-0').contains(panel)).toBe(true)
    expect(screen.getByLabelText('Nom du groupe')).toBeTruthy()
    expect(screen.getByLabelText('Heure de départ')).toBeTruthy()
  })

  it('shows the pace with its unit, and the ride time for a group without one of its own', () => {
    renderSheet(
      baseValues({
        dateTime: '2026-12-12T08:30:00',
        groups: [{ name: 'Groupe A', averageSpeed: 30 }],
      } as Partial<RideRequest>)
    )
    const line = screen.getByTestId('sheet-group-0')
    expect(line.textContent).toContain('08:30')
    expect(line.textContent).toMatch(/30\s?km\/h/)
  })

  it('puts « Donner un autre parcours à ce groupe » behind a « … » button', () => {
    renderSheet(
      baseValues({
        groups: [
          { name: 'A', routeSlug: 'r1' },
          { name: 'B', routeSlug: 'r1' },
        ],
      } as Partial<RideRequest>)
    )
    expect(screen.getByTestId('sheet-group-0-route-menu-compact')).toBeTruthy()
    expect(screen.queryByTestId('sheet-route-menu-0-compact')).toBeNull()
  })
})
