import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeamDetailDto, TeamPlaceDto, TripDto, TripRequest } from '@/api/dto'
import type { SheetPersistence } from '@/components/common/draft/sheetPersistence'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/components/visibility/VisibilitySelector', () => ({ VisibilitySelector: () => null }))
vi.mock('@/components/tag', () => ({ TagPicker: () => null }))
vi.mock('../../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('../../common/PlaceSelect', () => ({ PlaceSelect: () => null }))
vi.mock('../../route/RoutePickerModal', () => ({ RoutePickerModal: () => null }))
vi.mock('../../route/CreateRouteModal', () => ({ CreateRouteModal: () => null }))
// The shared panel has its own tests: what the sheet tells it, and what it does with its answers
const panel = vi.hoisted(() => ({
  contexts: [] as SheetRouteContext[],
}))
vi.mock('../../ride/sheet/RouteChoicePanel', () => ({
  RouteChoicePanel: ({
    request,
    routes,
    onClose,
  }: {
    request: PanelRequest
    routes: RouteGestures
    onClose: () => void
  }) => {
    panel.contexts.push(routes.context)
    return (
      <div role="dialog" aria-label={routes.targetInfo(request.target).subject}>
        <button
          type="button"
          onClick={() => {
            routes.setTargetRoute(request.target, 'lac')
            onClose()
          }}
        >
          use
        </button>
        <button
          type="button"
          onClick={() => {
            onClose()
            void routes.creation.fromPolyline(request.target, '_p~iF~ps|U_ulLnnqC', 'ROAD')
          }}
        >
          make
        </button>
      </div>
    )
  },
}))
const createRoute = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/routes/routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/routes/routes')>()),
  useCreateRoute: () => ({ mutateAsync: createRoute }),
  // No route is used anywhere else
  getGetRouteUsagesQueryOptions: (_team: string, slug: string) => ({
    queryKey: ['usages', slug],
    queryFn: async () => ({ usages: [] }),
  }),
}))
// The routes of the stages, as the bulk request reads them: « made-… » were made for the trip t1
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: (_team: string, { slug }: { slug: string[] }) => ({
    data: {
      routes: slug.map((each) => ({
        slug: each,
        name: each,
        distance: 50_000,
        elevationGain: 500,
        media: { markdown: '', assets: {} },
        createdForTripId: each.startsWith('made-') ? 't1' : undefined,
        permissions: { canEdit: true, canDelete: true },
      })),
    },
    isLoading: false,
    isFetching: false,
    failedSlugs: new Set(),
  }),
}))
// The picker is Mantine's business: a plain field on the wall time.
vi.mock('@/components/common/WallDateTimePicker', () => ({
  WallDateTimePicker: ({
    label,
    value,
    onChange,
  }: {
    label: React.ReactNode
    value?: string
    onChange: (wall: string) => void
  }) => (
    <label>
      {label}
      <input value={value ?? ''} onChange={(e) => onChange(e.currentTarget.value)} />
    </label>
  ),
}))

import { defaultMedia } from '@/lib/apiUtils'
import { ErrorCode } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { getGetPlaceQueryKey } from '@/api/endpoints/places/places'
import type {
  PanelRequest,
  RouteGestures,
  SheetRouteContext,
} from '../../route/choice/useRouteGestures'
import { TripSheet } from './TripSheet'

const team = {
  slug: 'club',
  timezone: 'Europe/Paris',
  visibility: 'PUBLIC',
  allowedContentVisibilities: { trip: ['PUBLIC'], route: ['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'] },
} as unknown as TeamDetailDto
const media = defaultMedia()

const trip = (dateTime: string, stageDates: string[]): TripRequest =>
  ({
    name: 'Tour des Alpes',
    media,
    dateTime,
    status: 'DRAFT',
    visibility: 'PUBLIC',
    stages: stageDates.map((date, i) => ({ name: `Jour ${i + 1}`, dateTime: date, media })),
  }) as TripRequest

type Persistence = SheetPersistence<TripRequest, TripDto>
type Saves = Awaited<ReturnType<typeof renderEditor>>

const place = (id: string, name: string, lon: number): TeamPlaceDto => ({
  id,
  name,
  startPlace: true,
  endPlace: true,
  geometry: { type: 'Point', coordinates: [lon, 48] },
})

async function renderEditor(
  initialValues: TripRequest,
  timezone?: string,
  persistence: Partial<Persistence> = {}
) {
  // What the server answers: the trip as sent, its stages with ids, one version further each time
  let version = 1
  const onSubmit = vi.fn(async (request: TripRequest) => {
    version += 1
    return {
      id: 't1',
      slug: 'tour',
      version,
      status: request.status,
      routeSlug: request.routeSlug,
      stages: request.stages.map((stage, i) => ({
        id: stage.id ?? `new-${version}-${i}`,
        name: stage.name,
        route: stage.routeSlug ? { slug: stage.routeSlug } : undefined,
      })),
    } as unknown as TripDto
  })
  const exists = timezone
    ? { id: 't1', slug: 'tour', version: 1, status: initialValues.status }
    : undefined
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  for (const p of [
    place('a', 'Brest', -4.5),
    place('b', 'Roscoff', -4),
    place('c', 'Morlaix', -3.8),
  ])
    client.setQueryData(getGetPlaceQueryKey('club', p.id), p)
  await act(async () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <TripSheet
              team={team}
              teamSlug="club"
              initialValues={initialValues}
              persistence={{
                mode: initialValues.status === 'DRAFT' ? 'draft' : 'edit',
                entity: exists,
                save: onSubmit,
                onPublished: () => {},
                onDeleteDraft: () => {},
                onReload: () => {},
                ...persistence,
              }}
              onClose={() => {}}
              timezone={timezone}
              currentSlug={exists?.slug}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
  })
  return onSubmit
}

const departure = () => screen.getByLabelText(/Départ du voyage/) as HTMLInputElement
const setDate = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } })
const openStage = (number: number) =>
  fireEvent.click(
    within(screen.getByTestId(`trip-stage-${number - 1}`)).getByRole('button', {
      name: /^Modifier l'étape/,
    })
  )
const stageDate = () => screen.getByLabelText('Date/Heure') as HTMLInputElement

const removeStage = async (number: number) => {
  const block = screen.getByTestId(`trip-stage-${number - 1}`)
  fireEvent.click(within(block).getByRole('button', { name: /^Retirer l'étape/ }))
  fireEvent.click(await screen.findByTestId('stage-remove-dialog-confirm'))
}

async function submitted(onSubmit: Saves): Promise<TripRequest> {
  fireEvent.click(screen.getByRole('button', { name: /^Publier( les modifications)?$/ }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalled())
  return onSubmit.mock.calls[0]![0]
}
const dates = (request: TripRequest) => [request.dateTime, ...request.stages.map((s) => s.dateTime)]

describe('TripSheet, the dates (WEB-361)', () => {
  afterEach(cleanup)

  const week = trip('2027-06-12T08:00:00', ['2027-06-12T08:00:00', '2027-06-13T09:00:00'])

  it('moves every stage with the departure, says it, and saves them', async () => {
    const onSubmit = await renderEditor(week)
    setDate(departure(), '2027-06-19T08:00:00')
    expect(screen.getByTestId('departure-shift')).toHaveTextContent(
      'Les 2 étapes ont été décalées de 7 jours.'
    )
    expect(dates(await submitted(onSubmit))).toEqual([
      '2027-06-19T08:00:00',
      '2027-06-19T08:00:00',
      '2027-06-20T09:00:00',
    ])
  })

  it('undoes successive moves as one, hour included', async () => {
    const onSubmit = await renderEditor(week)
    setDate(departure(), '2027-06-15T08:00:00')
    setDate(departure(), '2027-06-19T10:00:00')
    const shift = screen.getByTestId('departure-shift')
    expect(shift).toHaveTextContent('7 jours')
    fireEvent.click(within(shift).getByRole('button', { name: 'Annuler' }))
    expect(shift).toBeEmptyDOMElement()
    expect(dates(await submitted(onSubmit))).toEqual(dates(week))
  })

  it('follows a stage that becomes the earliest, and moves no other', async () => {
    const onSubmit = await renderEditor(week)
    openStage(2)
    setDate(stageDate(), '2027-06-10T09:00:00')
    expect(screen.getByTestId('stage-date-notice')).toHaveTextContent(
      "L'étape 2 part avant l'étape 1."
    )
    expect(screen.getByTestId('trip-footer-order')).toHaveTextContent(
      "1 étape n'est pas dans l'ordre des dates"
    )
    expect(dates(await submitted(onSubmit))).toEqual([
      '2027-06-10T09:00:00',
      '2027-06-12T08:00:00',
      '2027-06-10T09:00:00',
    ])
  })

  it('puts the stages back in date order, the open stage staying open', async () => {
    const onSubmit = await renderEditor(
      trip('2027-06-12T08:00:00', ['2027-06-13T08:00:00', '2027-06-12T08:00:00'])
    )
    openStage(2)
    fireEvent.click(
      screen.getByRole('button', { name: "Remettre les étapes dans l'ordre des dates" })
    )
    const first = screen.getByTestId('trip-stage-0')
    expect(within(first).getByLabelText("Nom de l'étape")).toHaveValue('Jour 2')
    expect(screen.queryByTestId('stage-date-notice')).toBeNull()
    expect((await submitted(onSubmit)).stages.map((s) => s.name)).toEqual(['Jour 2', 'Jour 1'])
  })

  it('shows a recorded departure that is not the first stage’s, and corrects it when asked', async () => {
    await renderEditor(
      trip('2026-12-14T08:00:00', ['2026-12-12T08:00:00', '2026-12-13T08:00:00']),
      'Europe/Paris'
    )
    expect(departure()).toHaveValue('2026-12-14T08:00:00')
    const notice = screen.getByTestId('departure-differs')
    fireEvent.click(within(notice).getByRole('button', { name: /Partir de la première étape/ }))
    expect(departure()).toHaveValue('2026-12-12T08:00:00')
    expect(screen.queryByTestId('departure-differs')).toBeNull()
  })

  it('keeps the departure as the trip’s own date once the last stage is removed', async () => {
    const onSubmit = await renderEditor(trip('2027-06-12T08:00:00', ['2027-06-12T08:00:00']))
    openStage(1)
    await removeStage(1)
    expect(departure()).toHaveValue('2027-06-12T08:00:00')
    setDate(departure(), '2027-06-20T08:00:00')
    expect(screen.getByTestId('departure-shift')).toBeEmptyDOMElement()
    expect(dates(await submitted(onSubmit))).toEqual(['2027-06-20T08:00:00'])
  })
})

describe('TripSheet, the page (WEB-360)', () => {
  afterEach(cleanup)

  const draft = trip('2027-06-12T08:00:00', ['2027-06-12T08:00:00', '2027-06-13T09:00:00'])
  const names = () =>
    screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
  const button = (name: string | RegExp) => screen.getByRole('button', { name })

  it('publishes a draft, the status being the button’s', async () => {
    const onSave = await renderEditor(draft)
    expect(screen.queryByRole('radio')).toBeNull()
    await act(async () => fireEvent.click(button('Publier')))
    expect(onSave.mock.lastCall![0].status).toBe('PUBLISHED')
  })

  it('refuses a trip without a title, and says when the draft will be saved', async () => {
    await renderEditor({ ...draft, name: '' })
    expect(button('Publier')).toBeDisabled()
    expect(screen.getByTestId('sheet-footer-state')).toHaveTextContent(
      'Le brouillon est enregistré dès que le voyage a un titre.'
    )
  })

  it('says the title must be changed when it is already there and another field is refused', async () => {
    await renderEditor({ ...draft, stages: [draft.stages[0]!, { ...draft.stages[1]!, name: '' }] })
    expect(screen.getByTestId('sheet-footer-state')).toHaveTextContent(
      'Pas encore enregistré : le brouillon se crée dès que vous avez modifié le titre.'
    )
  })

  it('names the stage whose field is refused, its panel closed', async () => {
    await renderEditor({ ...draft, stages: [draft.stages[0]!, { ...draft.stages[1]!, name: '' }] })
    expect(button('Publier')).toBeDisabled()
    expect(
      within(screen.getByTestId('trip-stage-1')).getByTestId('stage-invalid')
    ).toHaveTextContent("Il manque le nom de l'étape.")
    expect(within(screen.getByTestId('trip-stage-0')).queryByTestId('stage-invalid')).toBeNull()
  })

  it('publishes or drops the changes of a published trip, telling the page of unsaved work', async () => {
    const onDirtyChange = vi.fn()
    const onSave = await renderEditor({ ...draft, status: 'PUBLISHED' }, 'Europe/Paris', {
      onDirtyChange,
    })
    expect(button('Publier les modifications')).toBeDisabled()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)

    setDate(departure(), '2027-06-19T08:00:00')
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
    fireEvent.click(button('Annuler les modifications'))
    expect(departure()).toHaveValue('2027-06-12T08:00:00')
    expect(screen.getByTestId('departure-shift')).toBeEmptyDOMElement()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)

    setDate(departure(), '2027-06-19T08:00:00')
    fireEvent.click(button('Publier les modifications'))
    expect(onSave.mock.lastCall![0].status).toBe('PUBLISHED')
  })

  it('keeps a cancelled trip cancelled', async () => {
    const onSave = await renderEditor({ ...draft, status: 'CANCELLED' }, 'Europe/Paris')
    setDate(departure(), '2027-06-19T08:00:00')
    fireEvent.click(button('Enregistrer les modifications'))
    expect(onSave.mock.lastCall![0].status).toBe('CANCELLED')
  })

  it('starts an added stage from where the previous one ends, the next day, and opens it', async () => {
    const onSave = await renderEditor({
      ...draft,
      stages: [{ ...draft.stages[0]!, startPlaceId: 'a', endPlaceId: 'b' }],
    })
    fireEvent.click(button('Ajouter une étape'))
    const added = screen.getByTestId('trip-stage-1')
    expect(added).toHaveTextContent('Roscoff')
    expect(within(added).getByLabelText('Date/Heure')).toHaveValue('2027-06-13T08:00:00')
    await act(async () => fireEvent.click(button('Publier')))
    expect(onSave.mock.lastCall![0].stages[1]).toMatchObject({ startPlaceId: 'b' })
  })

  it('says between two stages that the second one leaves from elsewhere', async () => {
    await renderEditor({
      ...draft,
      stages: [
        { ...draft.stages[0]!, startPlaceId: 'a', endPlaceId: 'b' },
        { ...draft.stages[1]!, startPlaceId: 'c' },
      ],
    })
    expect(screen.getByTestId('stage-transfer')).toHaveTextContent(
      /^L'étape 2 repart à 14,\d.km de l'arrivée de l'étape 1$/
    )
  })

  it('moves a stage with its panel, the days staying in place', async () => {
    const onSave = await renderEditor(draft)
    openStage(2)
    fireEvent.click(button('Déplacer vers le haut : Jour 2'))
    expect(names()).toEqual(['Jour 2', 'Jour 1'])
    expect(within(screen.getByTestId('trip-stage-0')).getByLabelText("Nom de l'étape")).toHaveValue(
      'Jour 2'
    )
    await act(async () => fireEvent.click(button('Publier')))
    expect(dates(onSave.mock.lastCall![0])).toEqual(dates(draft))
  })

  it('accepts a trip without stages', async () => {
    const onSave = await renderEditor({ ...draft, stages: [] })
    expect(screen.getByTestId('trip-no-stage')).toBeVisible()
    await act(async () => fireEvent.click(button('Publier')))
    expect(onSave.mock.lastCall![0].stages).toEqual([])
  })
})

describe('TripSheet, the routes of the stages (WEB-362)', () => {
  beforeEach(() => {
    panel.contexts.length = 0
    createRoute.mockReset()
  })
  afterEach(cleanup)

  const stages = trip('2027-06-12T08:00:00', [
    '2027-06-12T08:00:00',
    '2027-06-13T09:00:00',
    '2027-06-14T09:00:00',
  ]).stages
  const tour = (over: Partial<TripRequest['stages'][number]>[]): TripRequest => ({
    ...trip('2027-06-12T08:00:00', []),
    stages: stages.map((stage, i) => ({ ...stage, ...over[i] })),
  })
  const choose = (number: number) =>
    fireEvent.click(
      within(screen.getByTestId(`trip-stage-${number - 1}`)).getByRole('button', {
        name: /^(Choisir un|Changer de) parcours/,
      })
    )

  it('opens the panel from where the stage leaves, to its finish, on its day', async () => {
    await renderEditor(tour([{ startPlaceId: 'a', endPlaceId: 'b' }, { endPlaceId: 'c' }, {}]))
    choose(2)
    expect(screen.getByRole('dialog', { name: 'Jour 2' })).toBeVisible()
    // No start place of its own: the previous stage's finish
    expect(panel.contexts.at(-1)).toMatchObject({
      host: 'stage',
      openEnd: false,
      start: { lat: 48, lng: -4 },
      startName: 'Roscoff',
      end: { lat: 48, lng: -3.8 },
      endName: 'Morlaix',
      endPlaceId: 'c',
    })
    expect(panel.contexts.at(-1)!.wind).toBeUndefined()
    expect(panel.contexts.at(-1)!.dateLabel).toContain('13 juin')
  })

  it('does not take a stage without a finish place for a loop', async () => {
    await renderEditor(tour([{ startPlaceId: 'a' }, {}, {}]))
    choose(1)
    expect(panel.contexts.at(-1)).toMatchObject({ openEnd: true, end: undefined })
  })

  it('gives the route to the stage it was asked for', async () => {
    const onSave = await renderEditor(tour([]))
    choose(3)
    fireEvent.click(screen.getByText('use'))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Publier' })))
    expect(onSave.mock.lastCall![0].stages.map((s: { routeSlug?: string }) => s.routeSlug)).toEqual(
      [undefined, undefined, 'lac']
    )
  })

  it('makes a route named after the trip and the stage, which follows its stage and is sent as made here', async () => {
    let land: (route: unknown) => void = () => {}
    createRoute.mockReturnValue(new Promise((resolve) => (land = resolve)))
    const onSave = await renderEditor(tour([]))
    choose(1)
    fireEvent.click(screen.getByText('make'))
    expect(createRoute.mock.lastCall![0].data.route).toMatchObject({
      name: 'Tour des Alpes – Jour 1',
      visibility: 'PUBLIC_UNLISTED',
    })
    // Nothing may be saved without it; the stage moves meanwhile
    expect(screen.getByRole('button', { name: 'Publier' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer vers le bas : Jour 1' }))
    await act(async () =>
      land({ id: 'r', slug: 'made', name: 'Tour', permissions: { canDelete: true } })
    )
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Publier' })))
    const sent = onSave.mock.lastCall![0] as TripRequest
    expect(sent.stages.map((s) => [s.name, s.routeSlug])).toEqual([
      ['Jour 2', undefined],
      ['Jour 1', 'made'],
      ['Jour 3', undefined],
    ])
    expect(sent.createdRouteSlugs).toEqual(['made'])
  })

  it('leaves in the library a route whose stage was removed while it was being made', async () => {
    let land: (route: unknown) => void = () => {}
    createRoute.mockReturnValue(new Promise((resolve) => (land = resolve)))
    const onSave = await renderEditor(tour([]))
    choose(1)
    fireEvent.click(screen.getByText('make'))
    openStage(1)
    await removeStage(1)
    await act(async () => land({ id: 'r', slug: 'made', name: 'Tour', permissions: {} }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Publier' })))
    const sent = onSave.mock.lastCall![0] as TripRequest
    expect(sent.stages.map((s) => s.routeSlug)).toEqual([undefined, undefined])
    expect(sent.createdRouteSlugs).toBeUndefined()
  })

  it('hands the page its questions: none while nothing was made here', async () => {
    createRoute.mockResolvedValue({
      id: 'r',
      slug: 'made',
      name: 'Tour',
      permissions: { canDelete: true },
    })
    const onLeaveQuestions = vi.fn()
    await renderEditor(tour([]), undefined, { onLeaveQuestions })
    const questions = onLeaveQuestions.mock.lastCall![0]
    expect(questions.pending()).toBe(false)
    choose(1)
    await act(async () => fireEvent.click(screen.getByText('make')))
    expect(questions.pending()).toBe(true)
  })
})

describe('TripSheet, saved as it goes (WEB-363)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    createRoute.mockReset()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  const draft = trip('2027-06-12T08:00:00', ['2027-06-12T08:00:00', '2027-06-13T09:00:00'])
  const published: TripRequest = {
    ...draft,
    status: 'PUBLISHED',
    stages: draft.stages.map((stage, i) => ({ ...stage, id: `s${i}`, routeSlug: `made-${i}` })),
  }
  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const titleField = () => screen.getByLabelText(/Titre du voyage/)

  it('makes the draft once the title is left, never while it is typed', async () => {
    const onCreated = vi.fn()
    const onSave = await renderEditor({ ...draft, name: '' }, undefined, { onCreated })
    fireEvent.change(titleField(), { target: { value: 'Tour' } })
    await tick(20_000)
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.change(titleField(), { target: { value: 'Tour du Finistère' } })
    fireEvent.blur(titleField())
    await tick(1_000)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.lastCall![0]).toMatchObject({ name: 'Tour du Finistère', status: 'DRAFT' })
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ slug: 'tour' }))
  })

  it('sends a created stage back with its id: it is never made twice', async () => {
    const onSave = await renderEditor(draft, 'Europe/Paris')
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }))
    await tick(3_000)
    expect(onSave.mock.lastCall![0].stages[2]!.id).toBeUndefined()
    // The ids handed back are no change of their own
    await tick(20_000)
    expect(onSave).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText("Nom de l'étape"), { target: { value: 'Retour' } })
    await tick(3_000)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave.mock.lastCall![0].stages[2]).toMatchObject({ id: 'new-2-2', name: 'Retour' })
    expect(onSave.mock.lastCall![0].expectedVersion).toBe(2)
  })

  it('stops on a save by someone else, and says so', async () => {
    const onSave = await renderEditor(draft, 'Europe/Paris')
    onSave.mockRejectedValueOnce(
      new ApiClientError(409, { code: ErrorCode.TRIP_VERSION_CONFLICT } as never)
    )
    setDate(departure(), '2027-06-19T08:00:00')
    await tick(3_000)
    expect(screen.getByTestId('sheet-footer-conflict')).toHaveTextContent(
      'Ce voyage a été modifié ailleurs.'
    )
    expect(screen.getByRole('button', { name: 'Publier' })).toBeDisabled()
    setDate(departure(), '2027-06-26T08:00:00')
    await tick(20_000)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('saves a published trip only when asked', async () => {
    const onSave = await renderEditor(published, 'Europe/Paris')
    setDate(departure(), '2027-06-19T08:00:00')
    await tick(20_000)
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByTestId('sheet-footer-state')).toHaveTextContent('Modifications non publiées')
  })

  it('asks nothing about a route taken off and not saved: the saved trip still rides it', async () => {
    const onLeaveQuestions = vi.fn()
    await renderEditor(published, 'Europe/Paris', { onLeaveQuestions })
    fireEvent.click(screen.getByTestId('stage-route-0-remove'))
    await tick(1_000)
    expect(onLeaveQuestions.mock.lastCall![0].pending()).toBe(false)
  })

  it('asks about it once its removal is saved', async () => {
    await renderEditor(published, 'Europe/Paris')
    fireEvent.click(screen.getByTestId('stage-route-0-remove'))
    await tick(1_000)
    expect(screen.queryByTestId('sheet-release-dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Publier les modifications' }))
    await tick(1_000)
    expect(screen.getByTestId('sheet-release-dialog')).toHaveTextContent(
      '« made-0 » a été créé pour ce voyage'
    )
  })
})
