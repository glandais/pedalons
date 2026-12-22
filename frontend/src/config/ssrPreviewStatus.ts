import type { QueryClient } from '@tanstack/react-query'
import { getGetPreviewQueryKey } from '@/api/endpoints/gpx-previews/gpx-previews'
import { apiErrorStatus } from '@/lib/apiError'
import type { RouteParams } from './routes.types'

/**
 * Whether the GPX preview a page shows is not there, so the page answers 404 instead of 200
 * (docs/LEDGER_*.md WEB-398). A 404 of the API only: a refusal, a failure or no answer do not say
 * the preview is missing, and neither does anything read without a known session (WEB-39). An
 * anonymous visit is a known session.
 */
export function gpxPreviewMissing(
  queryClient: QueryClient,
  params: RouteParams,
  sessionKnown: boolean
): boolean {
  const { previewId } = params
  if (!previewId || !sessionKnown) return false
  return apiErrorStatus(queryClient.getQueryState(getGetPreviewQueryKey(previewId))?.error) === 404
}
