import type { QueryClient } from '@tanstack/react-query'

/**
 * After a team switched « Raconter la sortie » (docs/LEDGER_*.md API-347): every ride's texts of
 * that team are read again, hidden or back.
 */
export function invalidateTeamRideStories(queryClient: QueryClient, teamSlug: string): void {
  const prefix = `/api/teams/${teamSlug}/rides/`
  void queryClient.invalidateQueries({
    predicate: (query) => {
      const url = query.queryKey[0]
      return typeof url === 'string' && url.startsWith(prefix) && url.endsWith('/stories')
    },
  })
}
