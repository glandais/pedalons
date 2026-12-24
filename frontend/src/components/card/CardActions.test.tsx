import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { AdDto, PublicationDto, RideDto, RouteDto } from '@/api/dto'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: { name?: string }) => (o?.name ? `${k}:${o.name}` : k),
  }),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))

const changeRideStatus = vi.fn()
const resolved = () => Promise.resolve({})
vi.mock('@/api/endpoints/trips/trips', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  changeTripStatus: () => resolved(),
  deleteTrip: () => resolved(),
}))
vi.mock('@/api/endpoints/posts/posts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  changePostStatus: () => resolved(),
  deletePost: () => resolved(),
}))
const updateRide = vi.fn()
vi.mock('@/api/endpoints/rides/rides', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  changeRideStatus: (...a: unknown[]) => changeRideStatus(...a),
  deleteRide: () => resolved(),
  updateRide: (...a: unknown[]) => updateRide(...a),
}))

const usages = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/routes/routes', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useGetRouteUsages: (...a: unknown[]) => usages(...a),
}))

let currentUserId: string | undefined
vi.mock('@/store/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) => select({}),
  selectUser: () => (currentUserId ? { id: currentUserId } : null),
}))

import { AdCardActions, PublicationCardActions, RouteCardActions } from './CardActions'
import { getGetRideWeatherQueryKey } from '@/api/endpoints/rides/rides'
import { getListAllPublicationsQueryKey } from '@/api/endpoints/publications/publications'
import { getGetEventsQueryKey, getGetTeamEventsQueryKey } from '@/api/endpoints/calendar/calendar'

/** What the backend answers an organiser, and a plain member (docs/LEDGER_*.md WEB-166). */
const MANAGE = { canEdit: true, canDelete: true, indexable: true }
const READ_ONLY = { canEdit: false, canDelete: false, indexable: true }

function ride(overrides: Partial<RideDto> = {}): PublicationDto {
  return {
    type: 'RIDE',
    id: 'r1',
    slug: 'dimanche',
    name: 'Sortie du dimanche',
    team: { id: 't1', name: 'N-Peloton', slug: 'np', visibility: 'PUBLIC' },
    status: 'PUBLISHED',
    finished: false,
    deleted: false,
    permissions: MANAGE,
    ...overrides,
  } as unknown as PublicationDto
}

function renderInApp(ui: React.ReactElement, client: QueryClient = new QueryClient()) {
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

async function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: /^cards\.actions\.menu:/ }))
  // The dropdown lives in a portal jsdom does not lay out: query it with `hidden`.
  await screen.findByRole('menu', { hidden: true })
}

describe('PublicationCardActions', () => {
  beforeEach(() => {
    changeRideStatus.mockReset().mockResolvedValue({})
    updateRide.mockReset()
    currentUserId = undefined
  })
  afterEach(cleanup)

  it('publishes a draft through the status endpoint, never the full update', async () => {
    // A list row has no groups: sending it back through the update would delete them.
    renderInApp(<PublicationCardActions publication={ride({ status: 'DRAFT' })} />)
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'actions.publish', hidden: true }))
    await waitFor(() => expect(changeRideStatus).toHaveBeenCalledTimes(1))
    expect(changeRideStatus).toHaveBeenCalledWith('np', 'dimanche', { status: 'PUBLISHED' })
    expect(updateRide).not.toHaveBeenCalled()
  })

  it("invalidates the ride's forecast on publishing: its key is not a prefix of the ride's", async () => {
    // A draft's cached OUT_OF_RANGE would otherwise hide the weather block once published.
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    renderInApp(<PublicationCardActions publication={ride({ status: 'DRAFT' })} />, client)
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'actions.publish', hidden: true }))
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: getGetRideWeatherQueryKey('np', 'dimanche'),
      })
    )
  })

  it.each(['RIDE', 'TRIP', 'POST'] as const)(
    'stales the home page and the calendars after « Publier » and « Supprimer » (%s, WEB-393)',
    async (type) => {
      const keys = [
        getListAllPublicationsQueryKey(),
        getGetEventsQueryKey(),
        getGetTeamEventsQueryKey('np'),
      ]
      for (const action of ['actions.publish', 'actions.delete']) {
        const client = new QueryClient()
        for (const key of keys) client.setQueryData(key, {} as never)
        const publication = { ...ride({ status: 'DRAFT' }), type } as PublicationDto
        renderInApp(<PublicationCardActions publication={publication} />, client)
        await openMenu()
        fireEvent.click(screen.getByRole('menuitem', { name: action, hidden: true }))
        if (action === 'actions.delete') {
          const dialog = await screen.findByRole('dialog')
          fireEvent.click(within(dialog).getByRole('button', { name: 'actions.delete' }))
        }
        await waitFor(() =>
          expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
            true,
            true,
            true,
          ])
        )
        cleanup()
      }
    }
  )

  it('gives a member the calendar file of an upcoming ride, and nothing to manage', async () => {
    renderInApp(<PublicationCardActions publication={ride({ permissions: READ_ONLY })} />)
    await openMenu()
    const calendar = screen.getByRole('menuitem', {
      name: 'cards.actions.addToCalendar',
      hidden: true,
    })
    expect(calendar).toHaveAttribute('href', '/api/teams/np/rides/dimanche/ics')
    expect(screen.queryByRole('menuitem', { name: 'actions.edit', hidden: true })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'actions.delete', hidden: true })).toBeNull()
  })

  it('offers no calendar file for a finished ride, hence no menu at all for a member', () => {
    renderInApp(
      <PublicationCardActions publication={ride({ finished: true, permissions: READ_ONLY })} />
    )
    expect(screen.queryByRole('button', { name: /^cards\.actions\.menu:/ })).toBeNull()
  })

  it('offers « Publier » on a draft only', async () => {
    renderInApp(<PublicationCardActions publication={ride()} />)
    await openMenu()
    expect(screen.queryByRole('menuitem', { name: 'actions.publish', hidden: true })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'actions.edit', hidden: true })).toHaveAttribute(
      'href',
      expect.stringContaining('dimanche')
    )
  })

  it('asks before deleting', async () => {
    renderInApp(<PublicationCardActions publication={ride()} />)
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'actions.delete', hidden: true }))
    expect(await screen.findByText('rides.detail.confirmations.delete')).toBeInTheDocument()
  })

  it('offers to cancel instead of deleting an upcoming ride with people registered (NOTIF-32)', async () => {
    const startAt = new Date(Date.now() + 86_400_000).toISOString()
    const upcoming = ride({
      dateTime: startAt,
      groupSummaries: [
        { countParticipants: 2, startAt },
        { countParticipants: 1, startAt },
      ],
    } as unknown as Partial<RideDto>)
    renderInApp(<PublicationCardActions publication={upcoming} />)
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'actions.delete', hidden: true }))
    fireEvent.click(await screen.findByRole('button', { name: 'rides.detail.actions.cancel' }))
    await waitFor(() =>
      expect(changeRideStatus).toHaveBeenCalledWith('np', 'dimanche', { status: 'CANCELLED' })
    )
  })
})

describe('RouteCardActions', () => {
  afterEach(cleanup)

  it('reads the hidden usages once the deletion is asked, never per card (API-250)', async () => {
    usages.mockReturnValue({ data: { usages: [], hiddenCount: 2 } })
    const route = {
      name: 'Col',
      slug: 'col',
      team: { slug: 'np' },
      deleted: false,
      permissions: MANAGE,
    } as unknown as RouteDto
    renderInApp(<RouteCardActions route={route} />)
    await openMenu()
    expect(usages).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('menuitem', { name: 'actions.delete', hidden: true }))
    expect(await screen.findByTestId('route-hidden-usages')).toBeInTheDocument()
    expect(usages.mock.calls[0].slice(0, 2)).toEqual(['np', 'col'])
  })
})

describe('AdCardActions', () => {
  afterEach(cleanup)

  const ad = {
    name: 'Vélo',
    slug: 'velo',
    team: { slug: 'np' },
    status: 'PUBLISHED',
    createdById: 'u1',
    deleted: false,
  } as unknown as AdDto
  // The backend's answers: the author or a team admin manages it, an organizer alone does not.
  const authorView = { ...ad, permissions: MANAGE } as AdDto
  const otherMemberView = { ...ad, permissions: READ_ONLY } as AdDto

  it('lets the author manage their ad', async () => {
    currentUserId = 'u1'
    renderInApp(<AdCardActions ad={authorView} />)
    await openMenu()
    expect(
      screen.getByRole('menuitem', { name: 'actions.delete', hidden: true })
    ).toBeInTheDocument()
  })

  it('gives another member — an organizer included — no menu', () => {
    currentUserId = 'u2'
    renderInApp(<AdCardActions ad={otherMemberView} />)
    expect(screen.queryByRole('button', { name: /^cards\.actions\.menu:/ })).toBeNull()
  })
})
