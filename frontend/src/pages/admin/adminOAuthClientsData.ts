import type { QueryClient } from '@tanstack/react-query'
import {
  useListAdminOAuthClients,
  prefetchListAdminOAuthClientsQuery,
  prefetchListAdminUnregisteredOAuthClientsQuery,
} from '@/api/endpoints/admin-oauth-applications/admin-oauth-applications'
import { prefetchListDomainsQuery } from '@/api/endpoints/admin-domains/admin-domains'
import { adminOAuthClientFiltersSchema } from '@/hooks/filters/adminFilters'
import { useAuthStore } from '@/store/authStore'
import { ADMIN_DOMAIN_FILTER_PARAMS } from './adminTeamsData'

/** The page size of the clients outside the table, shared by the component and the prefetch. */
export const ADMIN_UNREGISTERED_PAGE_SIZE = 20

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
    // The clients outside the table (built-in, described by a document), on their first page:
    // AdminUnregisteredOAuthClients reads them as the page opens (docs/LEDGER_*.md API-307).
    prefetchListAdminUnregisteredOAuthClientsQuery(queryClient, {
      page: 0,
      size: ADMIN_UNREGISTERED_PAGE_SIZE,
    }),
  ])
}
