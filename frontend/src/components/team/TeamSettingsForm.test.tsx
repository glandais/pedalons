import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { act, render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { createMemoryRouter, Link, RouterProvider, useParams } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { Visibility, TeamTier } from '@/api/dto'
import type { AssetDto, MediaDto, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('i18next', async (importOriginal) => {
  const original = await importOriginal<typeof import('i18next')>()
  return { ...original, default: { ...original.default, t: (key: string) => key, language: 'fr' } }
})
const toast = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({ notifications: { show: toast } }))

// What the preview query returns, and the refetches asked of it (docs/LEDGER_*.md API-60, plan §9).
const api = vi.hoisted(() => ({
  preview: { data: undefined as unknown, isError: false, isFetching: false },
  refetch: vi.fn(),
  getTeam: vi.fn(),
  updateTeam: vi.fn(),
  changeSlug: vi.fn(),
  invalidateStories: vi.fn(),
  invalidateRollCall: vi.fn(),
}))

vi.mock('@/api/endpoints/teams/teams', () => ({
  getTeam: api.getTeam,
  updateTeam: api.updateTeam,
  useChangeTeamSlug: () => ({ mutateAsync: api.changeSlug }),
  getListTeamsQueryKey: () => ['teams'],
  getGetTeamQueryKey: (slug: string) => ['team', slug],
  usePreviewTeamTimezoneChange: () => ({ ...api.preview, refetch: api.refetch }),
}))
vi.mock('@/lib/rollCallCache', () => ({ invalidateTeamRollCall: api.invalidateRollCall }))
vi.mock('@/lib/rideStoryCache', () => ({ invalidateTeamRideStories: api.invalidateStories }))
vi.mock('@/lib/teamDashboardCache', () => ({
  invalidateTeamDashboard: vi.fn(),
  invalidateTeamEventTimes: vi.fn(),
}))
const places = vi.hoisted(() => ({ place: undefined as unknown }))
vi.mock('@/api/endpoints/places/places', () => ({
  useGetPlace: () => ({ data: places.place }),
}))
// Buttons stand in for picking the place with id « p1 » (or « p2 ») as the default start / end.
vi.mock('../common/PlaceSelect', () => ({
  PlaceSelect: ({
    filterStart,
    value,
    onChange,
    disabled,
  }: {
    filterStart?: boolean
    value?: string
    onChange: (id?: string) => void
    disabled?: boolean
  }) => (
    <>
      <button type="button" disabled={disabled} onClick={() => onChange('p1')}>
        {filterStart ? 'pick-start' : 'pick-end'}:{value ?? 'none'}
      </button>
      {filterStart && (
        <button type="button" onClick={() => onChange(undefined)}>
          clear-start
        </button>
      )}
    </>
  ),
}))
// A plain field stands in for the rich text; it says whether it would show the logo itself.
vi.mock('../common/MediaEditor', () => ({
  MediaEditor: ({
    value,
    onChange,
    hideLogo,
  }: {
    value: MediaDto
    onChange: (value: MediaDto) => void
    hideLogo?: boolean
  }) => (
    <textarea
      data-testid={hideLogo ? 'about' : 'about-with-logo'}
      value={value.markdown}
      onChange={(e) => onChange({ ...value, markdown: e.currentTarget.value })}
    />
  ),
}))
const upload = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/assets/assets', () => ({ uploadAsset: upload }))
// Two buttons stand in for a picked place whose position starts, then stops, resolving.
vi.mock('../common/GeocoderAutocomplete', () => ({
  GeocoderAutocomplete: ({
    onResolvingChange,
    onChange,
    savedLabel,
  }: {
    onResolvingChange?: (resolving: boolean) => void
    onChange?: (point: unknown, label?: string) => void
    savedLabel?: string
  }) => (
    <>
      <span data-testid="location-label">{savedLabel}</span>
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
vi.mock('./TeamLocationMap', () => ({ TeamLocationMap: () => <div data-testid="location-map" /> }))
// A button per zone stands in for the searchable list.
vi.mock('../common/TimezoneSelect', () => ({
  TimezoneSelect: ({ onChange }: { onChange: (zone: string) => void }) => (
    <button type="button" onClick={() => onChange('Asia/Tokyo')}>
      pick-tokyo
    </button>
  ),
}))

import { TeamSettingsForm } from './TeamSettingsForm'
import { paths } from '@/config/paths'
import { stubOnScreen } from '@/test/onScreen'

type Subject = 'identity' | 'departures' | 'visibility' | 'features'

const SAVED = { type: 'Point' as const, coordinates: [2.3, 48.8] }

function teamOf(overrides: Record<string, unknown> = {}): TeamDetailDto {
  return {
    id: 't1',
    slug: 'velo-club',
    name: 'Vélo Club',
    about: { markdown: '', assets: { images: [], attachments: [] } },
    visibility: Visibility.TEAM,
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
    tier: TeamTier.FREE,
    memberCount: 3,
    ...overrides,
  } as unknown as TeamDetailDto
}

function renderPage(subject: Subject, team = teamOf()) {
  const client = new QueryClient()
  client.setQueryData(['team', team.slug], team)

  function Page() {
    const { slug } = useParams<{ slug: string }>()
    // As the frame does: the team of the address, from the cache.
    const { data } = useQuery<TeamDetailDto>({
      queryKey: ['team', slug],
      queryFn: () => new Promise<TeamDetailDto>(() => {}),
      staleTime: Infinity,
    })
    return data ? (
      <>
        <Link to="/ailleurs">ailleurs</Link>
        <TeamSettingsForm team={data} subject={subject} />
      </>
    ) : (
      <p>chargement</p>
    )
  }

  const router = createMemoryRouter(
    [
      { path: paths.teamSettingsIdentity(':slug'), element: <Page /> },
      { path: paths.teamSettings(':slug'), element: <p>sommaire</p> },
      { path: '/ailleurs', element: <p>ailleurs-page</p> },
    ],
    { initialEntries: [paths.teamSettingsIdentity(team.slug)] }
  )
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>
  )
  return router
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'actions.save' }))
const saveButton = () => screen.getByRole('button', { name: 'actions.save' })
const nameField = () => screen.getByDisplayValue(/Vélo|Nouveau/) as HTMLInputElement
const typeName = (value: string) => fireEvent.change(nameField(), { target: { value } })
const sent = () => api.updateTeam.mock.calls[0]![1]
const leaveDialog = () => screen.queryByText('leaveGuard.message')

beforeEach(() => {
  places.place = undefined
  api.preview = { data: undefined, isError: true, isFetching: false }
  api.refetch.mockReset()
  api.getTeam.mockReset().mockImplementation(() => Promise.resolve(teamOf()))
  api.updateTeam.mockReset().mockImplementation(() => Promise.resolve(teamOf()))
  api.changeSlug.mockReset()
  upload.mockReset()
  toast.mockReset()
})

afterEach(cleanup)

describe('saving a settings page (WEB-414)', () => {
  it('sends the team read again, plus the field changed here', async () => {
    // Saved elsewhere since this page opened.
    const fresh = teamOf({ name: 'Renommée ailleurs', geometry: SAVED })
    api.getTeam.mockResolvedValue(fresh)
    renderPage('features')

    fireEvent.click(screen.getByLabelText('teams.create.form.enableAds.label'))
    save()

    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(api.getTeam).toHaveBeenCalledWith('velo-club', { skipErrorToast: true })
    expect(api.updateTeam.mock.calls[0]![0]).toBe('velo-club')
    expect(sent()).toMatchObject({ name: 'Renommée ailleurs', geometry: SAVED, enableAds: false })
    expect(sent().enablePosts).toBe(true)
  })

  it('sends nothing when the team cannot be read again, and keeps what was typed', async () => {
    api.getTeam.mockRejectedValue(new Error('offline'))
    renderPage('identity')
    typeName('Nouveau nom')
    save()

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ message: 'teams.settings.saveFailed', color: 'red' })
    )
    expect(api.updateTeam).not.toHaveBeenCalled()
    expect(nameField().value).toBe('Nouveau nom')
  })

  it('keeps the form, and the guard, when the save fails', async () => {
    api.updateTeam.mockRejectedValue(new Error('nope'))
    const router = renderPage('identity')
    typeName('Nouveau nom')
    save()

    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    await waitFor(() => expect(saveButton()).toBeEnabled())
    expect(router.state.location.pathname).toBe(paths.teamSettingsIdentity('velo-club'))
    expect(nameField().value).toBe('Nouveau nom')
    fireEvent.click(screen.getByText('ailleurs'))
    expect(await screen.findByText('leaveGuard.message')).toBeInTheDocument()
  })

  it('says it is done and returns to the index, without asking', async () => {
    renderPage('identity')
    typeName('Nouveau nom')
    save()

    expect(await screen.findByText('sommaire')).toBeInTheDocument()
    expect(leaveDialog()).toBeNull()
    expect(toast).toHaveBeenCalledWith({ message: 'teams.notifications.updated', color: 'green' })
  })
})

describe('leaving a settings page (WEB-414)', () => {
  it.each(['ailleurs', 'actions.cancelAction'])(
    'asks before leaving a change through « %s », and stays on « Rester »',
    async (link) => {
      renderPage('identity')
      typeName('Nouveau nom')
      fireEvent.click(screen.getByText(link))

      expect(await screen.findByText('leaveGuard.message')).toBeInTheDocument()
      fireEvent.click(screen.getByText('leaveGuard.stay'))
      expect(nameField().value).toBe('Nouveau nom')
      expect(screen.queryByText('sommaire')).toBeNull()
    }
  )

  it('leaves a clean page at once', async () => {
    renderPage('identity')
    fireEvent.click(screen.getByText('actions.cancelAction'))
    expect(await screen.findByText('sommaire')).toBeInTheDocument()
    expect(leaveDialog()).toBeNull()
  })

  it('asks when the slug field is open on a new value', async () => {
    renderPage('identity')
    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    fireEvent.change(screen.getByDisplayValue('velo-club'), { target: { value: 'autre' } })
    fireEvent.click(screen.getByText('ailleurs'))
    expect(await screen.findByText('leaveGuard.message')).toBeInTheDocument()
  })

  it('keeps the name being typed when the slug is saved', async () => {
    api.changeSlug.mockImplementation(() => Promise.resolve(teamOf({ slug: 'nouveau-club' })))
    const router = renderPage('identity')
    typeName('Nouveau nom')
    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    fireEvent.change(screen.getByDisplayValue('velo-club'), { target: { value: 'nouveau-club' } })
    fireEvent.click(screen.getByTitle('actions.save'))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(paths.teamSettingsIdentity('nouveau-club'))
    )
    expect(api.changeSlug).toHaveBeenCalledWith({
      teamSlug: 'velo-club',
      data: { slug: 'nouveau-club' },
    })
    expect(leaveDialog()).toBeNull()
    expect(nameField().value).toBe('Nouveau nom')
  })
})

describe('a slug typed and not confirmed (WEB-414)', () => {
  it('blocks the save and points to the field', async () => {
    renderPage('identity')
    typeName('Nouveau nom')
    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    const slug = screen.getByDisplayValue('velo-club')
    fireEvent.change(slug, { target: { value: 'autre' } })
    nameField().focus()
    // The slug field has its own « actions.save », an icon: this is the page's, by its text.
    fireEvent.click(screen.getByText('actions.save'))

    expect(await screen.findByText('slug.error.unconfirmed')).toBeInTheDocument()
    expect(slug).toHaveFocus()
    expect(api.getTeam).not.toHaveBeenCalled()
    expect(api.updateTeam).not.toHaveBeenCalled()
    expect(api.changeSlug).not.toHaveBeenCalled()
  })
})

describe('while saving, and once the person has left (WEB-414)', () => {
  const pendingUpdate = () => {
    let answer: (team: TeamDetailDto) => void = () => {}
    api.updateTeam.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    return (team: TeamDetailDto) => act(async () => answer(team))
  }
  const leave = async () => {
    fireEvent.click(screen.getByText('ailleurs'))
    fireEvent.click(await screen.findByText('leaveGuard.leave'))
    await screen.findByText('ailleurs-page')
  }

  it('locks the name', async () => {
    pendingUpdate()
    renderPage('identity')
    typeName('Nouveau nom')
    save()
    await waitFor(() => expect(nameField()).toBeDisabled())
  })

  it('does not bring the person back, and still says it is saved', async () => {
    const answer = pendingUpdate()
    const router = renderPage('identity')
    typeName('Nouveau nom')
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    await leave()

    await answer(teamOf({ name: 'Nouveau nom' }))
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ message: 'teams.notifications.updated', color: 'green' })
    )
    expect(router.state.location.pathname).toBe('/ailleurs')
  })

  it('does not bring the person back after a slug change', async () => {
    let answer: (team: TeamDetailDto) => void = () => {}
    api.changeSlug.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const router = renderPage('identity')
    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    fireEvent.change(screen.getByDisplayValue('velo-club'), { target: { value: 'autre' } })
    fireEvent.click(screen.getByTitle('actions.save'))
    await leave()

    await act(async () => answer(teamOf({ slug: 'autre' })))
    expect(router.state.location.pathname).toBe('/ailleurs')
  })
})

describe('change of zone (API-60)', () => {
  it('asks the preview again when it failed, instead of reopening on the cached error', async () => {
    renderPage('departures')
    fireEvent.click(screen.getByText('pick-tokyo'))
    save()

    await waitFor(() => expect(api.refetch).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('teams.settings.timezoneChange.error')).toBeTruthy()
    expect(api.getTeam).not.toHaveBeenCalled()
    expect(api.updateTeam).not.toHaveBeenCalled()
  })

  it('offers a retry from the failed preview, and keeps Confirm disabled', async () => {
    renderPage('departures')
    fireEvent.click(screen.getByText('pick-tokyo'))
    save()
    await screen.findByText('generic.retry')
    api.refetch.mockReset()

    fireEvent.click(screen.getByText('generic.retry'))
    expect(api.refetch).toHaveBeenCalledTimes(1)
    const confirm = screen.getByText('teams.settings.timezoneChange.confirm').closest('button')
    expect(confirm?.disabled).toBe(true)
  })

  it('saves the zone once confirmed', async () => {
    api.preview = {
      data: { from: 'Europe/Paris', to: 'Asia/Tokyo', upcoming: 0, past: 0 },
      isError: false,
      isFetching: false,
    }
    renderPage('departures')
    fireEvent.click(screen.getByText('pick-tokyo'))
    save()
    fireEvent.click(await screen.findByText('teams.settings.timezoneChange.confirm'))
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().timezone).toBe('Asia/Tokyo')
  })
})

describe('going private', () => {
  it('is confirmed before anything is sent', async () => {
    api.getTeam.mockResolvedValue(teamOf({ visibility: Visibility.PUBLIC }))
    renderPage('visibility', teamOf({ visibility: Visibility.PUBLIC }))
    fireEvent.click(screen.getByRole('combobox', { name: 'teams.create.form.visibility.label' }))
    fireEvent.click(screen.getByRole('option', { name: 'visibility.team', hidden: true }))
    save()

    expect(await screen.findByText('teams.settings.goPrivate.message')).toBeInTheDocument()
    expect(api.updateTeam).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('teams.settings.goPrivate.confirm'))
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().visibility).toBe(Visibility.TEAM)
  })
})

describe('validation of one page only (WEB-414)', () => {
  const tooLong = () =>
    teamOf({ about: { markdown: 'a'.repeat(2001), assets: { images: [], attachments: [] } } })

  it('lets a team whose description is too long save its features', async () => {
    api.getTeam.mockResolvedValue(tooLong())
    renderPage('features', tooLong())
    fireEvent.click(screen.getByLabelText('teams.create.form.enableAds.label'))
    expect(saveButton()).toBeEnabled()
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
  })
})

describe('default places', () => {
  it('shows both pickers', () => {
    renderPage('departures')
    expect(screen.getByText('teams.create.form.defaultStartPlace.label')).toBeInTheDocument()
    expect(screen.getByText('teams.create.form.defaultEndPlace.label')).toBeInTheDocument()
  })

  it('locks the pickers while saving', async () => {
    api.updateTeam.mockReturnValue(new Promise(() => {}))
    renderPage('departures')
    fireEvent.click(screen.getByText(/pick-start/))
    save()
    await waitFor(() => expect(screen.getByText(/pick-start/)).toBeDisabled())
    expect(screen.getByText(/pick-end/)).toBeDisabled()
  })

  it('sends the picked ids in the request', async () => {
    renderPage('departures')
    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText(/pick-end/))
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent()).toMatchObject({ defaultStartPlaceId: 'p1', defaultEndPlaceId: 'p1' })
  })

  const elsewhere = { type: 'Point', coordinates: [4.8, 45.7] }

  it('proposes the place as the team location, and sends it only when accepted', async () => {
    places.place = { id: 'p1', geometry: elsewhere }
    api.getTeam.mockResolvedValue(teamOf({ geometry: SAVED }))
    renderPage('departures', teamOf({ geometry: SAVED }))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
    fireEvent.click(screen.getByText(/pick-start/))
    expect(screen.getByTestId('team-default-start-location-proposal')).toBeInTheDocument()
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.useAsLocation'))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
    expect(screen.getByTestId('team-location-will-move')).toBeInTheDocument()
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().geometry).toEqual(elsewhere)
  })

  it('leaves the location alone when the proposal is declined', async () => {
    places.place = { id: 'p1', geometry: elsewhere }
    const fresh = teamOf({ geometry: { type: 'Point', coordinates: [1, 1] } })
    api.getTeam.mockResolvedValue(fresh)
    renderPage('departures', teamOf({ geometry: SAVED }))
    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.dismiss'))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    // Not one of the changes: the location just read is kept.
    expect(sent().geometry).toEqual({ type: 'Point', coordinates: [1, 1] })
  })

  it('takes the accepted location back when the start place changes again', async () => {
    places.place = { id: 'p1', geometry: elsewhere }
    api.getTeam.mockResolvedValue(teamOf({ geometry: SAVED }))
    renderPage('departures', teamOf({ geometry: SAVED }))
    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.useAsLocation'))
    fireEvent.click(screen.getByText('clear-start'))
    expect(screen.queryByTestId('team-location-will-move')).toBeNull()
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().geometry).toEqual(SAVED)
  })

  it('is not proposed when the location already matches', () => {
    places.place = { id: 'p1', geometry: elsewhere }
    renderPage('departures', teamOf({ geometry: elsewhere }))
    fireEvent.click(screen.getByText(/pick-start/))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
  })
})

describe('features, visibility and places being resolved', () => {
  it('sends the group toggles once switched off (API-237)', async () => {
    renderPage('features')
    fireEvent.click(screen.getByTestId('team-enable-group-capacity'))
    fireEvent.click(screen.getByTestId('team-enable-group-leader'))
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent()).toMatchObject({ enableGroupCapacity: false, enableGroupLeader: false })
  })

  it('sends « Raconter la sortie » once switched off, and keeps what the team has (API-347)', async () => {
    renderPage('features')
    fireEvent.click(screen.getByTestId('team-enable-ride-stories'))
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent()).toMatchObject({ enableRideStories: false, enableGroupLeader: true })
    await waitFor(() =>
      expect(api.invalidateStories).toHaveBeenCalledWith(expect.anything(), 'velo-club')
    )
  })

  it('sends the roll call once switched on, and reads the rides again (API-348)', async () => {
    api.invalidateRollCall.mockClear()
    renderPage('features')
    const box = screen.getByTestId('team-enable-roll-call')
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent()).toMatchObject({ enableRollCall: true, enableRideStories: true })
    await waitFor(() =>
      expect(api.invalidateRollCall).toHaveBeenCalledWith(expect.anything(), 'velo-club')
    )
  })

  it('leaves the texts read alone when that setting did not change (API-347)', async () => {
    api.invalidateStories.mockClear()
    renderPage('features')
    fireEvent.click(screen.getByTestId('team-enable-group-leader'))
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByText('sommaire')).toBeTruthy())
    expect(api.invalidateStories).not.toHaveBeenCalled()
  })

  it('greys « Raconter la sortie » without rides (API-347)', () => {
    renderPage('features', teamOf({ enableRides: false }))
    expect(screen.getByTestId('team-enable-ride-stories')).toBeDisabled()
  })

  it('keeps Save disabled while a picked place has no position yet (API-129)', () => {
    renderPage('identity')
    fireEvent.click(screen.getByText('geocode-start'))
    expect(saveButton()).toBeDisabled()
    fireEvent.click(screen.getByText('geocode-end'))
    expect(saveButton()).toBeEnabled()
  })

  it('lets the team admins choose the visibility (API-228)', () => {
    renderPage('visibility')
    expect(
      screen.getByRole('combobox', { name: 'teams.create.form.visibility.label' })
    ).toBeTruthy()
  })

  it('says a private team can still publish by link, and offers no way to join', () => {
    renderPage('visibility')
    expect(screen.getByTestId('team-private-hint')).toBeTruthy()
    expect(screen.queryByTestId('team-joinable')).toBeNull()
  })

  const way = (name: 'free' | 'request') =>
    screen.getByRole('radio', {
      name: new RegExp(`teams\\.create\\.form\\.join\\.${name}$`),
    }) as HTMLInputElement

  it('offers the two ways to join, and no private line, for a public team', () => {
    renderPage('visibility', teamOf({ visibility: Visibility.PUBLIC, joinable: false }))
    expect(screen.queryByTestId('team-private-hint')).toBeNull()
    expect(screen.getByTestId('team-joinable')).toBeTruthy()
    expect(way('request').checked).toBe(true)
    expect(way('free').checked).toBe(false)
  })

  it.each([
    ['free', false, true],
    ['request', true, false],
  ] as const)('sends joinable for « %s »', async (name, before, after) => {
    const team = teamOf({ visibility: Visibility.PUBLIC_UNLISTED, joinable: before })
    api.getTeam.mockResolvedValue(team)
    renderPage('visibility', team)
    fireEvent.click(way(name))
    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().joinable).toBe(after)
  })
})

describe('logo (WEB-414)', () => {
  it('shows it once, between the name and the description', () => {
    renderPage('identity')
    const logo = screen.getByText('logo.title')
    const about = screen.getByTestId('about')
    expect(nameField().compareDocumentPosition(logo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(logo.compareDocumentPosition(about)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('keeps the text typed while the logo uploads, and sends both', async () => {
    let answer: (asset: AssetDto) => void = () => {}
    upload.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    renderPage('identity')

    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] },
    })
    fireEvent.change(screen.getByTestId('about'), { target: { value: 'tapé pendant' } })
    await act(async () =>
      answer({ id: 'l1', fileName: 'logo.png', contentType: 'image/png', url: '/l1' })
    )
    await screen.findByText('logo.change')

    save()
    await waitFor(() => expect(api.updateTeam).toHaveBeenCalled())
    expect(sent().media).toMatchObject({
      markdown: 'tapé pendant',
      assets: { logo: { id: 'l1' } },
    })
  })
})

describe('readable location (WEB-414)', () => {
  const label = () => screen.getByTestId('location-label').textContent
  const startPlace = (coordinates: number[]) => ({
    id: 'p1',
    name: 'Parking du stade',
    geometry: { type: 'Point', coordinates },
  })
  beforeEach(stubOnScreen)

  it('says a saved position, with a small map, when nothing names it', async () => {
    renderPage('identity', teamOf({ geometry: SAVED }))
    expect(label()).toBe('geocoder.savedPosition')
    expect(await screen.findByTestId('location-map')).toBeInTheDocument()
  })

  it('takes the name of the default start place at the same point, without a map', () => {
    renderPage(
      'identity',
      teamOf({ geometry: SAVED, defaultStartPlace: startPlace(SAVED.coordinates) })
    )
    expect(label()).toBe('Parking du stade')
    expect(screen.queryByTestId('deferred-map')).toBeNull()
  })

  it('does not take the name of a start place elsewhere', () => {
    renderPage(
      'identity',
      teamOf({ geometry: SAVED, defaultStartPlace: startPlace([2.3001, 48.8]) })
    )
    expect(label()).toBe('geocoder.savedPosition')
  })

  it('takes the name of the address just picked', () => {
    renderPage('identity')
    expect(screen.queryByTestId('deferred-map')).toBeNull()
    fireEvent.click(screen.getByText('pick-location'))
    expect(label()).toBe('Rennes, France')
    expect(screen.queryByTestId('deferred-map')).toBeNull()
  })
})
