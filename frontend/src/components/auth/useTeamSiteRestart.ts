import { useRestartOnTeamSite } from '@/api/endpoints/authentication/authentication'
import type { CentralContinuationDto } from '@/api/dto'

/**
 * Where the page of a dead e-mailed link offers to start again on the team site the link came
 * from (docs/LEDGER_*.md API-291): null while unknown, when the link named no site, or when the site
 * is no longer usable. A comfort, never an error: a failure shows nothing.
 *
 * @param site the link's `site` hint (`readSiteHint`)
 * @param mode `register` after a dead activation, `forgot` after a dead reset, none otherwise
 * @param enabled false while the page does not know the link is dead yet
 */
export function useTeamSiteRestart(
  site: string | null,
  mode: 'register' | 'forgot' | undefined,
  enabled: boolean
): CentralContinuationDto | null {
  const query = useRestartOnTeamSite(site ? { site, ...(mode && { mode }) } : undefined, {
    query: { enabled: enabled && site !== null, retry: false, staleTime: Infinity },
    request: { skipErrorToast: true },
  })
  return query.data ?? null
}
