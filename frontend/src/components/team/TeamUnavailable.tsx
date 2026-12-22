import { Navigate } from 'react-router-dom'
import type { UseQueryResult } from '@tanstack/react-query'
import { Container } from '@mantine/core'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { apiErrorStatus } from '@/lib/apiError'
import { paths } from '@/config/paths'
import { readState } from '@/lib/listQuery'

interface TeamUnavailableProps {
  /** The team query that gave no team. */
  query: Pick<
    UseQueryResult<unknown, Error>,
    'isPending' | 'isPaused' | 'isError' | 'error' | 'refetch'
  >
}

/**
 * What a team page renders when `GET /api/teams/{slug}` gave no team. A team that does not exist,
 * or that this visitor may not see, sends them to the team list; a server or network failure — a
 * read held back offline included (docs/LEDGER_*.md WEB-395) — says so and offers to retry: the
 * team is probably still there (e2e/error-states.e2e.ts).
 */
export function TeamUnavailable({ query }: TeamUnavailableProps) {
  const { isError, error } = readState(query)
  const status = apiErrorStatus(error)
  if (isError && (status === undefined || status >= 500)) {
    return (
      <Container size="xl" py="xl">
        <QueryStateBoundary
          isLoading={false}
          isError
          error={error}
          onRetry={() => void query.refetch()}
          replacesPage
        >
          {null}
        </QueryStateBoundary>
      </Container>
    )
  }
  return <Navigate to={paths.teams()} replace />
}
