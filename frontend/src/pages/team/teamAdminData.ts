import { useGetTeam } from '@/api/endpoints/teams/teams'
import type { TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { teamAccess } from '@/lib/teamAccess'

/**
 * `TeamAdminPage` reads nothing beyond the team itself — it only checks the role and redirects
 * to the default admin tab. That query is already covered server-side by `teamScopedPrefetch()`
 * on the `team-admin` route in `routes.config.ts`, which prefetches the same `getGetTeamQueryKey`
 * entry. There is no `prefetchTeamAdmin` here: adding one would prefetch the team a second time
 * under the same key. This module exists only so the page's fetch and the route's prefetch stay
 * discoverable in one place, per the project's "always a companion" convention.
 */
export function useTeamAdminData(teamSlug: string | undefined) {
  return useGetTeam(teamSlug!, {
    query: { enabled: !!teamSlug },
  })
}

/**
 * Where the pages kept to a team's administrators leave to — its settings, members, tags and pages:
 * the team. One rule for the routes' loaders and the pages' own `<Navigate>` (docs/LEDGER_*.md
 * WEB-378).
 */
export function teamAdminLeavesTo(
  team: TeamDetailDto,
  isPlatformAdmin: boolean
): string | undefined {
  return teamAccess(team, isPlatformAdmin).isAdmin ? undefined : paths.team(team.slug)
}

/**
 * Where the management pages open to organizers leave to — ride templates, programme, places,
 * reports: the team, for anyone else, as `TeamAdminLayout` does (docs/LEDGER_*.md WEB-378).
 */
export function teamOrganizerLeavesTo(
  team: TeamDetailDto,
  isPlatformAdmin: boolean
): string | undefined {
  return teamAccess(team, isPlatformAdmin).isOrganizer ? undefined : paths.team(team.slug)
}

/**
 * Where the administration's own address leads, which has no page: its first tab, the settings for
 * an administrator, the ride templates for an organizer, and the team for anyone else.
 */
export function teamAdminRootLeavesTo(team: TeamDetailDto, isPlatformAdmin: boolean): string {
  const access = teamAccess(team, isPlatformAdmin)
  if (access.isAdmin) return paths.teamSettings(team.slug)
  return access.isOrganizer ? paths.rideTemplates(team.slug) : paths.team(team.slug)
}
