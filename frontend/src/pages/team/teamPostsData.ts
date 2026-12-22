import { useCallback, useMemo } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { useGetTeam, prefetchGetTeamQuery } from '@/api/endpoints/teams/teams'
import {
  useListPublications,
  listPublications,
  getListPublicationsQueryKey,
  prefetchListPublicationsQuery,
} from '@/api/endpoints/publications/publications'
import { PublicationType, type TeamDetailDto } from '@/api/dto'
import { usePaginatedQuery } from '@/hooks/usePaginatedQuery'
import { useUrlFilters, readUrlFilters } from '@/hooks/useUrlFilters'
import {
  teamPostApiParams,
  teamPostFiltersAlias,
  teamPostFiltersSchema,
} from '@/hooks/filters/teamPostFilters'
import { prefetchPageWindow, prefetchTeamTags } from '@/config/prefetchHelpers'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { readGuardTeam } from '@/config/guardTeam'
import { paths } from '@/config/paths'
import type { RouteParams } from '@/config/routes.types'

/**
 * The one description of what the team's « Publications » (`teamPosts`) reads: the page through
 * {@link useTeamPostsData}, the route's `prefetch` through {@link prefetchTeamPosts}, on the same
 * query keys (docs/SSR-data-loading.md).
 */
export const teamPostFilterOptions = {
  schema: teamPostFiltersSchema,
  alias: teamPostFiltersAlias,
} as const

export function useTeamPostsData(teamSlug?: string) {
  const { filters, setFilters } = useUrlFilters(teamPostFilterOptions)

  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })

  const apiParams = useMemo(() => teamPostApiParams(filters), [filters])
  const publications = useListPublications(teamSlug!, apiParams, {
    query: { ...LIST_QUERY, enabled: !!teamSlug },
    request: LIST_REQUEST,
  })

  const prefetchPage = useCallback(
    (page: number) => ({
      queryKey: getListPublicationsQueryKey(teamSlug!, { ...apiParams, page }),
      queryFn: () => listPublications(teamSlug!, { ...apiParams, page }, LIST_REQUEST),
    }),
    [teamSlug, apiParams]
  )

  const { totalPages } = usePaginatedQuery({
    page: filters.page,
    pageSize: filters.size,
    totalItems: publications.data?.total ?? 0,
    prefetchPage,
  })

  return { filters, setFilters, team, publications, totalPages }
}

/** Server-side (and hover) counterpart of {@link useTeamPostsData}. */
export async function prefetchTeamPosts(
  queryClient: QueryClient,
  teamSlug: string,
  url: URL
): Promise<void> {
  const filters = readUrlFilters(url.searchParams, teamPostFilterOptions)
  await Promise.all([
    prefetchGetTeamQuery(queryClient, teamSlug),
    prefetchPageWindow(teamPostApiParams(filters), (p) =>
      prefetchListPublicationsQuery(queryClient, teamSlug, p, { request: LIST_REQUEST })
    ),
    prefetchTeamTags(queryClient, teamSlug, PublicationType.POST),
  ])
}

/**
 * Where the publications leave to: the team, when it switched the module off — the API lists no
 * post, so there is nothing to show (docs/LEDGER_*.md WEB-332). One rule for the route's
 * loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function teamPostsLeavesTo(team: TeamDetailDto): string | undefined {
  return team.enablePosts ? undefined : paths.team(team.slug)
}

/** The `team-posts` route's `dataRedirect`: {@link teamPostsLeavesTo}, from the team its `prefetch` cached. */
export function teamPostsDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  const team = readGuardTeam(queryClient, params, 'public')
  return team && teamPostsLeavesTo(team)
}
