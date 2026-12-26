import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Visibility } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({ mutate: vi.fn() }))

vi.mock('@/api/endpoints/teams/teams', () => ({
  useCreateTeam: () => ({ mutate: state.mutate, isPending: false }),
  getListTeamsQueryKey: () => ['teams'],
}))
// Two buttons stand in for a picked place whose position starts, then stops, resolving.
vi.mock('../common/GeocoderAutocomplete', () => ({
  GeocoderAutocomplete: ({
    onResolvingChange,
    onChange,
  }: {
    onResolvingChange?: (resolving: boolean) => void
    onChange?: (point: unknown, label?: string) => void
  }) => (
    <>
      <button
        type="button"
        onClick={() => onChange?.({ type: 'Point', coordinates: [-1.68, 48.11] }, 'Rennes, France')}
      >
        pick-location
      </button>
      <button type="button" onClick={() => onResolvingChange?.(true)}>
        geocode-start
      </button>
      <button type="button" onClick={() => onResolvingChange?.(false)}>
        geocode-end
      </button>
    </>
  ),
}))
vi.mock('../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('./TeamLocationMap', () => ({ TeamLocationMap: () => <div data-testid="location-map" /> }))
vi.mock('../common/TimezoneSelect', () => ({ TimezoneSelect: () => null }))

import { TeamForm } from './TeamForm'

function renderForm(visibility: Visibility = Visibility.TEAM) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamForm
            onSuccess={vi.fn()}
            initialValues={{
              name: 'Vélo Club',
              media: { markdown: '', assets: { images: [], attachments: [] } },
              visibility,
              joinable: true,
              enableTrips: true,
              enableAds: true,
              enablePosts: true,
              enableRides: true,
              enableRoutes: true,
              enableMemberDirectory: false,
              postsAsTeamByDefault: true,
              enableGroupCapacity: true,
              enableGroupLeader: true,
              enableRideStories: true,
              enableRollCall: false,
              timezone: 'Europe/Paris',
            }}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

beforeEach(() => state.mutate.mockReset())
afterEach(cleanup)

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'teams.create.button' }))
const sent = () => state.mutate.mock.calls[0]![0].data

describe('TeamForm — creation', () => {
  it('has no logo nor default place pickers: both need a team', () => {
    renderForm()
    expect(screen.queryByText('logo.title')).toBeNull()
    expect(screen.queryByText('teams.create.form.defaultStartPlace.label')).toBeNull()
    expect(screen.queryByText('teams.create.form.defaultEndPlace.label')).toBeNull()
  })

  it('keeps the button disabled while a picked place has no position yet (API-129)', () => {
    renderForm()
    const create = () => screen.getByRole('button', { name: 'teams.create.button' })

    fireEvent.click(screen.getByText('geocode-start'))
    expect(create()).toBeDisabled()

    fireEvent.click(screen.getByText('geocode-end'))
    expect(create()).toBeEnabled()
  })

  it.each(['free', 'request'] as const)('sends the way to join « %s » (API-228)', async (name) => {
    renderForm(Visibility.PUBLIC)
    fireEvent.click(
      screen.getByRole('radio', { name: new RegExp(`teams\\.create\\.form\\.join\\.${name}$`) })
    )
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().joinable).toBe(name === 'free')
  })

  it('offers « Raconter la sortie », on, and sends it off once unticked (API-347)', async () => {
    renderForm()
    const box = screen.getByTestId('team-enable-ride-stories')
    expect(box).toBeChecked()
    fireEvent.click(box)
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().enableRideStories).toBe(false)
  })

  it('offers the roll call, off, and sends it once ticked (API-348)', async () => {
    renderForm()
    const box = screen.getByTestId('team-enable-roll-call')
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().enableRollCall).toBe(true)
  })

  it('says a private team can still publish by link, and offers no way to join', () => {
    renderForm(Visibility.TEAM)
    expect(screen.getByTestId('team-private-hint')).toBeTruthy()
    expect(screen.queryByTestId('team-joinable')).toBeNull()
  })
})

describe('the meeting place of a new team (API-303)', () => {
  const box = () => screen.queryByLabelText('teams.create.form.meetingPlace.enabled')

  it('offers the box only once a location is chosen', async () => {
    renderForm()
    expect(box()).toBeNull()
    fireEvent.click(screen.getByText('pick-location'))
    expect(await screen.findByLabelText('teams.create.form.meetingPlace.enabled')).toBeVisible()
  })

  it('sends the place when the box is ticked', async () => {
    renderForm()
    fireEvent.click(screen.getByText('pick-location'))
    fireEvent.click(await screen.findByLabelText('teams.create.form.meetingPlace.enabled'))
    expect(screen.getByRole('button', { name: 'teams.create.button' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/teams.create.form.meetingPlace.nameLabel/), {
      target: { value: ' Local du club ' },
    })
    fireEvent.change(screen.getByLabelText('teams.create.form.meetingPlace.addressLabel'), {
      target: { value: '1 rue du Port' },
    })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'teams.create.button' })).toBeEnabled()
    )
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().meetingPlace).toEqual({ name: 'Local du club', address: '1 rue du Port' })
  })

  it('sends nothing (null) when the box is not ticked', async () => {
    renderForm()
    fireEvent.click(screen.getByText('pick-location'))
    await screen.findByLabelText('teams.create.form.meetingPlace.enabled')
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().meetingPlace).toBeUndefined()
  })
})
