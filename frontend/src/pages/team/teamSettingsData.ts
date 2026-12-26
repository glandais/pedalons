import type { QueryClient } from '@tanstack/react-query'
import { getGetTeamQueryKey, prefetchGetTeamQuery, useGetTeam } from '@/api/endpoints/teams/teams'
import {
  prefetchGetTeamWebhookQuery,
  prefetchGetTeamCommentWebhookQuery,
} from '@/api/endpoints/team-webhook/team-webhook'
import { prefetchAdminGetTeamQuery } from '@/api/endpoints/admin-teams/admin-teams'
import { prefetchGetPlaceQuery } from '@/api/endpoints/places/places'
import type { TeamDetailDto } from '@/api/dto'
import { teamAccess } from '@/lib/teamAccess'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { prefetchRideFormPlaces } from '@/pages/ride/rideFormData'

/**
 * The team every settings page works off (docs/LEDGER_*.md WEB-414). Server-side, the team is
 * covered by the `teamScopedPrefetch` wrapper of each route in `routes.config.ts`; the functions
 * below add what a page reads beyond it, one per page that does.
 */
export function useTeamSettingsData(teamSlug: string | undefined) {
  return useGetTeam(teamSlug!, {
    query: { enabled: !!teamSlug },
  })
}

/**
 * For a team admin only: the pages send anyone else back to the team, and these endpoints refuse
 * them. The team read is the wrapper's own, running concurrently — React Query hands this call the
 * same in-flight fetch, so it is not sent twice.
 */
async function prefetchForAdmin(
  queryClient: QueryClient,
  teamSlug: string,
  prefetch: (team: TeamDetailDto, isPlatformAdmin: boolean) => Promise<unknown>
) {
  await prefetchGetTeamQuery(queryClient, teamSlug)
  const team = queryClient.getQueryData<TeamDetailDto>(getGetTeamQueryKey(teamSlug))
  // A platform admin administers every team, member or not (docs/LEDGER_*.md API-137).
  const isPlatformAdmin = selectIsPlatformAdmin(useAuthStore.getState())
  if (!team || !teamAccess(team, isPlatformAdmin).isAdmin) return
  await prefetch(team, isPlatformAdmin)
}

/** The index and the webhooks page both read the two webhooks, on the first paint. */
export function prefetchTeamSettingsWebhooks(queryClient: QueryClient, teamSlug: string) {
  return prefetchForAdmin(queryClient, teamSlug, () =>
    Promise.all([
      prefetchGetTeamWebhookQuery(queryClient, teamSlug),
      prefetchGetTeamCommentWebhookQuery(queryClient, teamSlug),
    ])
  )
}

/**
 * The default start and end `PlaceSelect` (API-237): their filtered lists, read from the mount, and
 * the places already chosen, looked up by id for their names.
 */
export function prefetchTeamSettingsDepartures(queryClient: QueryClient, teamSlug: string) {
  return prefetchForAdmin(queryClient, teamSlug, (team) =>
    Promise.all([
      prefetchRideFormPlaces(queryClient, teamSlug),
      ...[team.defaultStartPlace?.id, team.defaultEndPlace?.id]
        .filter((id): id is string => !!id)
        .map((placeId) => prefetchGetPlaceQuery(queryClient, teamSlug, placeId)),
    ])
  )
}

/** `TeamPlanForm` reads the plan's note, for the platform admin only (docs/LEDGER_*.md BILL-10). */
export function prefetchTeamSettingsPlan(queryClient: QueryClient, teamSlug: string) {
  return prefetchForAdmin(queryClient, teamSlug, async (team, isPlatformAdmin) => {
    if (isPlatformAdmin) await prefetchAdminGetTeamQuery(queryClient, team.id)
  })
}
