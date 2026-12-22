import type { QueryClient } from '@tanstack/react-query'
import { getListTemplatesQueryKey } from '@/api/endpoints/ride-templates/ride-templates'

/**
 * After rides took numbers from a template of the team: its `nextNumber` moved on, in the lists and
 * in each template's own detail (another key, not a prefix match of the lists').
 *
 * What nothing shows is dropped, not invalidated: the template's editor and « Créer une sortie »
 * read their values once, at the mount, so a stale detail shown while it is read again gave them
 * the former number, and saving the editor wrote it back (docs/LEDGER_*.md WEB-386). The lists go
 * too: « Sur quelle base » copies its row into the detail. What a screen shows is kept and read
 * again: dropping the template under « Créer une sortie » could unmount the sheet being filled in.
 */
export function refreshRideTemplates(queryClient: QueryClient, teamSlug: string): void {
  const [templatesKey] = getListTemplatesQueryKey(teamSlug)
  const predicate = ({ queryKey: [key] }: { queryKey: readonly unknown[] }) =>
    typeof key === 'string' && (key === templatesKey || key.startsWith(`${templatesKey}/`))
  queryClient.removeQueries({ predicate, type: 'inactive' })
  void queryClient.invalidateQueries({ predicate })
}
