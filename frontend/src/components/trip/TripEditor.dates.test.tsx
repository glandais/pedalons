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
vi.mock('../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('../common/PlaceSelect', () => ({ PlaceSelect: () => null }))
vi.mock('../route/RoutePickerModal', () => ({ RoutePickerModal: () => null }))
vi.mock('../route/CreateRouteModal', () => ({ CreateRouteModal: () => null }))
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
import { TripEditor } from './TripEditor'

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

async function renderEditor(initialValues: TripRequest, timezone?: string) {
  const onSubmit = vi.fn()
  await act(async () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <TripEditor
              team={team}
              teamSlug="club"
              initialValues={initialValues}
              onSubmit={onSubmit}
              onCancel={() => {}}
              isPending={false}
              timezone={timezone}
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
const openStage = (number: number) => fireEvent.click(screen.getAllByRole('tab')[number]!)
const stageDate = () =>
  within(screen.getByRole('tabpanel')).getByLabelText('Date/Heure') as HTMLInputElement

async function submitted(onSubmit: ReturnType<typeof vi.fn>): Promise<TripRequest> {
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalled())
  return onSubmit.mock.calls[0]![0]
}
const dates = (request: TripRequest) => [request.dateTime, ...request.stages.map((s) => s.dateTime)]

describe('TripEditor, the dates (WEB-361)', () => {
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
    expect(screen.getByTestId('trip-out-of-order')).toHaveTextContent(
      "1 étape n'est pas dans l'ordre des dates"
    )
    expect(dates(await submitted(onSubmit))).toEqual([
      '2027-06-10T09:00:00',
      '2027-06-12T08:00:00',
      '2027-06-10T09:00:00',
    ])
  })

  it('puts the stages back in date order, the open tab following its stage', async () => {
    const onSubmit = await renderEditor(
      trip('2027-06-12T08:00:00', ['2027-06-13T08:00:00', '2027-06-12T08:00:00'])
    )
    openStage(2)
    fireEvent.click(
      screen.getByRole('button', { name: "Remettre les étapes dans l'ordre des dates" })
    )
    expect(screen.getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true')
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
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    expect(departure()).toHaveValue('2027-06-12T08:00:00')
    setDate(departure(), '2027-06-20T08:00:00')
    expect(screen.getByTestId('departure-shift')).toBeEmptyDOMElement()
    expect(dates(await submitted(onSubmit))).toEqual(['2027-06-20T08:00:00'])
  })
})
