import type { QueryClient } from '@tanstack/react-query'
import {
  useListAdminOAuthClients,
  prefetchListAdminOAuthClientsQuery,
} from '@/api/endpoints/admin-oauth-applications/admin-oauth-applications'
import { prefetchListDomainsQuery } from '@/api/endpoints/admin-domains/admin-domains'
import { adminOAuthClientFiltersSchema } from '@/hooks/filters/adminFilters'
import { useAuthStore } from '@/store/authStore'
import { ADMIN_DOMAIN_FILTER_PARAMS } from './adminTeamsData'

/**
 * What `AdminOAuthClientsPage` reads (docs/LEDGER_*.md API-201, WEB-316): the domain dropdown and
 * the declared applications, like `adminUsersData.ts`. Prefetched at the schema's default
 * filters, gated on being signed in (see `adminTeamsData.ts`).
 */
export function useAdminOAuthClientsData(
  filters: ReturnType<typeof adminOAuthClientFiltersSchema.parse>
) {
  return useListAdminOAuthClients(filters)
}

export async function prefetchAdminOAuthClients(queryClient: QueryClient): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return
  await Promise.all([
    prefetchListDomainsQuery(queryClient, ADMIN_DOMAIN_FILTER_PARAMS),
    prefetchListAdminOAuthClientsQuery(queryClient, adminOAuthClientFiltersSchema.parse({})),
  ])
}
