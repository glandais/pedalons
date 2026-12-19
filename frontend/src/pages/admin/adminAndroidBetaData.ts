import type { QueryClient } from '@tanstack/react-query'
import { prefetchListAndroidBetaSignupsQuery } from '@/api/endpoints/admin-android-beta/admin-android-beta'
import { adminAndroidBetaFiltersSchema } from '@/hooks/filters/adminFilters'
import { useAuthStore } from '@/store/authStore'

/**
 * What `AdminAndroidBetaPage` reads (docs/LEDGER_*.md API-299), at the schema's default filters and
 * gated on being signed in, like the other admin lists (see `adminTeamsData.ts`).
 */
export async function prefetchAdminAndroidBeta(queryClient: QueryClient): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return
  await prefetchListAndroidBetaSignupsQuery(queryClient, adminAndroidBetaFiltersSchema.parse({}))
}
