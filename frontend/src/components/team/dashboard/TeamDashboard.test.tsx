import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import type {
  AdDto,
  PostDto,
  RideDto,
  RideGroupSummaryDto,
  RideTemplateListResponse,
  TeamDashboardDto,
  TeamDetailDto,
  TeamRole,
  TripDto,
} from '@/api/dto'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('@/config/appConfig', () => ({ isSingleTeam: () => false }))
vi.mock('@/hooks/useGpsConnections', () => ({
  useGpsConnections: () => ({ connectedServices: [], uploadRoute: vi.fn(), isUploading: false }),
}))

// Keys and their count, not wording — except the date patterns, which date-fns must be able to
// read (docs/LEDGER_*.md WEB-138: the departure's one format comes from the catalogue).
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    useTranslation: () => ({
      t: (key: string, options?: { count?: number }) =>
        key.startsWith('dateFormats.')
          ? frenchT(key, options)
          : options?.count !== undefined
            ? `${key}:${options.count}`
            : key,
      i18n: { language: 'fr' },
    }),
  }
})

import { TeamDashboard } from './TeamDashboard'
import { paths } from '@/config/paths'
import { useAuthStore } from '@/store/authStore'

const TEAM_REF = {
  id: 't1',
  name: 'VC Craponne',
  slug: 'vc-craponne',
  visibility: 'PUBLIC',
  accessible: true,
  enableRoutes: true,
} as const
const PERMISSIONS = { canEdit: false, canDelete: false, indexable: false }
const MEDIA = { markdown: '', assets: { images: [], attachments: [] } }

function team(overrides: Partial<TeamDetailDto> = {}): TeamDetailDto {
  return {
    ...TEAM_REF,
    about: MEDIA,
    enableTrips: true,
    enableAds: true,
    enablePosts: true,
    enableRides: true,
    enableRoutes: true,
    enableMemberDirectory: false,
    postsAsTeamByDefault: false,
    visibilityEditable: true,
    joinable: true,
    addMemberAllowed: true,
    enableRoutePlanner: true,
    memberCount: 12,
    upcomingRideCount: 1,
    routeCount: 0,
    upcomingTripCount: 0,
    recentPostCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  } as TeamDetailDto
}

function group(overrides: Partial<RideGroupSummaryDto>): RideGroupSummaryDto {
  return {
    id: 'g1',
    name: 'Groupe A',
    averageSpeed: 30,
    countParticipants: 14,
    maxParticipants: 14,
    full: true,
    sortOrder: 0,
    startAt: '2026-10-10T06:30:00Z',
    ...overrides,
  }
}

function ride(overrides: Partial<RideDto> = {}): RideDto {
  return {
    type: 'RIDE',
    team: TEAM_REF,
    id: 'r1',
    slug: 'sortie-du-samedi',
    name: 'Sortie du samedi',
    media: MEDIA,
    dateTime: '2026-10-10T06:30:00Z',
    timezone: 'Europe/Paris',
    status: 'PUBLISHED',
    finished: false,
    visibility: 'TEAM',
    participantCount: 20,
    groupCount: 2,
    groups: [],
    groupSummaries: [
      group({ id: 'g1', name: 'Groupe A', routeSlug: 'monts-d-or' }),
      group({
        id: 'g2',
        name: 'Groupe B',
        countParticipants: 6,
        maxParticipants: 16,
        full: false,
        sortOrder: 1,
      }),
    ],
    distance: 72000,
    elevationGain: 980,
    surfaceType: 'ROAD',
    topParticipants: [],
    deleted: false,
    registered: false,
    full: false,
    commentCount: 2,
    tags: [],
    permissions: { canEdit: false, canDelete: false, indexable: false },
    ...overrides,
  } as RideDto
}

function post(): PostDto {
  return {
    type: 'POST',
    team: TEAM_REF,
    id: 'p1',
    slug: 'bilan',
    updatedAt: '2026-10-02T10:00:00Z',
    name: 'Bilan de la saison',
    media: MEDIA,
    excerpt: 'Assemblée générale le 6 novembre.',
    dateTime: '2026-10-02T10:00:00Z',
    timezone: 'Europe/Paris',
    status: 'PUBLISHED',
    visibility: 'TEAM',
    deleted: false,
    signedAsTeam: false,
    createdBy: { id: 'u1', displayName: 'Martine L.' },
    commentCount: 4,
    tags: [],
    permissions: PERMISSIONS,
  } as PostDto
}

function trip(): TripDto {
  return {
    type: 'TRIP',
    version: 1,
    team: TEAM_REF,
    id: 'tr1',
    slug: 'jura',
    updatedAt: '2026-10-01T10:00:00Z',
    name: 'Traversée du Jura',
    media: MEDIA,
    dateTime: '2026-10-23T06:00:00Z',
    timezone: 'Europe/Paris',
    endDate: '2026-10-25T16:00:00Z',
    endDateTime: '2026-10-25T19:00:00Z',
    status: 'PUBLISHED',
    finished: false,
    visibility: 'TEAM',
    participantCount: 8,
    stageCount: 3,
    stages: [],
    participants: [],
    deleted: false,
    registered: true,
    tags: [],
    permissions: PERMISSIONS,
  } as TripDto
}

function ad(price?: number): AdDto {
  return {
    team: TEAM_REF,
    id: price === undefined ? 'a2' : 'a1',
    slug: price === undefined ? 'porte-velos' : 'roues',
    name: price === undefined ? 'Porte-vélos' : 'Roues carbone',
    media: MEDIA,
    images: [],
    status: 'PUBLISHED',
    visibility: 'TEAM',
    adType: price === undefined ? 'WANTED' : 'SALE',
    price,
    locationDescription: 'Caluire-et-Cuire',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-01T10:00:00Z',
    createdById: 'u2',
    createdByDisplayName: 'Karim B.',
    deleted: false,
    tags: [],
    permissions: PERMISSIONS,
  } as AdDto
}

const page = <T,>(publications: T[]) => ({
  publications,
  total: publications.length,
  page: 0,
  size: 3,
})

/** A dashboard as the API builds it for `role`: the organizer and admin blocks only above MEMBER. */
function dashboard(role: TeamRole, overrides: Partial<TeamDashboardDto> = {}): TeamDashboardDto {
  const isOrganizer = role !== 'MEMBER'
  return {
    team: team({
      role,
      memberCountByRole: role === 'ADMIN' ? { admins: 2, organizers: 3, members: 7 } : undefined,
    }),
    role,
    myUpcoming: page([ride({ id: 'r0', registered: true }), trip()]),
    // The backend's answer for each row (docs/LEDGER_*.md WEB-166): an organizer edits the ride.
    upcomingRides: page([
      ride({ permissions: { canEdit: isOrganizer, canDelete: isOrganizer, indexable: false } }),
    ]),
    latestPosts: page([post()]),
    newRoutes: { routes: [], total: 0, page: 0, size: 3 },
    latestAds: { ads: [ad(650), ad(undefined)], total: 2, page: 0, size: 3 },
    organizer: isOrganizer
      ? {
          drafts: page([ride({ id: 'd1', name: 'Brouillon de sortie', status: 'DRAFT' })]),
          ridesWithoutRoute: page([]),
          ridesWithFullGroup: page([ride()]),
          reports: {
            openCount: 1,
            latestReason: 'SPAM',
            latestTargetType: 'COMMENT',
            latestExcerpt: 'Achetez',
          },
          rideTemplates: {
            templates: [{ id: 'tp1', slug: 'samedi', name: 'Modèle du samedi', groupCount: 3 }],
            total: 1,
            page: 0,
            size: 5,
          } as unknown as RideTemplateListResponse,
        }
      : undefined,
    admin:
      role === 'ADMIN'
        ? {
            newestMembers: {
              members: [
                {
                  team: TEAM_REF,
                  id: 'm1',
                  user: { id: 'u3', displayName: 'Léa Martin' },
                  role: 'MEMBER',
                  joinedAt: '2026-10-04T10:00:00Z',
                },
              ],
              total: 12,
              page: 0,
              size: 3,
            },
            webhook: { configured: true, kind: 'DISCORD', enabled: true, lastStatus: 'SENT' },
          }
        : undefined,
    ...overrides,
  } as TeamDashboardDto
}

function renderDashboard(dto: TeamDashboardDto, pastRides?: RideDto[]) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamDashboard dashboard={dto} pastRides={pastRides} />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const heading = (key: string) => screen.queryByRole('heading', { name: key })

describe('team dashboard, by role', () => {
  afterEach(cleanup)

  it('a member gets the shared sections and nothing to manage', () => {
    renderDashboard(dashboard('MEMBER'))

    expect(heading('teams.dashboard.myUpcoming.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.upcomingRides.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.posts.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.ads.title')).toBeInTheDocument()

    expect(heading('teams.dashboard.todo.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.templates.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.admin.title')).not.toBeInTheDocument()
    expect(screen.queryByText('teams.dashboard.ride.edit')).not.toBeInTheDocument()
    // Not registered: the card leads to the ride page to register.
    expect(screen.getByText('teams.dashboard.ride.register')).toBeInTheDocument()
  })

  it('an organizer also gets « À traiter », the templates and « Modifier », not the administration', () => {
    renderDashboard(dashboard('ORGANIZER'))

    const todo = screen.getByRole('region', { name: 'teams.dashboard.todo.title' })
    expect(within(todo).getByText('teams.dashboard.todo.drafts:1')).toBeInTheDocument()
    expect(within(todo).getByText('Brouillon de sortie')).toBeInTheDocument()
    // The reports tile is for organizers too (same audience as the moderation queue).
    expect(within(todo).getByText('teams.dashboard.todo.reports:1')).toBeInTheDocument()
    // Nothing waits in a category: its tile is not there at all.
    expect(within(todo).queryByText(/teams\.dashboard\.todo\.withoutRoute/)).not.toBeInTheDocument()

    expect(heading('teams.dashboard.templates.title')).toBeInTheDocument()
    expect(screen.getByText('Modèle du samedi')).toBeInTheDocument()
    expect(screen.getAllByText('teams.dashboard.ride.edit').length).toBeGreaterThan(0)
    expect(heading('teams.dashboard.admin.title')).not.toBeInTheDocument()
  })

  it('« À traiter » is gone when nothing waits anywhere', () => {
    const base = dashboard('ORGANIZER')
    renderDashboard({
      ...base,
      organizer: {
        ...base.organizer!,
        drafts: page([]),
        ridesWithoutRoute: page([]),
        ridesWithFullGroup: page([]),
        reports: { openCount: 0 },
      },
    })

    expect(heading('teams.dashboard.todo.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.templates.title')).toBeInTheDocument()
  })

  it('an administrator gets the administration panel, members split by role', () => {
    renderDashboard(dashboard('ADMIN'))

    const admin = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(within(admin).getByText('teams.dashboard.admin.admins:2')).toBeInTheDocument()
    expect(within(admin).getByText('teams.dashboard.admin.organizers:3')).toBeInTheDocument()
    expect(within(admin).getByText('teams.dashboard.admin.members:7')).toBeInTheDocument()
    expect(within(admin).getByText('Léa Martin')).toBeInTheDocument()
    expect(within(admin).getByText('teams.dashboard.admin.webhookActive')).toBeInTheDocument()
    expect(within(admin).getByText('teams.dashboard.admin.invite')).toBeInTheDocument()
    expect(heading('teams.dashboard.todo.title')).toBeInTheDocument()
  })

  it('lists neither rides nor trips when the routes they need are off (WEB-365)', () => {
    renderDashboard(dashboard('ADMIN', { team: team({ role: 'ADMIN', enableRoutes: false }) }))

    const admin = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(within(admin).getByText('teams.dashboard.admin.feature.posts')).toBeInTheDocument()
    for (const off of ['rides', 'trips', 'routes']) {
      expect(within(admin).queryByText(`teams.dashboard.admin.feature.${off}`)).toBeNull()
    }
  })

  it('shows the comments webhook line only when it is configured (NOTIF-23)', () => {
    const base = dashboard('ADMIN')
    const withComments = {
      ...base,
      admin: {
        ...base.admin!,
        commentWebhook: { configured: true, kind: 'SLACK', enabled: true, lastStatus: 'SENT' },
      },
    } as TeamDashboardDto
    renderDashboard(withComments)
    const admin = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(within(admin).getByText('teams.dashboard.admin.commentWebhook')).toBeInTheDocument()
    expect(within(admin).getAllByText('teams.dashboard.admin.webhookActive')).toHaveLength(2)
    cleanup()

    // Only the comments webhook configured: no « none configured » line beside it.
    renderDashboard({
      ...withComments,
      admin: { ...withComments.admin!, webhook: { configured: false, enabled: false } },
    } as TeamDashboardDto)
    const only = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(within(only).getByText('teams.dashboard.admin.commentWebhook')).toBeInTheDocument()
    expect(within(only).queryByText('teams.dashboard.admin.webhookNone')).not.toBeInTheDocument()
    cleanup()

    renderDashboard(base)
    const plain = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(
      within(plain).queryByText('teams.dashboard.admin.commentWebhook')
    ).not.toBeInTheDocument()
  })

  it('an administrator of a team with a limit sees « N / 25 », and Inviter works with room left', () => {
    renderDashboard(
      dashboard('ADMIN', { team: team({ role: 'ADMIN', memberCount: 20, memberLimit: 25 }) })
    )
    const admin = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    expect(within(admin).getByText('teams.memberLimit.counter')).toBeInTheDocument()
    expect(
      within(admin).getByRole('link', { name: 'teams.dashboard.admin.invite' })
    ).toBeInTheDocument()
  })

  it('on a full team « Inviter » is disabled and the reason is shown', () => {
    useAuthStore.setState({ user: null })
    renderDashboard(
      dashboard('ADMIN', { team: team({ role: 'ADMIN', memberCount: 25, memberLimit: 25 }) })
    )
    const admin = screen.getByRole('region', { name: 'teams.dashboard.admin.title' })
    const invite = within(admin).getByText('teams.dashboard.admin.invite').closest('button')
    expect(invite).toBeDisabled()
    expect(within(admin).queryByRole('link', { name: 'teams.dashboard.admin.invite' })).toBeNull()
    expect(within(admin).getByText('teams.memberLimit.full')).toBeInTheDocument()
  })

  // docs/LEDGER_*.md API-137: a platform admin who is not a member gets a null role and the
  // organizer and admin blocks. The blocks the response carries are what is drawn, not the role.
  it("draws the blocks the payload carries, a platform admin's null role included", () => {
    renderDashboard({ ...dashboard('ADMIN'), role: undefined, myUpcoming: undefined })

    expect(heading('teams.dashboard.todo.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.admin.title')).toBeInTheDocument()
  })

  it('a member payload carries no organizer or admin block, and shows none', () => {
    renderDashboard({
      ...dashboard('ADMIN'),
      role: 'MEMBER',
      organizer: undefined,
      admin: undefined,
    })

    expect(heading('teams.dashboard.todo.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.admin.title')).not.toBeInTheDocument()
  })

  it('a disabled module has no section: a null block is hidden, an empty one says so', () => {
    renderDashboard(
      dashboard('MEMBER', { latestAds: undefined, latestPosts: undefined, newRoutes: undefined })
    )

    expect(heading('teams.dashboard.ads.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.posts.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.routes.title')).not.toBeInTheDocument()
  })

  it('an ad without a price reads « Prix à négocier », its place as a sector', () => {
    renderDashboard(dashboard('MEMBER'))

    const ads = screen.getByRole('region', { name: 'teams.dashboard.ads.title' })
    expect(within(ads).getByText('ads.detail.priceNegotiable')).toBeInTheDocument()
    expect(within(ads).getAllByText('teams.dashboard.ads.sector')).toHaveLength(2)
  })

  it('shows each group of an upcoming ride with its fill', () => {
    renderDashboard(dashboard('MEMBER'))

    const rides = screen.getByRole('region', { name: 'teams.dashboard.upcomingRides.title' })
    expect(within(rides).getByText('Groupe A')).toBeInTheDocument()
    expect(within(rides).getByText('rides.detail.groups.full')).toBeInTheDocument()
    expect(within(rides).getByText('teams.dashboard.ride.fill')).toBeInTheDocument()
  })
})

describe('team dashboard, nothing to list (WEB-307)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-09T08:00:00Z') })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  const about = { ...MEDIA, markdown: 'Le club de Craponne.' }
  const description = () => heading('teams.detail.about.title')
  const pastRide = ride({
    id: 'past',
    name: 'Sortie passée',
    dateTime: '2026-10-03T06:30:00Z',
    endDateTime: '2026-10-03T10:30:00Z',
    permissions: { canEdit: true, canDelete: true, indexable: false },
  })
  const bare = (overrides: Partial<TeamDashboardDto> = {}) =>
    dashboard('MEMBER', {
      team: team({ role: 'MEMBER', about }),
      myUpcoming: page([]),
      upcomingRides: page([]),
      latestPosts: page([]),
      ...overrides,
    } as Partial<TeamDashboardDto>)

  it('draws no empty block, and the description instead', () => {
    renderDashboard(bare(), [])

    expect(heading('teams.dashboard.myUpcoming.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.upcomingRides.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.pastRides.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.posts.title')).not.toBeInTheDocument()
    expect(description()).toBeInTheDocument()
  })

  it('counts a disabled module as nothing', () => {
    renderDashboard(
      bare({ myUpcoming: undefined, upcomingRides: undefined, latestPosts: undefined })
    )
    expect(description()).toBeInTheDocument()
  })

  it('shows no description when the team wrote none', () => {
    renderDashboard(bare({ team: team({ role: 'MEMBER' }) }), [])
    expect(description()).not.toBeInTheDocument()
  })

  it('waits for the past rides before showing the description', () => {
    renderDashboard(bare())
    expect(description()).not.toBeInTheDocument()
  })

  it('shows the latest rides when none is ahead, to be seen and no longer joined', () => {
    renderDashboard(bare(), [pastRide])

    expect(heading('teams.dashboard.upcomingRides.title')).not.toBeInTheDocument()
    const rides = screen.getByRole('region', { name: 'teams.dashboard.pastRides.title' })
    expect(within(rides).getByText('Sortie passée')).toBeInTheDocument()
    expect(within(rides).getByTestId('finished-badge')).toBeInTheDocument()
    expect(within(rides).getByText('home.nextRide.view')).toBeInTheDocument()
    expect(within(rides).queryByText('teams.dashboard.ride.register')).not.toBeInTheDocument()
    expect(description()).not.toBeInTheDocument()
  })

  it('a full ride over says « Voir », not « Complet »', () => {
    renderDashboard(bare(), [{ ...pastRide, groupSummaries: [group({})] }])
    expect(screen.queryByTestId('dashboard-ride-full')).not.toBeInTheDocument()
    expect(screen.getByText('home.nextRide.view')).toBeInTheDocument()
  })

  it('keeps the upcoming rides over the past ones', () => {
    renderDashboard(bare({ upcomingRides: page([ride()]) as TeamDashboardDto['upcomingRides'] }), [
      pastRide,
    ])
    expect(heading('teams.dashboard.upcomingRides.title')).toBeInTheDocument()
    expect(screen.queryByText('Sortie passée')).not.toBeInTheDocument()
  })

  it('a post alone keeps the description away', () => {
    renderDashboard(bare({ latestPosts: page([post()]) as TeamDashboardDto['latestPosts'] }), [])
    expect(heading('teams.dashboard.posts.title')).toBeInTheDocument()
    expect(description()).not.toBeInTheDocument()
  })

  it('« Créer un modèle » shows only without a template', () => {
    const base = dashboard('ORGANIZER')
    const { unmount } = renderDashboard(base)
    expect(screen.queryByText('list.create.template')).not.toBeInTheDocument()
    unmount()

    renderDashboard({
      ...base,
      organizer: {
        ...base.organizer!,
        rideTemplates: { ...base.organizer!.rideTemplates!, templates: [], total: 0 },
      },
    })
    expect(screen.getByRole('link', { name: 'list.create.template' })).toHaveAttribute(
      'href',
      paths.rideTemplateNew('vc-craponne')
    )
  })
})

describe('team dashboard, for a visitor (API-86)', () => {
  afterEach(cleanup)

  /** What the API builds for a reader with no role: the public sections, nothing else. */
  function visitorDashboard(): TeamDashboardDto {
    return {
      ...dashboard('MEMBER'),
      role: undefined,
      myUpcoming: undefined,
      latestAds: undefined,
      organizer: undefined,
      admin: undefined,
    } as unknown as TeamDashboardDto
  }

  it('shows the public sections only', () => {
    renderDashboard(visitorDashboard())

    expect(heading('teams.dashboard.upcomingRides.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.posts.title')).toBeInTheDocument()
    expect(heading('teams.dashboard.myUpcoming.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.ads.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.todo.title')).not.toBeInTheDocument()
    expect(heading('teams.dashboard.admin.title')).not.toBeInTheDocument()
  })

  it('leads each « Voir tout » to the list behind it (WEB-68)', () => {
    renderDashboard(dashboard('MEMBER'))

    const seeAll = (section: string) =>
      within(screen.getByRole('region', { name: section }))
        .getByRole('link', { name: 'teams.dashboard.seeAll' })
        .getAttribute('href')
    expect(seeAll('teams.dashboard.myUpcoming.title')).toBe(
      `${paths.teamAgenda('vc-craponne')}?w=me`
    )
    expect(seeAll('teams.dashboard.upcomingRides.title')).toBe(paths.teamAgenda('vc-craponne'))
    expect(seeAll('teams.dashboard.posts.title')).toBe(paths.teamPosts('vc-craponne'))
  })
})
