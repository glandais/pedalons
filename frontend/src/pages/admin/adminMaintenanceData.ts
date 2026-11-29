import type { QueryClient } from '@tanstack/react-query'
import { prefetchListDomainsQuery } from '@/api/endpoints/admin-domains/admin-domains'
import { prefetchAdminGetThumbnailCatchUpQuery } from '@/api/endpoints/admin-thumbnails/admin-thumbnails'
import { useAuthStore } from '@/store/authStore'
import { ADMIN_DOMAIN_FILTER_PARAMS } from './adminTeamsData'

/**
 * Server-side counterpart of `AdminMaintenancePage`: the domain dropdown, the same
 * `/admin/domains` entry `AdminTeamsPage` and `AdminUsersPage` read, and the state of the
 * thumbnail catch-up that `ThumbnailRegenerationCard` shows for the first render's domain (none
 * chosen: the request's own, so no `domainId`). The maintenance actions are mutations, run on demand.
 *
 * Gated on `isAuthenticated` only — see `adminDashboardData.ts` for why.
 */
export async function prefetchAdminMaintenance(queryClient: QueryClient): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return
  await Promise.all([
    prefetchListDomainsQuery(queryClient, ADMIN_DOMAIN_FILTER_PARAMS),
    prefetchAdminGetThumbnailCatchUpQuery(queryClient, undefined),
  ])
}
