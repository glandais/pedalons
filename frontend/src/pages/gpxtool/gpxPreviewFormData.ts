import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import type { QueryClient } from '@tanstack/react-query'
import {
  useGetPreview,
  useGetPreviewPlannerState,
  prefetchGetPreviewQuery,
  getGetPreviewQueryKey,
} from '@/api/endpoints/gpx-previews/gpx-previews'
import { useAuthStore } from '@/store/authStore'
import type { GpxPreviewDto } from '@/api/dto'
import { getAppConfig, isGpxPlannerEnabled } from '@/config/appConfig'
import { paths } from '@/config/paths'
import type { RouteParams } from '@/config/routes.types'

/**
 * The one description of what `EditGpxPreviewPage` reads, consumed two ways: the page calls
 * {@link useGpxPreviewFormData} for the query result, the `gpx-tools-edit` route in
 * `routes.config.ts` calls {@link prefetchGpxPreviewForm} for the same data server-side. Same
 * contract as `pages/gpxtool/gpxPreviewData.ts` (which serves the sibling view/map routes) — kept
 * as its own module rather than an export of that file, since a sibling change there shouldn't have
 * to touch this route's wiring, and rather than an export of the page, since `routes.config.ts`
 * imports companions eagerly and must not pull the page out of its lazy chunk.
 *
 * Editing is owner-only ({@link gpxPreviewFormLeavesTo} redirects to the read view) —
 * the query is the same `getPreview` the public view/map routes prefetch, just reached through an
 * authenticated route. The prefetch gates on `useAuthStore.getState().isAuthenticated` (the server
 * has no hook — see `pages/auth/profileData.ts`) so an anonymous visitor hitting the URL directly
 * doesn't prefetch anything the auth guard will redirect away from anyway.
 */
export function useGpxPreviewFormData(previewId?: string) {
  return useGetPreview(previewId!, { query: { enabled: !!previewId } })
}

/**
 * The editing state saved with a preview (control points, pieces), readable by its creator only.
 * `enabled` is the page's call (owner, planner open on the domain, a single track). Not prefetched
 * server-side, never served from the cache: same reasons as `useEditRouteFormData`'s.
 */
export function useGpxPreviewPlannerState(previewId: string | undefined, enabled: boolean) {
  return useGetPreviewPlannerState(previewId!, {
    query: {
      enabled: enabled && !!previewId,
      staleTime: 0,
      gcTime: 0,
      retry: false,
      refetchOnWindowFocus: false,
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    request: { skipErrorToast: true },
  })
}

/** Server-side counterpart of {@link useGpxPreviewFormData}. */
export async function prefetchGpxPreviewForm(
  queryClient: QueryClient,
  previewId: string
): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return
  await prefetchGetPreviewQuery(queryClient, previewId)
}

/**
 * Where the edit page leaves to: the read view, for anyone but the preview's owner. One rule for the
 * route's loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function gpxPreviewFormLeavesTo(preview: GpxPreviewDto): string | undefined {
  return preview.owned ? undefined : paths.gpxToolsView(preview.id)
}

/**
 * The `gpx-tools-edit` route's `dataRedirect`: {@link gpxPreviewFormLeavesTo}, from the preview its
 * `prefetch` cached. Nothing without a session, known and signed in: the login comes first, and a
 * preview read anonymously says « not owned » to its owner too.
 */
export function gpxPreviewFormDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  const { isInitialized, isAuthenticated } = useAuthStore.getState()
  if (!params.previewId || !isInitialized || !isAuthenticated) return undefined
  const preview = queryClient.getQueryData<GpxPreviewDto>(getGetPreviewQueryKey(params.previewId))
  return preview && gpxPreviewFormLeavesTo(preview)
}

/**
 * The `gpx-tools-new` route's `dataRedirect` (docs/LEDGER_*.md WEB-378): the GPX tools, when the domain
 * closes the planner. Only once its config was read — a closed planner and a config that failed to
 * load read the same in `isGpxPlannerEnabled` — and for someone signed in: the login comes first.
 */
export function createGpxPreviewDataRedirect(): string | undefined {
  const { isInitialized, isAuthenticated } = useAuthStore.getState()
  if (!isInitialized || !isAuthenticated || !getAppConfig()) return undefined
  return isGpxPlannerEnabled() ? undefined : paths.gpxTools()
}
