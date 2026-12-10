import { useTranslation } from 'react-i18next'
import { Box, Flex, Skeleton, Stack } from '@mantine/core'
import type { RideDto, TeamDashboardDto, TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { hasTeamDescription } from '@/utils/teamDescription'
import { TeamDescription } from '@/components/team/TeamDescription'
import { DashboardSection } from './DashboardSection'
import { TodoBand } from './TodoBand'
import { FirstSteps } from './FirstSteps'
import type { FirstStepsState } from '@/pages/team/teamHomeData'
import { MyUpcomingList } from './MyUpcomingList'
import { UpcomingRideCard } from './UpcomingRideCard'
import { LatestAdsList, LatestPostsList, NewRoutesList } from './ContentLists'
import { AdminPanel } from './AdminPanel'
import { TemplatesPanel } from './TemplatesPanel'
import { postsOf, ridesOf } from './dashboardHelpers'

interface TeamDashboardProps {
  dashboard: TeamDashboardDto
  /** The team as `GET /api/teams/{slug}` gives it — the same object as `dashboard.team`. */
  team?: TeamDetailDto
  /** « Premières étapes », for a team administrator only (`useFirstSteps`, WEB-195). */
  firstSteps?: FirstStepsState
  /**
   * The latest rides over, read only when none is upcoming (`useLatestPastRides`, WEB-307);
   * `undefined` while they are on their way.
   */
  pastRides?: RideDto[]
}

/**
 * The body of the team dashboard, for everyone (API-86): a visitor's response carries the public
 * sections only — upcoming rides, latest posts, new routes — and a null `role`. Each « Voir tout »
 * leads to the list behind it: the agenda (« Je participe » for « Mes prochaines »), the posts, the
 * routes (ledger WEB-68). What it shows follows the API, never a guess from the client:
 * a section is drawn when the response carries it — `null` means the team disabled that module —
 * and the organizer and admin blocks only exist in the response for those who hold the rights: a
 * team ORGANIZER or ADMIN, or a platform admin whose `role` is null when not a member
 * (docs/LEDGER_*.md API-137). Their presence, not `role`, is what draws them.
 *
 * The main column has no empty block (WEB-307): nothing to list, nothing drawn. With no ride ahead
 * the latest ones take the place of « Sorties à venir »; with no registration, ride or post at
 * all, the team's description does.
 */
export function TeamDashboard({
  dashboard,
  team: teamOverride,
  firstSteps,
  pastRides,
}: TeamDashboardProps) {
  const { t } = useTranslation()
  const team = teamOverride ?? dashboard.team
  const slug = team.slug
  const organizer = dashboard.organizer ?? undefined
  const admin = dashboard.admin ?? undefined

  const { myUpcoming, upcomingRides, latestPosts, newRoutes, latestAds } = dashboard
  const upcoming = ridesOf(upcomingRides?.publications)
  const posts = postsOf(latestPosts?.publications)

  const mine = myUpcoming?.publications ?? []
  const noUpcomingRide = !!upcomingRides && upcoming.length === 0
  const pastRidesPending = noUpcomingRide && pastRides === undefined
  const rides = noUpcomingRide ? (pastRides ?? []) : upcoming

  const nothingToList = mine.length === 0 && rides.length === 0 && posts.length === 0
  const showDescription = nothingToList && !pastRidesPending && hasTeamDescription(team)
  // Nothing at all on the left: the aside takes the whole width.
  const hasMain = !nothingToList || pastRidesPending || showDescription

  const hasAside = !!admin || !!organizer?.rideTemplates || !!newRoutes || !!latestAds

  return (
    <Stack gap="xl">
      {admin && firstSteps && <FirstSteps teamId={team.id} teamSlug={slug} state={firstSteps} />}
      {organizer && <TodoBand teamSlug={slug} organizer={organizer} />}

      <Flex gap="xl" wrap="wrap" align="flex-start">
        {hasMain && (
          <Stack gap="xl" style={{ flex: '999 1 560px', minWidth: 0 }}>
            {showDescription && <TeamDescription team={team} />}

            {mine.length > 0 && (
              <DashboardSection
                id="dashboard-my-upcoming"
                title={t('teams.dashboard.myUpcoming.title')}
                seeAllTo={`${paths.teamAgenda(slug)}?w=me`}
              >
                <MyUpcomingList publications={mine} />
              </DashboardSection>
            )}

            {pastRidesPending && <Skeleton height={220} />}

            {rides.length > 0 && (
              <DashboardSection
                id="dashboard-rides"
                title={
                  noUpcomingRide
                    ? t('teams.dashboard.pastRides.title')
                    : t('teams.dashboard.upcomingRides.title')
                }
                seeAllTo={paths.teamAgenda(slug)}
              >
                <Box
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                    gap: 'var(--mantine-spacing-md)',
                  }}
                >
                  {rides.map((ride) => (
                    <UpcomingRideCard key={ride.id} ride={ride} />
                  ))}
                </Box>
              </DashboardSection>
            )}

            {posts.length > 0 && (
              <DashboardSection
                id="dashboard-posts"
                title={t('teams.dashboard.posts.title')}
                seeAllTo={paths.teamPosts(slug)}
              >
                <LatestPostsList posts={posts} />
              </DashboardSection>
            )}
          </Stack>
        )}

        {hasAside && (
          <Stack gap="xl" style={{ flex: '1 1 300px', minWidth: 0 }}>
            {admin && <AdminPanel team={team} admin={admin} />}

            {organizer?.rideTemplates && (
              <TemplatesPanel teamSlug={slug} templates={organizer.rideTemplates} />
            )}

            {newRoutes && (
              <DashboardSection
                id="dashboard-routes"
                title={t('teams.dashboard.routes.title')}
                framed
                seeAllTo={paths.routes(slug)}
                isEmpty={newRoutes.routes.length === 0}
                empty={t('teams.dashboard.routes.empty')}
              >
                <NewRoutesList routes={newRoutes.routes} />
              </DashboardSection>
            )}

            {latestAds && (
              <DashboardSection
                id="dashboard-ads"
                title={t('teams.dashboard.ads.title')}
                framed
                seeAllTo={paths.ads(slug)}
                isEmpty={latestAds.ads.length === 0}
                empty={t('teams.dashboard.ads.empty')}
              >
                <LatestAdsList ads={latestAds.ads} />
              </DashboardSection>
            )}
          </Stack>
        )}
      </Flex>
    </Stack>
  )
}
