import { Navigate } from 'react-router-dom'
import type { UseQueryResult } from '@tanstack/react-query'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { paths } from '@/config/paths'
import { apiErrorStatus } from '@/lib/apiError'
import { readState } from '@/lib/listQuery'

interface GpxPreviewUnavailableProps {
  query: UseQueryResult<unknown, Error>
}

/**
 * What the three pages of a GPX file show when it could not be read. Only a 404 — purged, or never
 * there — goes back to the GPX tools: files are purged after thirty days, so leaving on a server
 * failure too read as a file lost (docs/LEDGER_*.md WEB-391). Anything else stays at the same address,
 * where « Réessayer » opens what was asked for.
 */
export function GpxPreviewUnavailable({ query }: GpxPreviewUnavailableProps) {
  const { isError, error } = readState(query)

  if (!isError || apiErrorStatus(error) === 404) {
    return <Navigate to={paths.gpxTools()} replace />
  }

  return (
    <QueryStateBoundary
      isLoading={false}
      isError
      error={error}
      onRetry={() => void query.refetch()}
      replacesPage
    >
      {null}
    </QueryStateBoundary>
  )
}
