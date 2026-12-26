import type { QueryClient } from '@tanstack/react-query'

/**
 * After a team switched « Pointer les personnes » (docs/LEDGER_*.md API-348): the lists read are
 * forgotten, and the rides, which say who may call the roll, are read again.
 */
export function invalidateTeamRollCall(queryClient: QueryClient, teamSlug: string): void {
  const prefix = `/api/teams/${teamSlug}/rides/`
  const under = (key: readonly unknown[]) =>
    typeof key[0] === 'string' && key[0].startsWith(prefix) ? key[0] : undefined
  queryClient.removeQueries({
    predicate: (query) => !!under(query.queryKey)?.endsWith('/roll-call'),
  })
  void queryClient.invalidateQueries({ predicate: (query) => !!under(query.queryKey) })
}
