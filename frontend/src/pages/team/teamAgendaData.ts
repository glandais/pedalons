import { useCallback, useMemo } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { useGetTeam, prefetchGetTeamQuery } from '@/api/endpoints/teams/teams'
import {
  useListPublications,
  listPublications,
  getListPublicationsQueryKey,
  prefetchListPublicationsQuery,
} from '@/api/endpoints/publications/publications'
import { usePaginatedQuery } from '@/hooks/usePaginatedQuery'
import { useUrlFilters, readUrlFilters } from '@/hooks/useUrlFilters'
import {
  agendaApiParams,
  agendaFiltersAlias,
  agendaFiltersSchema,
  agendaTypeToPublicationType,
} from '@/hooks/filters/agendaFilters'
import { prefetchPageWindow, prefetchTeamTags } from '@/config/prefetchHelpers'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { readGuardTeam } from '@/config/guardTeam'
import { paths } from '@/config/paths'
import type { RouteParams } from '@/config/routes.types'
import type { TeamDetailDto } from '@/api/dto'
import { hasAgenda } from '@/lib/teamModules'

/**
 * The one description of what the team's « Agenda » (`teamAgenda`) reads, consumed two ways:
 * `TeamAgendaPage` calls {@link useTeamAgendaData}, the route's `prefetch` calls
 * {@link prefetchTeamAgenda} — the same filters, read through the same schema and alias, projected
 * by the same {@link agendaApiParams}, so both land on the same query keys (docs/SSR-data-loading.md).
 * The default period, « Toutes les dates », lives in the schema: it reaches the page and the
 * prefetch alike. Every page is one `GET /api/teams/{slug}/publications`, with
 * `when=UPCOMING_FIRST&dated=true` (API-185): its two sections and their counts come in the answer.
 */
export const agendaFilterOptions = {
  schema: agendaFiltersSchema,
  alias: agendaFiltersAlias,
} as const

export function useTeamAgendaData(teamSlug?: string) {
  const { filters, setFilters } = useUrlFilters(agendaFilterOptions)

  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })

  const apiParams = useMemo(() => agendaApiParams(filters), [filters])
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

/** Server-side (and hover) counterpart of {@link useTeamAgendaData}. */
export async function prefetchTeamAgenda(
  queryClient: QueryClient,
  teamSlug: string,
  url: URL
): Promise<void> {
  const filters = readUrlFilters(url.searchParams, agendaFilterOptions)
  // The tag filter only offers tags once a kind is chosen.
  const tagTarget = agendaTypeToPublicationType[filters.filter]
  await Promise.all([
    prefetchGetTeamQuery(queryClient, teamSlug),
    prefetchPageWindow(agendaApiParams(filters), (p) =>
      prefetchListPublicationsQuery(queryClient, teamSlug, p, { request: LIST_REQUEST })
    ),
    tagTarget ? prefetchTeamTags(queryClient, teamSlug, tagTarget) : undefined,
  ])
}

/**
 * Where the agenda leaves to: the team, when it has neither rides nor trips — the API lists nothing,
 * so there is nothing to show (docs/LEDGER_*.md WEB-332). One rule for the route's
 * loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function teamAgendaLeavesTo(team: TeamDetailDto): string | undefined {
  return hasAgenda(team) ? undefined : paths.team(team.slug)
}

/** The `team-agenda` route's `dataRedirect`: {@link teamAgendaLeavesTo}, from the team its `prefetch` cached. */
export function teamAgendaDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  const team = readGuardTeam(queryClient, params, 'public')
  return team && teamAgendaLeavesTo(team)
}
