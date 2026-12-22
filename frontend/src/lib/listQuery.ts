import { keepPreviousData } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import type { AxiosRequestConfig } from 'axios'
import { isNetworkError } from './apiError'

/**
 * How every list page of the site reads its list (docs/LEDGER_*.md WEB-175, RL11) — in its hook,
 * in its neighbour-page prefetch and in its route's `prefetch`, so the three agree.
 *
 * `LIST_REQUEST`: the list says its own failure (`QueryStateBoundary`: « Chargement impossible »,
 * « Pas de connexion », a refusal), so the mutator's toast would only say it a second time, over
 * the block. Pass it as the generated hooks' `request` option, or as the fetcher's `options`.
 */
export const LIST_REQUEST = { skipErrorToast: true } as const satisfies AxiosRequestConfig

/**
 * `LIST_QUERY`: after a filter or a page change, the previous answer stays on screen — dimmed by
 * `QueryStateBoundary`'s `isRefreshing`, read from `isPlaceholderData` — until the next one
 * replaces it, the same on every list. Spread it into the hooks' `query` option.
 */
export const LIST_QUERY = { placeholderData: keepPreviousData } as const

/**
 * What to show of a read, in the props of `QueryStateBoundary` (docs/LEDGER_*.md WEB-390). When the
 * browser goes offline during the visit, React Query holds the read back: it is neither `isLoading`
 * nor `isError`, and it has no data — a screen reading those two alone says « rien » where it should
 * say « Pas de connexion ». A read held back with nothing to show is therefore a failure here.
 *
 * Only for an enabled query: a disabled one stays pending, hence loading for ever.
 */
export function readState(
  query: Pick<UseQueryResult, 'isPending' | 'isPaused' | 'isError' | 'error'>
) {
  return {
    isLoading: query.isPending && !query.isPaused,
    isError: query.isError || (query.isPending && query.isPaused),
    error: query.error,
  }
}

/**
 * Nothing was read, for want of a network: held back by React Query, or failed without an answer
 * from the server. For what must not open over a missing read, as an editor over its saved state
 * (docs/LEDGER_*.md WEB-397). A server failure is not one; a disabled query is not either.
 */
export function isUnreadOffline(
  query: Pick<UseQueryResult, 'data' | 'isPending' | 'isPaused' | 'isError' | 'error'>
): boolean {
  return (
    query.data === undefined &&
    ((query.isPending && query.isPaused) || (query.isError && isNetworkError(query.error)))
  )
}
