import type { QueryClient } from '@tanstack/react-query'
import { getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { invalidateTeamDashboard } from './teamDashboardCache'

/**
 * After a route was sent by hand to a GPS service: everything that carries `gpsSyncStatuses`, so
 * the device menus say the route is there (docs/LEDGER_*.md WEB-163, WEB-372). The state is on the
 * route itself, but also on the group of a ride and the stage of a trip that ride it, and, for the
 * rides the user joined, on « Ma prochaine sortie » (`listMyParticipations`) and « Vos prochaines
 * sorties » (the team dashboard).
 */
export function invalidateGpsSyncStatuses(queryClient: QueryClient, teamSlug: string): void {
  const prefixes = ['routes', 'rides', 'trips'].map((kind) => `/api/teams/${teamSlug}/${kind}`)
  void queryClient.invalidateQueries({
    predicate: ({ queryKey: [path] }) =>
      typeof path === 'string' &&
      prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)),
  })
  void queryClient.invalidateQueries({ queryKey: getListMyParticipationsQueryKey() })
  invalidateTeamDashboard(queryClient, teamSlug)
}
