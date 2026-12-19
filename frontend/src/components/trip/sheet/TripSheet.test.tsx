import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeamDetailDto, TripRequest } from '@/api/dto'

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
import { getGetPlaceQueryKey } from '@/api/endpoints/places/places'
import { TripSheet } from './TripSheet'

const team = {
  slug: 'club',
  timezone: 'Europe/Paris',
  visibility: 'PUBLIC',
  allowedContentVisibilities: { trip: ['PUBLIC'] },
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

const place = (id: string, name: string, lon: number) => ({
  id,
  name,
  geometry: { type: 'Point', coordinates: [lon, 48] },
})

async function renderEditor(
  initialValues: TripRequest,
  timezone?: string,
  props: Partial<React.ComponentProps<typeof TripSheet>> = {}
) {
  const onSubmit = vi.fn()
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
              onSave={onSubmit}
              onClose={() => {}}
              isPending={false}
              timezone={timezone}
              {...props}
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

async function submitted(onSubmit: ReturnType<typeof vi.fn>): Promise<TripRequest> {
  fireEvent.click(
    screen.getByRole('button', { name: /^(Enregistrer le brouillon|Publier les modifications)$/ })
  )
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
    expect(screen.getAllByTestId('trip-footer-note')[0]).toHaveTextContent(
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

  it('keeps a draft or publishes it, the status being the button’s', async () => {
    const onSave = await renderEditor(draft)
    fireEvent.click(button('Enregistrer le brouillon'))
    expect(onSave.mock.lastCall![0].status).toBe('DRAFT')
    fireEvent.click(button('Publier'))
    expect(onSave.mock.lastCall![0].status).toBe('PUBLISHED')
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('refuses a trip without a title, and says so', async () => {
    await renderEditor({ ...draft, name: '' })
    expect(button('Enregistrer le brouillon')).toBeDisabled()
    expect(button('Publier')).toBeDisabled()
    expect(screen.getByTestId('trip-footer-state')).toHaveTextContent('Il manque le titre')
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
      currentSlug: 'tour',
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
    const onSave = await renderEditor({ ...draft, status: 'CANCELLED' }, 'Europe/Paris', {
      currentSlug: 'tour',
    })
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
    fireEvent.click(button('Enregistrer le brouillon'))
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
    fireEvent.click(button('Enregistrer le brouillon'))
    expect(dates(onSave.mock.lastCall![0])).toEqual(dates(draft))
  })

  it('accepts a trip without stages', async () => {
    const onSave = await renderEditor({ ...draft, stages: [] })
    expect(screen.getByTestId('trip-no-stage')).toBeVisible()
    fireEvent.click(button('Enregistrer le brouillon'))
    expect(onSave.mock.lastCall![0].stages).toEqual([])
  })
})
