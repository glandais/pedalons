import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Visibility, TeamTier } from '@/api/dto'
import type { AssetDto, MediaDto, TeamDetailDto, UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

// What the preview query returns, and the refetches asked of it (docs/LEDGER_*.md API-60, plan §9).
const state = vi.hoisted(() => ({
  preview: {
    data: undefined as unknown,
    isError: false,
    isFetching: false,
  },
  refetch: vi.fn(),
  mutate: vi.fn(),
  adminMutate: vi.fn(),
  adminTeam: undefined as { tierNote?: string } | undefined,
}))

vi.mock('@/api/endpoints/teams/teams', () => ({
  useCreateTeam: () => ({ mutate: state.mutate, isPending: false }),
  useUpdateTeam: () => ({ mutate: state.mutate, isPending: false }),
  getListTeamsQueryKey: () => ['teams'],
  getGetTeamQueryKey: (slug: string) => ['team', slug],
  usePreviewTeamTimezoneChange: () => ({ ...state.preview, refetch: state.refetch }),
}))
vi.mock('@/api/endpoints/admin-teams/admin-teams', () => ({
  useAdminUpdateTeamAttributes: () => ({ mutate: state.adminMutate, isPending: false }),
  useAdminGetTeam: () => ({ data: state.adminTeam }),
  getAdminGetTeamQueryKey: (teamId: string) => ['admin-team', teamId],
  getAdminListTeamsQueryKey: () => ['admin-teams'],
}))
vi.mock('@/lib/teamDashboardCache', () => ({
  invalidateTeamDashboard: vi.fn(),
  invalidateTeamEventTimes: vi.fn(),
}))
const places = vi.hoisted(() => ({ place: undefined as unknown }))
vi.mock('@/api/endpoints/places/places', () => ({
  useGetPlace: () => ({ data: places.place }),
}))
// A button stands in for picking the place with id « p1 » as the default start / end.
vi.mock('../common/PlaceSelect', () => ({
  PlaceSelect: ({
    filterStart,
    value,
    onChange,
  }: {
    filterStart?: boolean
    value?: string
    onChange: (id?: string) => void
  }) => (
    <button type="button" onClick={() => onChange('p1')}>
      {filterStart ? 'pick-start' : 'pick-end'}:{value ?? 'none'}
    </button>
  ),
}))
vi.mock('../common/SlugEditor', () => ({ SlugEditor: () => null }))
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

import { TeamForm } from './TeamForm'
import { stubOnScreen } from '@/test/onScreen'

function renderForm(
  tier?: TeamTier,
  {
    create = false,
    visibility = Visibility.TEAM,
    joinable,
    geometry,
    defaultStartPlaceId,
  }: {
    create?: boolean
    visibility?: Visibility
    joinable?: boolean
    geometry?: { type: 'Point'; coordinates: number[] }
    defaultStartPlaceId?: string
  } = {}
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamForm
            teamSlug={create ? undefined : 'velo-club'}
            teamId={create ? undefined : 't1'}
            create={create}
            onSuccess={vi.fn()}
            plan={create ? undefined : { tier: TeamTier.FREE, memberCount: 24, memberLimit: 25 }}
            initialValues={{
              name: 'Vélo Club',
              media: { markdown: '', assets: { images: [], attachments: [] } },
              visibility,
              enableTrips: true,
              enableAds: true,
              enablePosts: true,
              enableRides: true,
              enableRoutes: true,
              enableMemberDirectory: false,
              postsAsTeamByDefault: true,
              enableGroupCapacity: true,
              enableGroupLeader: true,
              timezone: 'Europe/Paris',
              tier,
              joinable,
              geometry: geometry as never,
              defaultStartPlaceId,
            }}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

beforeEach(() => {
  places.place = undefined
  state.preview = { data: undefined, isError: true, isFetching: false }
  state.refetch.mockReset()
  state.mutate.mockReset()
  state.adminMutate.mockReset()
  state.adminTeam = undefined
})

afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false, user: null, accessToken: null })
})

function signInPlatformAdmin() {
  useAuthStore.setState({
    isInitialized: true,
    isAuthenticated: true,
    accessToken: 'at',
    user: {
      id: 'u1',
      displayName: 'Root',
      email: 'root@example.com',
      platformRole: 'PLATFORM_ADMIN',
    } as UserDto,
  })
}

// Saves the team, then runs the team update's success so the platform attributes go out.
function saveAndSendAttributes() {
  state.mutate.mockImplementation((_vars, opts?: { onSuccess?: (team: TeamDetailDto) => void }) =>
    opts?.onSuccess?.({ slug: 'velo-club' } as TeamDetailDto)
  )
  fireEvent.click(screen.getByText('actions.save'))
}

function pickTier(tier: TeamTier) {
  fireEvent.click(screen.getByTestId('team-tier'))
  fireEvent.click(screen.getByRole('option', { name: `teams.tier.${tier}`, hidden: true }))
}

describe('TeamForm — change of zone', () => {
  it('asks the preview again when it failed, instead of reopening on the cached error', async () => {
    renderForm()
    fireEvent.click(screen.getByText('pick-tokyo'))
    fireEvent.click(screen.getByText('actions.save'))

    await waitFor(() => expect(state.refetch).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('teams.settings.timezoneChange.error')).toBeTruthy()
    expect(state.mutate).not.toHaveBeenCalled()
  })

  it('offers a retry from the failed preview, and keeps Confirm disabled', async () => {
    renderForm()
    fireEvent.click(screen.getByText('pick-tokyo'))
    fireEvent.click(screen.getByText('actions.save'))
    state.refetch.mockReset()

    fireEvent.click(await screen.findByText('generic.retry'))
    expect(state.refetch).toHaveBeenCalledTimes(1)

    const confirm = screen.getByText('teams.settings.timezoneChange.confirm').closest('button')
    expect(confirm?.disabled).toBe(true)
  })
})

describe('TeamForm — place being resolved (docs/LEDGER_*.md API-129)', () => {
  it('sends the group toggles once switched off (API-237)', () => {
    renderForm()
    fireEvent.click(screen.getByTestId('team-enable-group-capacity'))
    fireEvent.click(screen.getByTestId('team-enable-group-leader'))
    fireEvent.click(screen.getByText('actions.save'))
    expect(state.mutate.mock.calls[0][0].data).toMatchObject({
      enableGroupCapacity: false,
      enableGroupLeader: false,
    })
  })

  it('keeps Save disabled while a picked place has no position yet', () => {
    renderForm()
    const save = () => screen.getByText('actions.save').closest('button')

    fireEvent.click(screen.getByText('geocode-start'))
    expect(save()?.disabled).toBe(true)

    fireEvent.click(screen.getByText('geocode-end'))
    expect(save()?.disabled).toBe(false)
  })
})

describe('TeamForm — plan (docs/LEDGER_*.md BILL-10)', () => {
  it('sends no attributes when neither the tier nor the note was touched (WEB-225)', () => {
    signInPlatformAdmin()
    state.adminTeam = { tierNote: 'club pilote' }
    // Read FREE at mount: another session may have unlocked the team since. Re-sending FREE with
    // any other setting would downgrade it.
    renderForm(TeamTier.FREE)

    const note = screen.getByTestId('team-tier-note') as HTMLTextAreaElement
    expect(note.value).toBe('club pilote')
    saveAndSendAttributes()

    expect(state.adminMutate).not.toHaveBeenCalled()
  })

  it('sends the tier once changed, and leaves the note out when it was not touched', () => {
    signInPlatformAdmin()
    state.adminTeam = { tierNote: 'club pilote' }
    renderForm(TeamTier.FREE)

    pickTier(TeamTier.UNLOCKED)
    saveAndSendAttributes()

    expect(state.adminMutate).toHaveBeenCalledTimes(1)
    const data = state.adminMutate.mock.calls[0][0].data
    expect(data.tier).toBe(TeamTier.UNLOCKED)
    expect('tierNote' in data).toBe(false)
  })

  it('sends the note once edited, blank included so the backend clears it', () => {
    signInPlatformAdmin()
    state.adminTeam = { tierNote: 'club pilote' }
    renderForm(TeamTier.FREE)

    fireEvent.change(screen.getByTestId('team-tier-note'), { target: { value: '' } })
    saveAndSendAttributes()

    const data = state.adminMutate.mock.calls[0][0].data
    expect('tier' in data).toBe(false)
    expect(data.tierNote).toBe('')
  })

  it('leaves the platform admin the selector, without the summary (WEB-414)', () => {
    signInPlatformAdmin()
    renderForm(TeamTier.FREE)

    expect(screen.getByTestId('team-tier')).toBeEnabled()
    expect(screen.getByText('teams.settings.platformAdmin.title')).toBeInTheDocument()
    expect(screen.queryByTestId('team-plan')).toBeNull()
  })

  it('tells a team admin the plan, with no greyed field nor platform section (WEB-414)', () => {
    renderForm(TeamTier.FREE)

    expect(screen.getByTestId('team-plan')).toBeInTheDocument()
    expect(screen.queryByTestId('team-tier')).toBeNull()
    expect(screen.queryByText('teams.settings.platformAdmin.title')).toBeNull()
  })

  it('shows no note to a team admin, and sends no attributes', () => {
    renderForm(TeamTier.FREE)

    expect(screen.queryByTestId('team-tier-note')).toBeNull()
    saveAndSendAttributes()
    expect(state.adminMutate).not.toHaveBeenCalled()
  })
})

describe('TeamForm — visibility and joining (docs/LEDGER_*.md API-228)', () => {
  it('always lets the team admins choose the visibility', () => {
    renderForm(TeamTier.FREE)

    expect(
      screen.getByRole('combobox', { name: 'teams.create.form.visibility.label' })
    ).toBeTruthy()
  })

  it('says a private team can still publish by link, and offers no way to join', () => {
    renderForm(TeamTier.FREE, { visibility: Visibility.TEAM })

    expect(screen.getByTestId('team-private-hint')).toBeTruthy()
    expect(screen.queryByTestId('team-joinable')).toBeNull()
  })

  const way = (name: 'free' | 'request') =>
    screen.getByRole('radio', {
      name: new RegExp(`teams\\.create\\.form\\.join\\.${name}$`),
    }) as HTMLInputElement

  it('offers the two ways to join, and no private line, for a public team', () => {
    renderForm(TeamTier.FREE, { visibility: Visibility.PUBLIC, joinable: false })

    expect(screen.queryByTestId('team-private-hint')).toBeNull()
    expect(screen.getByTestId('team-joinable')).toBeTruthy()
    expect(way('request').checked).toBe(true)
    expect(way('free').checked).toBe(false)
  })

  it.each([
    ['free', false, true],
    ['request', true, false],
  ] as const)('sends joinable for « %s »', async (name, before, after) => {
    renderForm(TeamTier.FREE, { visibility: Visibility.PUBLIC_UNLISTED, joinable: before })

    fireEvent.click(way(name))
    fireEvent.click(screen.getByText('actions.save'))

    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(state.mutate.mock.calls[0][0].data.joinable).toBe(after)
  })
})

describe('TeamForm — logo (docs/LEDGER_*.md WEB-414)', () => {
  it('shows it once, between the name and the description, when editing', () => {
    renderForm()
    const logo = screen.getByText('logo.title')
    const name = screen.getByDisplayValue('Vélo Club')
    const about = screen.getByTestId('about')
    expect(name.compareDocumentPosition(logo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(logo.compareDocumentPosition(about)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('has none at creation: the upload needs a team', () => {
    renderForm(undefined, { create: true })
    expect(screen.queryByText('logo.title')).toBeNull()
  })

  it('keeps the text typed while the logo uploads, and sends both', async () => {
    let answer: (asset: AssetDto) => void = () => {}
    upload.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { container } = renderForm()

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] },
    })
    fireEvent.change(screen.getByTestId('about'), { target: { value: 'tapé pendant' } })
    answer({ id: 'l1', fileName: 'logo.png', contentType: 'image/png', url: '/l1' })
    await screen.findByText('logo.change')

    fireEvent.click(screen.getByText('actions.save'))
    expect(state.mutate.mock.calls[0][0].data.media).toMatchObject({
      markdown: 'tapé pendant',
      assets: { logo: { id: 'l1' } },
    })
  })
})

describe('TeamForm — readable location (docs/LEDGER_*.md WEB-414)', () => {
  const SAVED = { type: 'Point' as const, coordinates: [2.3, 48.8] }
  const label = () => screen.getByTestId('location-label').textContent
  beforeEach(stubOnScreen)

  it('says a saved position, with a small map, when nothing names it', async () => {
    renderForm(undefined, { geometry: SAVED })
    expect(label()).toBe('geocoder.savedPosition')
    expect(await screen.findByTestId('location-map')).toBeInTheDocument()
  })

  it('takes the name of the default start place at the same point, without a map', () => {
    places.place = { id: 'p1', name: 'Parking du stade', geometry: SAVED }
    renderForm(undefined, { geometry: SAVED, defaultStartPlaceId: 'p1' })
    expect(label()).toBe('Parking du stade')
    expect(screen.queryByTestId('deferred-map')).toBeNull()
  })

  it('does not take the name of a start place elsewhere', () => {
    places.place = {
      id: 'p1',
      name: 'Parking du stade',
      geometry: { type: 'Point', coordinates: [2.3001, 48.8] },
    }
    renderForm(undefined, { geometry: SAVED, defaultStartPlaceId: 'p1' })
    expect(label()).toBe('geocoder.savedPosition')
  })

  it('takes the name of the address just picked, then of the start place accepted instead', () => {
    places.place = { id: 'p1', name: 'Parking du stade', geometry: SAVED }
    renderForm()
    expect(screen.queryByTestId('deferred-map')).toBeNull()
    fireEvent.click(screen.getByText('pick-location'))
    expect(label()).toBe('Rennes, France')
    expect(screen.queryByTestId('deferred-map')).toBeNull()

    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.useAsLocation'))
    expect(label()).toBe('Parking du stade')
  })
})

describe('TeamForm — default places', () => {
  it('shows both pickers when editing, none at creation', () => {
    renderForm()
    expect(screen.getByText('teams.create.form.defaultStartPlace.label')).toBeInTheDocument()
    expect(screen.getByText('teams.create.form.defaultEndPlace.label')).toBeInTheDocument()
    cleanup()
    renderForm(undefined, { create: true })
    expect(screen.queryByText('teams.create.form.defaultStartPlace.label')).toBeNull()
  })

  it('sends the picked ids in the request', async () => {
    renderForm()
    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText(/pick-end/))
    fireEvent.submit(screen.getByText(/pick-start/).closest('form')!)
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(state.mutate.mock.calls[0][0].data).toMatchObject({
      defaultStartPlaceId: 'p1',
      defaultEndPlaceId: 'p1',
    })
  })

  it('proposes the place as the team location, and applies it only when accepted', () => {
    places.place = { id: 'p1', geometry: { type: 'Point', coordinates: [4.8, 45.7] } }
    renderForm(undefined, { geometry: { type: 'Point', coordinates: [2.3, 48.8] } })
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
    fireEvent.click(screen.getByText(/pick-start/))
    expect(screen.getByTestId('team-default-start-location-proposal')).toBeInTheDocument()
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.useAsLocation'))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
  })

  it('can be dismissed, and is not offered when the location already matches', () => {
    places.place = { id: 'p1', geometry: { type: 'Point', coordinates: [4.8, 45.7] } }
    renderForm(undefined, { geometry: { type: 'Point', coordinates: [2.3, 48.8] } })
    fireEvent.click(screen.getByText(/pick-start/))
    fireEvent.click(screen.getByText('teams.create.form.defaultStartPlace.dismiss'))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
    cleanup()
    renderForm(undefined, { geometry: { type: 'Point', coordinates: [4.8, 45.7] } })
    fireEvent.click(screen.getByText(/pick-start/))
    expect(screen.queryByTestId('team-default-start-location-proposal')).toBeNull()
  })
})

describe('the meeting place of a new team (API-303)', () => {
  const box = () => screen.queryByLabelText('teams.create.form.meetingPlace.enabled')
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'teams.create.button' }))
  const sent = () => state.mutate.mock.calls[0][0].data

  it('offers the box only once a location is chosen', async () => {
    renderForm(undefined, { create: true })
    expect(box()).toBeNull()
    fireEvent.click(screen.getByText('pick-location'))
    expect(await screen.findByLabelText('teams.create.form.meetingPlace.enabled')).toBeVisible()
  })

  it('sends the place when the box is ticked', async () => {
    renderForm(undefined, { create: true })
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
    renderForm(undefined, { create: true })
    fireEvent.click(screen.getByText('pick-location'))
    await screen.findByLabelText('teams.create.form.meetingPlace.enabled')
    submit()
    await waitFor(() => expect(state.mutate).toHaveBeenCalled())
    expect(sent().meetingPlace).toBeUndefined()
  })

  it('is absent when editing', () => {
    renderForm(undefined, { geometry: { type: 'Point', coordinates: [1, 2] } })
    expect(box()).toBeNull()
  })
})
