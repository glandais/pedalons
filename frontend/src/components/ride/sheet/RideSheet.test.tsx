import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient } from '@/lib/queryClient'
import { ApiClientError } from '@/lib/apiError'
import { ErrorCode, Status, type RideDto, type RideRequest, type TeamDetailDto } from '@/api/dto'
import type { SheetPersistence } from '../form/rideFormTypes'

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
  recent: [] as Array<Record<string, unknown>>,
  routes: {} as Record<string, unknown>,
  bulk: [] as Array<Record<string, unknown>>,
  weatherCalls: [] as Array<{ point: unknown; at: unknown }>,
  panel: undefined as Record<string, unknown> | undefined,
  offers: {} as Record<string, unknown>,
  retouch: (async () => undefined) as (...args: unknown[]) => Promise<unknown>,
  createRoute: undefined as ((arg: unknown) => Promise<unknown>) | undefined,
  generator: undefined as Record<string, unknown> | undefined,
  derive: undefined as Record<string, unknown> | undefined,
  edit: undefined as Record<string, unknown> | undefined,
  usages: {} as Record<string, unknown[] | Error>,
  duplicate: vi.fn<(arg: unknown) => Promise<unknown>>(),
  realEditor: false,
}))

vi.mock('@/api/endpoints/places/places', () => ({
  useGetPlace: (_team: string, id: string) => ({ data: state.places[id], isError: false }),
  useListPlaces: () => ({ data: { places: Object.values(state.places), total: 0 } }),
}))
vi.mock('@/api/endpoints/publications/publications', () => ({
  useListPublications: () => ({ data: { publications: state.recent } }),
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useCreateRoute: () => ({ mutateAsync: (arg: unknown) => state.createRoute!(arg) }),
  useListRoutes: () => ({ data: undefined, isPending: false, isFetching: false }),
  useDeleteRoute: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDuplicateRoute: () => ({ mutateAsync: (arg: unknown) => state.duplicate(arg) }),
  getGetRouteUsagesQueryOptions: (_team: string, slug: string) => ({
    queryKey: ['usages', slug],
    queryFn: async () => {
      const usages = state.usages[slug] ?? []
      if (usages instanceof Error) throw usages
      return { usages }
    },
  }),
}))
vi.mock('@/lib/routeCacheInvalidation', () => ({ invalidateRouteQueries: vi.fn() }))
vi.mock('@/api/endpoints/route-generator/route-generator', () => ({
  getGetRouteRetouchOfferQueryOptions: (team: string, slug: string) => ({
    queryKey: ['offer', team, slug],
    queryFn: async () => state.offers[slug] ?? { available: false, operations: [] },
  }),
  retouchRoute: (...args: unknown[]) => state.retouch(...args),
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
// Left out, except where a test needs the real text editor
vi.mock('../../common/MediaEditor', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../common/MediaEditor')>()
  return {
    MediaEditor: (props: import('../../common/MediaEditor').MediaEditorProps) =>
      state.realEditor ? <real.MediaEditor {...props} /> : null,
  }
})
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
// The sheet has its own panel, not the route modals (WEB-250): importing one is a bug
vi.mock('../../route/RoutePickerModal', () => {
  throw new Error('the sheet must not import RoutePickerModal')
})
vi.mock('../../route/CreateRouteModal', () => {
  throw new Error('the sheet must not import CreateRouteModal')
})
vi.mock('./RouteChoicePanel', () => ({
  RouteChoicePanel: (props: Record<string, unknown>) => {
    state.panel = props
    return <div data-testid="panel" />
  },
}))
vi.mock('./SheetDrawModal', () => ({ SheetDrawModal: () => null }))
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
import { defaultMedia } from '@/lib/apiUtils'
import { encode2 } from '@/lib/polyline'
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
  defaultContentVisibility: 'TEAM',
  allowedContentVisibilities: { route: ['TEAM', 'PUBLIC_UNLISTED'] },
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

/**
 * A draft that exists, published at « Publier »: what the sheet sends is what `onSubmit` receives
 * (the previous form's « Enregistrer » is gone, docs/LEDGER_*.md WEB-256).
 */
function draftPersistence(onSubmit: (request: RideRequest) => void): SheetPersistence {
  return {
    mode: 'draft',
    ride: { id: 'r0', slug: 'sortie', version: 1, status: Status.DRAFT },
    save: vi.fn(async (request: RideRequest) => {
      onSubmit(request)
      return {
        id: 'r0',
        slug: 'sortie',
        version: 2,
        status: request.status,
        groups: request.groups.map((_, i) => ({ id: `g${i}` })),
      } as unknown as RideDto
    }),
    onPublished: vi.fn(),
    onDeleteDraft: vi.fn(),
    onReload: vi.fn(),
  }
}

function renderSheet(
  values: RideRequest,
  onSubmit = vi.fn(),
  extra: { participantCounts?: Record<string, number>; persistence?: SheetPersistence } = {}
) {
  render(
    <MantineProvider>
      <QueryClientProvider client={makeQueryClient()}>
        <RideSheet
          team={team}
          teamSlug="velo-club"
          allowedVisibilities={['PUBLIC']}
          initialValues={values}
          onCancel={vi.fn()}
          persistence={extra.persistence ?? draftPersistence(onSubmit)}
          participantCounts={extra.participantCounts}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
  return { onSubmit }
}

const save = async (onSubmit: ReturnType<typeof vi.fn>) => {
  fireEvent.click(screen.getByRole('button', { name: 'Publier' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalled())
  return onSubmit.mock.calls[0][0] as RideRequest
}

const panelRequest = () => state.panel!.request as { target: { indices: number[] }; intent: string }
const setPanelRoute = (slug: string) =>
  (
    state.panel!.routes as {
      setTargetRoute: (target: unknown, slug: string | undefined) => void
    }
  ).setTargetRoute(panelRequest().target, slug)
async function openOtherRoute(index: number) {
  fireEvent.click(screen.getByTestId(`sheet-group-${index}-more`))
  fireEvent.click(await screen.findByTestId(`sheet-group-${index}-other-route`))
}

beforeEach(() => {
  state.places = { p1: { id: 'p1', name: 'Place', geometry: point(4.8, 45.7) } }
  state.recent = []
  state.bulk = []
  state.weatherCalls = []
  state.panel = state.generator = state.derive = state.edit = undefined
  state.offers = {}
  state.usages = {}
  state.duplicate.mockReset()
  state.realEditor = false
  state.createRoute = async () => ({
    slug: 'r-new',
    name: 'Nouveau',
    permissions: { canDelete: true },
  })
})
afterEach(cleanup)

const OFFER = {
  available: true,
  operations: ['RESIZE'],
  originalDistanceM: 84_000,
  minDistanceKm: 58.8,
  maxDistanceKm: 109.2,
  minChangeKm: 1,
  maxChangeShare: 0.3,
}

describe('RideSheet, blocks', () => {
  it('joins the groups on one route and gives the others a block each', () => {
    renderSheet(baseValues())
    const block0 = screen.getByTestId('sheet-block-0')
    expect(block0.querySelector('[data-testid="sheet-group-0"]')).toBeTruthy()
    expect(block0.querySelector('[data-testid="sheet-group-1"]')).toBeTruthy()
    expect(screen.getByTestId('sheet-block-2')).toBeTruthy()
    // A block with a route is changed in the panel; one without is answered in place
    expect(screen.getByTestId('sheet-route-0-change').textContent).toBe(
      'Changer pour les 2 groupes'
    )
    expect(screen.queryByTestId('sheet-route-2-change')).toBeNull()
    expect(screen.getByTestId('sheet-answer-2-other')).toBeTruthy()
    // « Donner un autre parcours » only inside a block of several groups
    expect(screen.getByTestId('sheet-group-0-more')).toBeTruthy()
    expect(screen.getByTestId('sheet-group-1-more')).toBeTruthy()
    expect(screen.queryByTestId('sheet-group-2-more')).toBeNull()
  })

  it('shows one block for a ride with one group, which cannot lose it', () => {
    renderSheet(baseValues({ groups: [{ name: 'Groupe A' }] } as Partial<RideRequest>))
    expect(screen.getAllByTestId(/^sheet-block-/)).toHaveLength(1)
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    expect(screen.queryByTestId('sheet-group-0-remove')).toBeNull()
  })

  it('stops offering the removal at the last group', async () => {
    renderSheet(
      baseValues({ groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    fireEvent.click(screen.getByTestId('sheet-group-1-remove'))
    // WEB-275: the removal is asked, and nothing goes before the answer
    expect(screen.getByTestId('sheet-group-1')).toBeTruthy()
    const dialog = await screen.findByRole('dialog', { name: /Retirer Groupe B/ })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retirer le groupe' }))
    await waitFor(() => expect(screen.queryByTestId('sheet-group-1')).toBeNull())
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    expect(screen.queryByTestId('sheet-group-0-remove')).toBeNull()
  })

  it('puts the focus back on the arrow that moved the group (WEB-275)', async () => {
    renderSheet(
      baseValues({
        groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }, { name: 'Groupe C' }],
      } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-0-edit'))
    fireEvent.click(document.getElementById('sheet-group-0-move-down')!)
    // Group A is now second, its panel open: the focus is on its « down » arrow
    await waitFor(() => expect(document.activeElement?.id).toBe('sheet-group-1-move-down'))
    fireEvent.click(document.getElementById('sheet-group-1-move-down')!)
    // At the end, « down » has nowhere to go: the focus takes the other arrow
    await waitFor(() => expect(document.activeElement?.id).toBe('sheet-group-2-move-up'))
  })

  it('gives the focus back to « Modifier le groupe » when the fields close (WEB-275)', async () => {
    renderSheet(
      baseValues({ groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    fireEvent.click(screen.getByTestId('sheet-group-1-done'))
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('sheet-group-1-edit'))
    )
  })

  it('keeps the group when the removal is not confirmed (WEB-275)', async () => {
    renderSheet(
      baseValues({ groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }] } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    fireEvent.click(screen.getByTestId('sheet-group-1-remove'))
    const dialog = await screen.findByRole('dialog', { name: /Retirer Groupe B/ })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Retirer Groupe B/ })).toBeNull()
    )
    expect(screen.getByTestId('sheet-group-1')).toBeTruthy()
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
    // the visible text (« Modifier le groupe ») opens the accessible name
    expect(edit.getAttribute('aria-label')).toBe('Modifier le groupe : Groupe B')
    expect(edit.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(edit)
    expect(edit.getAttribute('aria-label')).toBe('Modifier le groupe : Groupe B')
    expect(edit.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(edit.getAttribute('aria-controls')!)).toBeTruthy()
    expect(screen.getByTestId('sheet-group-1-remove').getAttribute('aria-label')).toBe(
      'Retirer le groupe : Groupe B'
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
    await openOtherRoute(1)
    act(() => setPanelRoute('r2'))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.name)).toEqual(['A', 'C', 'B'])
  })

  it('moves by block: a group crosses the block next to it (WEB-265)', async () => {
    const { onSubmit } = renderSheet(
      baseValues({
        groups: [{ name: 'A', routeSlug: 'r1' }, { name: 'B', routeSlug: 'r1' }, { name: 'C' }],
      } as Partial<RideRequest>)
    )
    // C is alone below the block of A and B: « up » takes it above the block
    fireEvent.click(screen.getByTestId('sheet-group-2-edit'))
    expect(
      (screen.getByLabelText('Déplacer vers le bas : Groupe C') as HTMLButtonElement).disabled
    ).toBe(true)
    fireEvent.click(screen.getByLabelText('Déplacer vers le haut : Groupe C'))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.name)).toEqual(['C', 'A', 'B'])
  })

  it('takes the last group of a block below the next block, and offers no arrow past the ends (WEB-265)', async () => {
    const { onSubmit } = renderSheet(
      baseValues({
        groups: [{ name: 'A', routeSlug: 'r1' }, { name: 'B', routeSlug: 'r1' }, { name: 'C' }],
      } as Partial<RideRequest>)
    )
    fireEvent.click(screen.getByTestId('sheet-group-1-edit'))
    const down = screen.getByLabelText('Déplacer vers le bas : Groupe B') as HTMLButtonElement
    expect(down.disabled).toBe(false)
    fireEvent.click(down)
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.name)).toEqual(['C', 'A', 'B'])
  })
})

describe('RideSheet, routes of a block', () => {
  it('changes the route of every group of the block', async () => {
    const { onSubmit } = renderSheet(baseValues())
    fireEvent.click(screen.getByTestId('sheet-route-0-change'))
    expect(panelRequest()).toEqual({ target: { indices: [0, 1] }, intent: 'changeBlock' })
    act(() => setPanelRoute('r-x'))
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-x', 'r-x', undefined])
  })

  it('takes one group out of its block with « Donner un autre parcours »', async () => {
    const { onSubmit } = renderSheet(baseValues())
    await openOtherRoute(1)
    expect(panelRequest()).toEqual({ target: { indices: [1] }, intent: 'splitGroup' })
    act(() => setPanelRoute('r-y'))
    expect(screen.getByTestId('sheet-block-1')).toBeTruthy()
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-y', undefined])
  })

  it('merges the block of a group in another with « Même parcours que »', () => {
    renderSheet(baseValues())
    fireEvent.click(screen.getByTestId('sheet-answer-2-same-0'))
    expect(screen.getAllByTestId(/^sheet-block-/)).toHaveLength(1)
    expect(screen.getByTestId('sheet-route-0-change').textContent).toBe(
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

  describe('the pencil of a block (WEB-260)', () => {
    const canEdit = { canEdit: true, canDelete: true }
    const editedSlug = () => (state.edit as { routeSlug: string | null } | undefined)?.routeSlug

    it('edits a route of the library on a copy, once asked, and gives the copy to the block', async () => {
      state.bulk = [{ slug: 'r-b', name: 'Le grand tour', permissions: canEdit }]
      state.duplicate.mockResolvedValue({
        id: 'c1',
        slug: 'r-copy',
        name: 'Sortie du dimanche – Groupe A et Groupe B',
        permissions: canEdit,
      })
      const { onSubmit } = renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      expect(await screen.findByText('Modifier une copie ?')).toBeTruthy()
      expect(screen.getByText(/« Le grand tour » est un parcours de la banque/)).toBeTruthy()
      expect(editedSlug()).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Modifier une copie' }))
      await waitFor(() => expect(editedSlug()).toBe('r-copy'))
      expect(state.duplicate).toHaveBeenCalledWith({
        teamSlug: 'velo-club',
        routeSlug: 'r-b',
        // The sheet's visibility, never the source's
        data: { name: 'Sortie du dimanche – Groupe A et Groupe B', visibility: 'PUBLIC_UNLISTED' },
      })
      const sent = await save(onSubmit)
      expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-copy', 'r-copy', undefined])
      // Made here: it goes with the save, the server marks it as made for this ride
      expect((sent as RideRequest & { createdRouteSlugs?: string[] }).createdRouteSlugs).toEqual([
        'r-copy',
      ])
    })

    it('copies nothing on « Annuler »', async () => {
      state.bulk = [{ slug: 'r-b', name: 'B', permissions: canEdit }]
      const { onSubmit } = renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      fireEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
      expect(state.duplicate).not.toHaveBeenCalled()
      expect(editedSlug()).toBeNull()
      const sent = await save(onSubmit)
      expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-b', undefined])
    })

    it('edits in place a route made for this ride and used nowhere else', async () => {
      state.bulk = [{ slug: 'r-b', name: 'B', createdForRideId: 'r0', permissions: canEdit }]
      state.usages = { 'r-b': [] }
      renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      await waitFor(() => expect(editedSlug()).toBe('r-b'))
      expect(screen.queryByText('Modifier une copie ?')).toBeNull()
      expect(state.duplicate).not.toHaveBeenCalled()
    })

    it('copies a route made for this ride that another ride uses too', async () => {
      state.bulk = [{ slug: 'r-b', name: 'B', createdForRideId: 'r0', permissions: canEdit }]
      state.usages = {
        'r-b': [
          { type: 'RIDE', slug: 'sortie' },
          { type: 'RIDE', slug: 'autre' },
        ],
      }
      renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      expect(await screen.findByText('Modifier une copie ?')).toBeTruthy()
    })

    it('copies when the usages cannot be read', async () => {
      state.bulk = [{ slug: 'r-b', name: 'B', createdForRideId: 'r0', permissions: canEdit }]
      state.usages = { 'r-b': new ApiClientError(403, { code: ErrorCode.FORBIDDEN }) }
      renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      expect(await screen.findByText('Modifier une copie ?')).toBeTruthy()
      expect(editedSlug()).toBeNull()
    })

    it('leaves the block as it was when the copy fails', async () => {
      state.bulk = [{ slug: 'r-b', name: 'B', permissions: canEdit }]
      state.duplicate.mockRejectedValue(new Error('refused'))
      const { onSubmit } = renderSheet(baseValues())
      fireEvent.click(screen.getByTestId('sheet-route-0-edit'))
      fireEvent.click(await screen.findByRole('button', { name: 'Modifier une copie' }))
      await waitFor(() => expect(state.duplicate).toHaveBeenCalled())
      await act(async () => {})
      expect(editedSlug()).toBeNull()
      const sent = await save(onSubmit)
      expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-b', undefined])
    })
  })

  it('realigns the finish of a block on a new route for all its groups, the original untouched', async () => {
    state.places = {
      p1: { id: 'p1', name: 'Départ', geometry: point(4.8, 45.7) },
      p2: { id: 'p2', name: 'Café du Port', geometry: point(4.9, 45.7) },
    }
    state.bulk = [
      {
        slug: 'r-b',
        name: 'B',
        permissions: { canEdit: true, canDelete: true },
        start: point(4.8, 45.7),
        end: point(4.9026, 45.7),
      },
    ]
    state.offers = { 'r-b': { available: true, operations: ['MOVE_END'] } }
    const candidate = { distanceM: 63000, keptShare: 0.9, variant: 'BEST', polyline: 'x' }
    const answer = { originalDistanceM: 61000, candidates: [candidate] }
    const retouch = vi.fn(async () => answer)
    state.retouch = retouch
    const created = vi.fn(state.createRoute!)
    state.createRoute = created
    const { onSubmit } = renderSheet(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    // Nothing is asked on its own, the verdict is read off the route
    expect(retouch).not.toHaveBeenCalled()
    expect(screen.getByTestId('sheet-route-0-finish').textContent).toMatch(
      /Finit à 0,2\skm de l'arrivée, Café du Port/
    )
    fireEvent.click(await screen.findByTestId('sheet-route-0-realign'))
    const accept = await screen.findByTestId('sheet-route-0-finish-accept')
    expect(retouch).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('sheet-route-0-finish-proposal').textContent).toContain('Proposition')
    fireEvent.click(accept)
    expect(state.derive!.routeSlug).toBe('r-b')
    expect(state.derive!.onEdit).toBeUndefined()
    await act(async () => {
      ;(state.derive!.onChoose as (c: unknown, a: unknown) => void)(candidate, answer)
      ;(state.derive!.onOpen as (h: unknown) => void)({
        polyline: encode2([
          [4.8, 45.7],
          [4.9, 45.7],
        ]),
        type: 'ROAD',
      })
    })
    // Created at once, from points, with no route form and no GPX made here
    expect(created).toHaveBeenCalledTimes(1)
    const body = (created.mock.calls[0][0] as { data: { route: object; gpxFile?: File } }).data
    expect(body.gpxFile).toBeUndefined()
    expect(body.route).toMatchObject({
      name: 'Sortie du dimanche – Groupe A et Groupe B',
      visibility: 'PUBLIC_UNLISTED',
      points: [
        { lat: 45.7, lng: 4.8 },
        { lat: 45.7, lng: 4.9 },
      ],
    })
    await waitFor(() =>
      expect(screen.getByTestId('sheet-route-0-change').textContent).toBe(
        'Changer pour les 2 groupes'
      )
    )
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-new', 'r-new', undefined])
  })

  it('opens a later proposal on its own seed, without asking the engine again', async () => {
    state.places = {
      p1: { id: 'p1', name: 'Départ', geometry: point(4.8, 45.7) },
      p2: { id: 'p2', name: 'Café du Port', geometry: point(4.9, 45.7) },
    }
    state.bulk = [
      {
        slug: 'r-b',
        name: 'B',
        permissions: { canEdit: true, canDelete: true },
        start: point(4.8, 45.7),
        end: point(4.9026, 45.7),
      },
    ]
    state.offers = { 'r-b': { available: true, operations: ['MOVE_END'] } }
    const candidate = { distanceM: 63000, keptShare: 0.9, variant: 'BEST', polyline: 'x' }
    const seeds: number[] = []
    state.retouch = async (...args: unknown[]) => {
      const seed = (args[2] as { seed: number }).seed
      seeds.push(seed)
      if (seed === 0) {
        throw new ApiClientError(422, {
          code: ErrorCode.ROUTE_RETOUCH_NO_PROPOSAL,
        } as ConstructorParameters<typeof ApiClientError>[1])
      }
      return { originalDistanceM: 61000, candidates: [candidate] }
    }
    renderSheet(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    fireEvent.click(await screen.findByTestId('sheet-route-0-realign'))
    fireEvent.click(await screen.findByTestId('sheet-route-0-finish-more'))
    fireEvent.click(await screen.findByTestId('sheet-route-0-finish-accept'))
    expect(state.derive!.initialSeed).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(seeds).toEqual([0, 1])
  })

  it('says how much a realigned variant still shares with its parent', async () => {
    state.places = {
      p1: { id: 'p1', name: 'Départ', geometry: point(4.8, 45.7) },
      p2: { id: 'p2', name: 'Café du Port', geometry: point(4.9, 45.7) },
    }
    state.bulk = [
      { slug: 'r-b', name: 'Route B', surfaceType: 'ROAD', updatedAt: 'u', distance: 84_000 },
      {
        slug: 'r-new',
        name: 'Nouveau',
        surfaceType: 'ROAD',
        updatedAt: 'u',
        distance: 63_000,
        permissions: { canEdit: true, canDelete: true },
        start: point(4.8, 45.7),
        end: point(5.1, 45.7),
        derivedFrom: { id: 'p', slug: 'r-b', name: 'Route B', sharedM: 63_000 },
      },
      {
        slug: 'r-new2',
        name: 'Nouveau 2',
        surfaceType: 'ROAD',
        updatedAt: 'u',
        distance: 61_000,
        derivedFrom: { id: 'p', slug: 'r-b', name: 'Route B', sharedM: 30_500 },
      },
    ]
    state.offers = { 'r-b': OFFER, 'r-new': { available: true, operations: ['MOVE_END'] } }
    const line = encode2([
      [4.8, 45.7],
      [4.9, 45.7],
    ])
    state.retouch = async (...args: unknown[]) =>
      (args[2] as { operation?: string; end?: unknown }).end
        ? {
            operation: 'MOVE_END',
            originalDistanceM: 61_000,
            candidates: [{ polyline: line, distanceM: 62_000, keptShare: 0.5 }],
          }
        : {
            operation: 'RESIZE',
            originalDistanceM: 84_000,
            candidates: [{ polyline: line, distanceM: 63_000, keptShare: 0.75 }],
          }
    const created = vi.fn(state.createRoute!)
    state.createRoute = created
    renderSheet(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    fireEvent.click(await screen.findByTestId('sheet-answer-2-variant-0-60'))
    fireEvent.click(await screen.findByTestId('sheet-answer-2-variant-use'))
    await waitFor(() => expect(created).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByTestId('sheet-route-2-realign'))
    fireEvent.click(await screen.findByTestId('sheet-route-2-finish-accept'))
    const realigned = vi.fn(async () => ({
      slug: 'r-new2',
      name: 'Nouveau 2',
      permissions: { canDelete: true },
    }))
    state.createRoute = realigned
    await act(async () => {
      ;(state.derive!.onChoose as (c: unknown, a: unknown) => void)(
        { polyline: line, distanceM: 62_000, keptShare: 0.5 },
        { originalDistanceM: 61_000 }
      )
      ;(state.derive!.onOpen as (h: unknown) => void)({ polyline: line, type: 'ROAD' })
    })
    const lineage = await screen.findByTestId('sheet-route-2-lineage')
    // min(63 km shared with the parent, 0.5 x 61 km kept by the realignment), sent with the
    // takeover of the variants of the realigned route
    expect(
      (realigned.mock.calls[0] as unknown as [{ data: { route: unknown } }])[0].data.route
    ).toMatchObject({
      lineage: { parentSlug: 'r-b', sharedM: 30_500 },
      takeOverVariants: { fromRouteSlug: 'r-new', keptM: 30_500, variantSlugs: [] },
    })
    expect(lineage.textContent?.replace(/[\u00a0\u202f]/g, ' ')).toContain('30,5 km en commun')
  })

  it('changes the finish without touching any route nor asking the engine', async () => {
    state.places = {
      p1: { id: 'p1', name: 'Départ', geometry: point(4.8, 45.7) },
      p2: { id: 'p2', name: 'Café du Port', geometry: point(4.9, 45.7) },
      p3: { id: 'p3', name: 'Café de la Cale', geometry: point(5.1, 45.7) },
    }
    state.recent = [
      { type: 'RIDE', slug: 'x', startPlace: state.places.p1, endPlace: state.places.p3 },
    ]
    state.bulk = [{ slug: 'r-b', name: 'B', start: point(4.8, 45.7), end: point(4.9, 45.7) }]
    state.offers = { 'r-b': { available: true, operations: ['MOVE_END'] } }
    const retouch = vi.fn(async () => undefined)
    state.retouch = retouch
    const { onSubmit } = renderSheet(baseValues({ startPlaceId: 'p1', endPlaceId: 'p2' }))
    expect(screen.getByTestId('sheet-route-0-finish').textContent).toContain("Finit à l'arrivée")
    fireEvent.click(screen.getByTestId('sheet-finish-recent-p3'))
    await screen.findByTestId('sheet-route-0-realign')
    fireEvent.click(screen.getByTestId('sheet-finish-back'))
    await waitFor(() =>
      expect(screen.getByTestId('sheet-route-0-finish').textContent).toContain('du départ')
    )
    expect(retouch).not.toHaveBeenCalled()
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-b', undefined])
    expect(sent.endPlaceId).toBeUndefined()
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
    const more = screen.getByTestId('sheet-group-0-more')
    expect(more.getAttribute('aria-label')).toContain('Donner un autre parcours à ce groupe')
    expect(screen.queryByTestId('sheet-group-0-other-route')).toBeNull()
    expect(screen.queryByTestId('sheet-route-0-more')).toBeNull()
  })
})

describe('RideSheet, a group without a route (WEB-250)', () => {
  it('answers in place with the same route, and merges the block', () => {
    renderSheet(baseValues())
    expect(screen.getByTestId('sheet-answer-2-same-0').textContent).toContain(
      'Le même que Groupe A et Groupe B'
    )
  })

  it('opens the panel on « Un autre parcours » for that group alone', () => {
    renderSheet(baseValues())
    fireEvent.click(screen.getByTestId('sheet-answer-2-other'))
    expect(panelRequest()).toEqual({ target: { indices: [2] }, intent: 'add' })
  })

  it('makes a shorter variant, gives it to the group and says where it comes from', async () => {
    state.bulk = [
      { slug: 'r-b', name: 'Route B', surfaceType: 'ROAD', updatedAt: 'u', distance: 84_000 },
      {
        slug: 'r-new',
        name: 'Nouveau',
        surfaceType: 'ROAD',
        updatedAt: 'u',
        distance: 61_000,
        // what the server says once the variant exists (API-246)
        derivedFrom: { id: 'p', slug: 'r-b', name: 'Route B', sharedM: 63_000 },
      },
    ]
    state.offers = { 'r-b': OFFER }
    state.retouch = async () => ({
      operation: 'RESIZE',
      originalDistanceM: 84_000,
      candidates: [
        {
          polyline: encode2([
            [4.8, 45.7],
            [4.9, 45.7],
          ]),
          distanceM: 61_000,
          keptShare: 0.75,
        },
      ],
    })
    const created = vi.fn(state.createRoute!)
    state.createRoute = created
    const { onSubmit } = renderSheet(baseValues())
    fireEvent.click(await screen.findByTestId('sheet-answer-2-variant-0-60'))
    fireEvent.click(await screen.findByTestId('sheet-answer-2-variant-use'))
    await waitFor(() => expect(created).toHaveBeenCalledTimes(1))
    expect((created.mock.calls[0][0] as { data: { route: unknown } }).data.route).toMatchObject({
      lineage: { parentSlug: 'r-b', sharedM: 63_000 },
    })
    const lineage = await screen.findByTestId('sheet-route-2-lineage')
    expect(lineage.textContent?.replace(/[\u00a0\u202f]/g, ' ')).toBe(
      'Variante du parcours de Groupe A et Groupe B, 63,0 km en commun'
    )
    const sent = await save(onSubmit)
    expect(sent.groups.map((g) => g.routeSlug)).toEqual(['r-b', 'r-b', 'r-new'])
  })

  describe("a variant of a block's route (WEB-260)", () => {
    const fourGroups = () =>
      baseValues({
        groups: [
          { name: 'Groupe A', routeSlug: 'r-b' },
          { name: 'Groupe B', routeSlug: 'r-b' },
          { name: 'Groupe C' },
          { name: 'Groupe D', routeSlug: 'r-d' },
        ],
      } as Partial<RideRequest>)
    const bulk = () => [
      { slug: 'r-b', name: 'Route B', surfaceType: 'ROAD', updatedAt: 'u', distance: 84_000 },
      { slug: 'r-d', name: 'Route D', surfaceType: 'ROAD', updatedAt: 'u', distance: 40_000 },
    ]

    it('is not offered without a shorter variant from the engine', async () => {
      state.bulk = bulk()
      state.offers = { 'r-b': { available: false, unavailableReason: 'NOT_READY', operations: [] } }
      renderSheet(fourGroups())
      await act(async () => {})
      expect(screen.queryByTestId('sheet-route-0-variant')).toBeNull()
      // The block's « Changer » is still there
      expect(screen.getByTestId('sheet-route-0-change')).toBeTruthy()
    })

    it("is not offered once the month's saves are spent", async () => {
      state.bulk = bulk()
      state.offers = { 'r-b': OFFER }
      const quota = (team as { plannerQuota?: unknown }).plannerQuota
      ;(team as { plannerQuota?: unknown }).plannerQuota = { limit: 20, used: 20 }
      try {
        renderSheet(fourGroups())
        await act(async () => {})
        expect(screen.queryByTestId('sheet-route-0-variant')).toBeNull()
      } finally {
        ;(team as { plannerQuota?: unknown }).plannerQuota = quota
      }
    })

    it("asks for which group: the block's and those without a route, never another block's", async () => {
      state.bulk = bulk()
      state.offers = { 'r-b': OFFER }
      renderSheet(fourGroups())
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant'))
      expect(await screen.findByText('Pour quel groupe ?')).toBeTruthy()
      expect(screen.getByTestId('sheet-route-0-variant-target-0').textContent).toBe('Groupe A')
      expect(screen.getByTestId('sheet-route-0-variant-target-1').textContent).toBe('Groupe B')
      expect(screen.getByTestId('sheet-route-0-variant-target-2').textContent).toBe(
        'Groupe C, sans parcours'
      )
      expect(screen.queryByTestId('sheet-route-0-variant-target-3')).toBeNull()
    })

    it('makes the variant for the group chosen only, with its filiation', async () => {
      state.bulk = [
        ...bulk(),
        {
          slug: 'r-new',
          name: 'Nouveau',
          surfaceType: 'ROAD',
          updatedAt: 'u',
          distance: 61_000,
          derivedFrom: { id: 'p', slug: 'r-b', name: 'Route B', sharedM: 63_000 },
        },
      ]
      state.offers = { 'r-b': OFFER }
      const retouch = vi.fn(async () => ({
        operation: 'RESIZE',
        originalDistanceM: 84_000,
        candidates: [
          {
            polyline: encode2([
              [4.8, 45.7],
              [4.9, 45.7],
            ]),
            distanceM: 61_000,
            keptShare: 0.75,
          },
        ],
      }))
      state.retouch = retouch
      const created = vi.fn(state.createRoute!)
      state.createRoute = created
      const { onSubmit } = renderSheet(fourGroups())
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant'))
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant-target-1'))
      const answer = await screen.findByTestId('sheet-route-0-variant-for-1')
      expect(answer.textContent).toContain('Variante de « Route B » pour Groupe B')
      // Nothing asked of the engine before a distance is chosen
      expect(retouch).not.toHaveBeenCalled()
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant-for-1-60'))
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant-use'))
      await waitFor(() => expect(created).toHaveBeenCalledTimes(1))
      expect((created.mock.calls[0][0] as { data: { route: unknown } }).data.route).toMatchObject({
        name: 'Sortie du dimanche – Groupe B',
        lineage: { parentSlug: 'r-b', sharedM: 63_000 },
      })
      const sent = await save(onSubmit)
      expect(sent.groups.map((g) => [g.name, g.routeSlug])).toEqual([
        ['Groupe A', 'r-b'],
        ['Groupe B', 'r-new'],
        ['Groupe C', undefined],
        ['Groupe D', 'r-d'],
      ])
      // Given away: the answer is gone from the block
      expect(screen.queryByTestId('sheet-route-0-variant-for-1')).toBeNull()
    })

    it('puts the answer away with its cross', async () => {
      state.bulk = bulk()
      state.offers = { 'r-b': OFFER }
      renderSheet(fourGroups())
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant'))
      fireEvent.click(await screen.findByTestId('sheet-route-0-variant-target-2'))
      expect(await screen.findByTestId('sheet-route-0-variant-for-2')).toBeTruthy()
      fireEvent.click(screen.getByTestId('sheet-route-0-variant-close'))
      expect(screen.queryByTestId('sheet-route-0-variant-for-2')).toBeNull()
    })
  })

  it('opens the generator of the panel on the distance, the wind and the practice', async () => {
    renderSheet(baseValues({ groups: [{ name: 'A', practice: 'GRAVEL' }] } as Partial<RideRequest>))
    fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
    act(() =>
      (
        state.panel!.routes as {
          openGenerator: (t: unknown, p: unknown) => void
        }
      ).openGenerator({ indices: [0] }, { distanceKm: 60, bearing: 'W' })
    )
    const params = state.generator!.initialParams as Record<string, unknown>
    expect(params).toMatchObject({ distanceKm: 60, bearing: 'W', type: 'GRAVEL' })
    await act(async () =>
      (state.generator!.onUse as (c: unknown, t: string) => void)(
        {
          polyline: encode2([
            [4.8, 45.7],
            [4.9, 45.7],
          ]),
        },
        'GRAVEL'
      )
    )
    await waitFor(() => expect(screen.getByTestId('sheet-block-0')).toBeTruthy())
  })
})

describe('RideSheet, saving (WEB-253)', () => {
  const created = (version: number): RideDto =>
    ({
      id: 'r1',
      slug: 'sortie',
      version,
      status: 'DRAFT',
      groups: [{ id: 'g1' }, { id: 'g2' }],
    }) as unknown as RideDto

  const persistence = (over: Partial<SheetPersistence> = {}) => {
    let version = 1
    const saved: Array<{ request: RideRequest; slug?: string }> = []
    const p: SheetPersistence = {
      mode: 'draft',
      save: vi.fn(async (request, ctx) => {
        saved.push({ request, slug: ctx.slug })
        return created(++version)
      }),
      onPublished: vi.fn(),
      onDeleteDraft: vi.fn(),
      onReload: vi.fn(),
      ...over,
    }
    return { p, saved }
  }
  const draft = () =>
    baseValues({
      status: 'DRAFT',
      groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }],
    } as Partial<RideRequest>)
  const rename = (name: string) =>
    fireEvent.change(screen.getByLabelText(/Titre de la sortie/), { target: { value: name } })
  const wait2s = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(2100)
    })
  /** Leaving the name field is what creates the draft, a beat later (WEB-267). */
  const leaveName = () => {
    fireEvent.blur(screen.getByLabelText(/Titre de la sortie/))
    return act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
  }

  afterEach(() => vi.useRealTimers())

  it('creates the draft at the first change, then carries the ids of its groups into the next save', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { p, saved } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    expect(screen.getByTestId('sheet-footer-state').textContent).toBe(
      'Pas encore enregistré : le brouillon se crée dès que vous avez modifié le titre.'
    )
    rename('Sortie du lundi')
    // The pause alone creates nothing: the name may be half typed
    await wait2s()
    expect(saved).toHaveLength(0)
    await leaveName()
    expect(saved).toHaveLength(1)
    expect(saved[0].slug).toBeUndefined()
    expect(saved[0].request.status).toBe('DRAFT')
    expect(saved[0].request.groups.map((g) => g.id)).toEqual([undefined, undefined])
    expect(screen.getByTestId('sheet-footer-state').textContent).toMatch(/^Enregistré à /)
    rename('Sortie du mardi')
    await wait2s()
    expect(saved).toHaveLength(2)
    expect(saved[1].slug).toBe('sortie')
    // Without these ids the server would create both groups a second time
    expect(saved[1].request.groups.map((g) => g.id)).toEqual(['g1', 'g2'])
    expect(saved[1].request.expectedVersion).toBe(2)
  })

  it('sends the ids of the groups with a change typed while the creation is in flight', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let answer!: (ride: RideDto) => void
    const saved: Array<{ request: RideRequest; slug?: string }> = []
    const { p } = persistence({
      save: vi.fn((request, ctx) => {
        saved.push({ request, slug: ctx.slug })
        return saved.length === 1
          ? new Promise<RideDto>((resolve) => (answer = resolve))
          : Promise.resolve(created(3))
      }),
    })
    renderSheet(draft(), vi.fn(), { persistence: p })
    rename('Sortie du lundi')
    await leaveName()
    expect(saved).toHaveLength(1)
    // Typing while the POST is pending
    rename('Sortie du mardi')
    await act(async () => {
      answer(created(2))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(saved).toHaveLength(2)
    expect(saved[1].slug).toBe('sortie')
    expect(saved[1].request.name).toBe('Sortie du mardi')
    // Not created a second time: the groups go with the ids the POST answered
    expect(saved[1].request.groups.map((g) => g.id)).toEqual(['g1', 'g2'])
  })

  it('does not save a draft the form refuses', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { p, saved } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    rename('')
    await leaveName()
    expect(saved).toHaveLength(0)
    // The foot names what is wanted instead of « corrigez les champs en erreur »
    expect(screen.getByTestId('sheet-footer-state').textContent).toMatch(
      /Non enregistré : il manque le nom/
    )
    expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
  })

  it('publishes a draft in one save that carries the status, and says so', async () => {
    const { p, saved } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    expect(screen.getByTestId('sheet-publish').textContent).toBe('Publier')
    expect(screen.queryByTestId('sheet-discard')).toBeNull()
    fireEvent.click(screen.getByTestId('sheet-publish'))
    await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
    expect(saved).toHaveLength(1)
    expect(saved[0].request.status).toBe('PUBLISHED')
  })

  it('offers « Supprimer le brouillon » only once the draft exists', async () => {
    const { p } = persistence()
    const { unmount } = render_(draft(), p)
    expect(screen.queryByTestId('sheet-delete-draft')).toBeNull()
    unmount()
    cleanup()
    const existing = persistence({
      ride: { id: 'r1', slug: 'sortie', version: 2, status: 'DRAFT' } as never,
    })
    render_(draft(), existing.p)
    fireEvent.click(screen.getByTestId('sheet-delete-draft'))
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }))
    await waitFor(() => expect(existing.p.onDeleteDraft).toHaveBeenCalled())
  })

  it('keeps a published ride as it is until « Publier les modifications », and drops the changes on demand', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { p, saved } = persistence({
      mode: 'edit',
      ride: { id: 'r1', slug: 'sortie', version: 5, status: 'PUBLISHED' } as never,
    })
    renderSheet(baseValues({ status: 'PUBLISHED' } as Partial<RideRequest>), vi.fn(), {
      persistence: p,
    })
    expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Aucune modification')
    expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
    rename('Autre nom')
    await wait2s()
    // Nothing goes by itself
    expect(saved).toHaveLength(0)
    expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Modifications non publiées')
    fireEvent.click(screen.getByTestId('sheet-discard'))
    expect((screen.getByLabelText(/Titre de la sortie/) as HTMLInputElement).value).toBe(
      'Sortie du dimanche'
    )
    expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Aucune modification')
    rename('Encore un autre')
    vi.useRealTimers()
    expect(screen.getByTestId('sheet-publish').textContent).toBe('Publier les modifications')
    fireEvent.click(screen.getByTestId('sheet-publish'))
    await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
    expect(saved).toHaveLength(1)
    expect(saved[0].slug).toBe('sortie')
    expect(saved[0].request.status).toBe('PUBLISHED')
    expect(saved[0].request.expectedVersion).toBe(5)
  })

  // docs/LEDGER_*.md WEB-409: a text written elsewhere (MCP, API, import) is not in the editor's
  // own shape; opening the ride is no change.
  it('says there is no change on a published ride opened without typing', async () => {
    state.realEditor = true
    const { p } = persistence({
      mode: 'edit',
      ride: { id: 'r1', slug: 'sortie', version: 5, status: 'PUBLISHED' } as never,
    })
    const media = { ...defaultMedia(), markdown: 'Au programme :\n- une bosse\n- un café' }
    renderSheet(baseValues({ status: 'PUBLISHED', media } as Partial<RideRequest>), vi.fn(), {
      persistence: p,
    })
    await waitFor(() => expect(document.querySelector('.ProseMirror')).toBeTruthy())
    // Past the debounce of the editor
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)))
    expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Aucune modification')
    expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
  })

  it('stops on a version conflict and offers to reload', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { p } = persistence({
      ride: { id: 'r1', slug: 'sortie', version: 5, status: 'DRAFT' } as never,
      onDirtyChange: vi.fn(),
      save: vi
        .fn()
        .mockRejectedValue(
          new ApiClientError(409, { code: ErrorCode.RIDE_VERSION_CONFLICT } as never)
        ),
    })
    renderSheet(draft(), vi.fn(), { persistence: p })
    rename('Sortie du lundi')
    await wait2s()
    expect(screen.getByTestId('sheet-footer-conflict')).toBeTruthy()
    // What was typed is still unsaved: the page's guard keeps asking before leaving
    expect(p.onDirtyChange).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByTestId('sheet-footer-reload'))
    // Reloading drops it: asked first
    expect(p.onReload).not.toHaveBeenCalled()
    vi.useRealTimers()
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Recharger' })
    )
    expect(p.onReload).toHaveBeenCalled()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    rename('Sortie du mardi')
    await wait2s()
    expect(p.save).toHaveBeenCalledTimes(1)
  })

  it('sends no createdRouteSlugs when nothing was made here (API-246)', async () => {
    const { p } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    fireEvent.click(screen.getByTestId('sheet-publish'))
    await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
    expect(p.save).toHaveBeenCalledTimes(1)
    expect(vi.mocked(p.save).mock.calls[0][0]).not.toHaveProperty('createdRouteSlugs')
  })

  describe('the routes made here go with the save (API-246)', () => {
    type Gen = { openGenerator: (t: unknown, p: unknown) => void }
    const giveRoute = async (index: number, slug: string) => {
      state.createRoute = async () => ({ slug, name: slug, permissions: { canDelete: true } })
      await act(async () =>
        (state.panel!.routes as Gen).openGenerator(
          { indices: [index] },
          { distanceKm: 60, bearing: 'W' }
        )
      )
      await act(async () =>
        (state.generator!.onUse as (c: unknown, t: string) => void)(
          {
            polyline: encode2([
              [4.8, 45.7],
              [4.9, 45.7],
            ]),
          },
          'ROAD'
        )
      )
    }
    const sent = (p: SheetPersistence, call: number) =>
      vi.mocked(p.save).mock.calls[call][0] as RideRequest & { createdRouteSlugs?: string[] }

    it('sends them with the first save only', async () => {
      const { p } = persistence()
      renderSheet(draft(), vi.fn(), { persistence: p })
      fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
      await giveRoute(0, 'r-new')
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      rename('Sortie du lundi')
      await leaveName()
      await wait2s()
      expect(p.save).toHaveBeenCalledTimes(1)
      expect(sent(p, 0).createdRouteSlugs).toEqual(['r-new'])
      rename('Sortie du mardi')
      await wait2s()
      expect(p.save).toHaveBeenCalledTimes(2)
      expect(sent(p, 1)).not.toHaveProperty('createdRouteSlugs')
    })

    it('keeps them after a failed save', async () => {
      const { p } = persistence()
      vi.mocked(p.save).mockRejectedValueOnce(new Error('down'))
      renderSheet(draft(), vi.fn(), { persistence: p })
      fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
      await giveRoute(0, 'r-new')
      fireEvent.click(screen.getByTestId('sheet-publish'))
      await waitFor(() => expect(p.save).toHaveBeenCalledTimes(1))
      expect(sent(p, 0).createdRouteSlugs).toEqual(['r-new'])
      await act(async () => {})
      fireEvent.click(screen.getByTestId('sheet-publish'))
      await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
      expect(sent(p, 1).createdRouteSlugs).toEqual(['r-new'])
    })

    it('leaves a route given during a save in flight to the next save', async () => {
      let answer!: (ride: RideDto) => void
      const { p } = persistence()
      vi.mocked(p.save).mockImplementationOnce(() => new Promise<RideDto>((r) => (answer = r)))
      renderSheet(draft(), vi.fn(), { persistence: p })
      fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
      await giveRoute(0, 'r-one')
      fireEvent.click(screen.getByTestId('sheet-publish'))
      await waitFor(() => expect(p.save).toHaveBeenCalledTimes(1))
      fireEvent.click(screen.getByTestId('sheet-answer-1-other'))
      await giveRoute(1, 'r-two')
      await act(async () => answer(created(2)))
      await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
      expect(sent(p, 0).createdRouteSlugs).toEqual(['r-one'])
      fireEvent.click(screen.getByTestId('sheet-publish'))
      await waitFor(() => expect(p.save).toHaveBeenCalledTimes(2))
      expect(sent(p, 1).createdRouteSlugs).toEqual(['r-two'])
    })

    describe('leaving before the draft exists (WEB-260)', () => {
      const questionsOf = (p: SheetPersistence) =>
        vi.mocked(p.onLeaveQuestions!).mock.calls.at(-1)![0]

      it('asks « Garder ce parcours ? » for a route made here, once leaving is decided', async () => {
        const { p } = persistence({ onLeaveQuestions: vi.fn() })
        renderSheet(draft(), vi.fn(), { persistence: p })
        expect(questionsOf(p).pending()).toBe(false)
        fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
        await giveRoute(0, 'r-new')
        expect(questionsOf(p).pending()).toBe(true)
        let left = false
        void questionsOf(p)
          .run()
          .then(() => (left = true))
        expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
        expect(left).toBe(false)
        fireEvent.click(screen.getByRole('button', { name: 'Garder ce parcours dans la banque' }))
        await waitFor(() => expect(left).toBe(true))
        // No draft was created under the question
        expect(p.save).not.toHaveBeenCalled()
      })

      it('asks about a route made here and already removed from its group', async () => {
        const { p } = persistence({ onLeaveQuestions: vi.fn() })
        renderSheet(draft(), vi.fn(), { persistence: p })
        fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
        await giveRoute(0, 'r-new')
        await act(async () =>
          (
            state.panel!.routes as {
              setTargetRoute: (t: unknown, s: string | undefined) => void
            }
          ).setTargetRoute({ indices: [0] }, undefined)
        )
        expect(questionsOf(p).pending()).toBe(true)
        void questionsOf(p).run()
        expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
      })

      it('asks nothing about a route of the library', async () => {
        const { p } = persistence({ onLeaveQuestions: vi.fn() })
        renderSheet(
          baseValues({
            status: 'DRAFT',
            groups: [{ name: 'A', routeSlug: 'r-b' }],
          } as Partial<RideRequest>),
          vi.fn(),
          { persistence: p }
        )
        expect(questionsOf(p).pending()).toBe(false)
      })

      it("asks nothing once the draft exists: its routes are the ride's", async () => {
        const { p } = persistence({
          onLeaveQuestions: vi.fn(),
          ride: { id: 'r1', slug: 'sortie', version: 2, status: 'DRAFT' } as never,
        })
        renderSheet(draft(), vi.fn(), { persistence: p })
        fireEvent.click(screen.getByTestId('sheet-answer-0-other'))
        await giveRoute(0, 'r-new')
        expect(questionsOf(p).pending()).toBe(false)
      })
    })
  })

  it('holds the fields while « Publier » is under way, so nothing typed is lost with the page (WEB-268)', async () => {
    let answer!: (ride: RideDto) => void
    const { p } = persistence({
      save: vi.fn(() => new Promise<RideDto>((resolve) => (answer = resolve))),
    })
    renderSheet(draft(), vi.fn(), { persistence: p })
    const fields = () => screen.getByLabelText(/Titre de la sortie/).closest('fieldset')!
    expect(fields().disabled).toBe(false)
    fireEvent.click(screen.getByTestId('sheet-publish'))
    await waitFor(() => expect(fields().disabled).toBe(true))
    await act(async () => answer(created(2)))
    await waitFor(() => expect(p.onPublished).toHaveBeenCalled())
  })

  describe('deleting a draft (WEB-264)', () => {
    const existing = (over: Partial<SheetPersistence>) =>
      persistence({
        ride: { id: 'r1', slug: 'sortie', version: 2, status: 'DRAFT' } as never,
        ...over,
      }).p
    const confirmDelete = async () => {
      fireEvent.click(screen.getByTestId('sheet-delete-draft'))
      fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }))
    }

    it('deletes the ride before anything is asked about its routes, then lets the page leave', async () => {
      const order: string[] = []
      const p = existing({
        onDeleteDraft: vi.fn(async () => void order.push('deleted')),
        onDeleted: vi.fn(() => void order.push('left')),
      })
      render_(draft(), p)
      await confirmDelete()
      await waitFor(() => expect(p.onDeleted).toHaveBeenCalled())
      expect(order).toEqual(['deleted', 'left'])
    })

    it('asks about a route the server says was made for this ride (API-246)', async () => {
      state.bulk = [
        { slug: 'r-x', name: 'X', createdForRideId: 'r1', permissions: { canDelete: true } },
      ]
      const p = existing({ onDeleted: vi.fn() })
      render_(
        baseValues({
          status: 'DRAFT',
          groups: [{ name: 'A', routeSlug: 'r-x' }],
        } as Partial<RideRequest>),
        p
      )
      await confirmDelete()
      expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
      expect(p.onDeleted).not.toHaveBeenCalled()
    })

    it('does not call its own deletion a change made elsewhere', async () => {
      let deleted = () => {}
      const p = existing({
        onDeleteDraft: vi.fn(() => new Promise<void>((resolve) => (deleted = resolve))),
        onDeleted: vi.fn(),
      })
      const view = render_(draft(), p)
      await confirmDelete()
      await waitFor(() => expect(p.onDeleteDraft).toHaveBeenCalled())
      // The change stream has the page read the ride again, its version moved by the deletion
      view.rerender(sheetOf(draft(), { ...p, ride: { ...p.ride!, version: p.ride!.version + 1 } }))
      expect(screen.queryByTestId('sheet-footer-conflict')).toBeNull()
      deleted()
      await waitFor(() => expect(p.onDeleted).toHaveBeenCalled())
    })

    it('leaves the draft and its routes alone when the deletion fails', async () => {
      const p = existing({
        onDeleteDraft: vi.fn().mockRejectedValue(new Error('refused')),
        onDeleted: vi.fn(),
      })
      render_(draft(), p)
      await confirmDelete()
      await waitFor(() => expect(p.onDeleteDraft).toHaveBeenCalled())
      await new Promise((resolve) => setTimeout(resolve, 30))
      expect(p.onDeleted).not.toHaveBeenCalled()
      expect((screen.getByTestId('sheet-delete-draft') as HTMLButtonElement).disabled).toBe(false)
    })
  })

  it('counts the groups without a route in the foot', () => {
    const { p } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    expect(screen.getByTestId('sheet-footer-upcoming').textContent).toBe(
      '2 groupes sans parcours : ils afficheront « Parcours à venir ».'
    )
  })

  it('leaves the status out of the sheet', () => {
    const { p } = persistence()
    renderSheet(draft(), vi.fn(), { persistence: p })
    expect(screen.queryByLabelText('Publiée')).toBeNull()
    expect(screen.queryByLabelText('Annulée')).toBeNull()
  })
})

const render_ = (values: RideRequest, p: SheetPersistence) => render(sheetOf(values, p))

function sheetOf(values: RideRequest, p: SheetPersistence) {
  return (
    <MantineProvider>
      <QueryClientProvider client={makeQueryClient()}>
        <RideSheet
          team={team}
          teamSlug="velo-club"
          allowedVisibilities={['PUBLIC']}
          initialValues={values}
          onCancel={vi.fn()}
          persistence={p}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('RideSheet, a group leaving before the ride (WEB-404)', () => {
  const early = (time: string) =>
    baseValues({
      groups: [{ name: 'Groupe A', time }, { name: 'Groupe B' }],
    } as Partial<RideRequest>)

  it('flags it and moves the ride only when asked', async () => {
    const { onSubmit } = renderSheet(early('08:30:00'))
    const notice = screen.getByTestId('sheet-early-group')
    expect(notice.textContent).toContain("part à 08:30, avant l'heure de la sortie (09:00)")
    expect(notice.textContent).toContain('(Groupe B)')
    fireEvent.click(within(notice).getByRole('button', { name: 'Avancer la sortie à 08:30' }))
    expect(screen.queryByTestId('sheet-early-group')).toBeNull()
    expect((await save(onSubmit)).dateTime).toBe('2030-05-05T08:30:00')
  })

  it('says nothing for a later group, and proposes nothing across the night', () => {
    renderSheet(early('09:30'))
    expect(screen.queryByTestId('sheet-early-group')).toBeNull()
    cleanup()
    renderSheet(
      baseValues({
        dateTime: '2030-05-05T23:00:00',
        groups: [{ name: 'Groupe A', time: '00:30' }],
      } as Partial<RideRequest>)
    )
    const notice = screen.getByTestId('sheet-early-group')
    expect(notice.textContent).toContain('part à 00:30, le lendemain du jour de la sortie.')
    expect(within(notice).queryByRole('button')).toBeNull()
  })

  it('offers to move for the early group only, beside a next-day one (API-343)', () => {
    renderSheet(
      baseValues({
        dateTime: '2030-05-05T23:00:00',
        groups: [
          { name: 'Groupe A', time: '22:30' },
          { name: 'Groupe B', time: '00:30' },
        ],
      } as Partial<RideRequest>)
    )
    const notice = screen.getByTestId('sheet-early-group')
    expect(notice.textContent).toContain('le lendemain')
    expect(within(notice).getByRole('button', { name: 'Avancer la sortie à 22:30' })).toBeTruthy()
  })
})
