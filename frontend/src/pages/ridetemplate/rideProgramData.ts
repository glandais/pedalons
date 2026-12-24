import { useCallback, useMemo } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import {
  ListViewMode,
  PublicationType,
  PublicationWhen,
  type ListPublicationsParams,
  type ListTemplatesParams,
  type PublicationListResponse,
  type RideDto,
  type RideTemplateDto,
} from '@/api/dto'
import {
  useListTemplates,
  prefetchListTemplatesQuery,
  getListTemplatesQueryKey,
} from '@/api/endpoints/ride-templates/ride-templates'
import type { RideTemplateListResponse } from '@/api/dto'
import {
  useListPublications,
  listPublications,
  getListPublicationsQueryKey,
  prefetchListPublicationsQuery,
} from '@/api/endpoints/publications/publications'
import { prefetchGetTeamQuery } from '@/api/endpoints/teams/teams'
import {
  organizesTeam,
  prefetchPageWindow,
  prefetchRoutesBulkChunked,
} from '@/config/prefetchHelpers'
import { usePaginatedQuery } from '@/hooks/usePaginatedQuery'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { useUrlFilters, readUrlFilters } from '@/hooks/useUrlFilters'
import {
  rideProgramFiltersAlias,
  rideProgramFiltersSchema,
} from '@/hooks/filters/rideProgramFilters'
import { LIST_REQUEST } from '@/lib/listQuery'
import { templateLastRideParams } from '@/pages/ride/rideFormData'
import { programmeRouteSlugs } from './rideProgram'

/**
 * The one description of what the programme page reads (docs/LEDGER_*.md WEB-254), consumed by
 * `RideProgramPage` as hooks and by the `ride-program` route's `prefetch`, so the two share their
 * query keys (docs/SSR-data-loading.md): the team's templates, the upcoming rides of the template
 * the address names (`?template=`), and the names of the routes those rides already have.
 */

export const rideProgramFilterOptions = {
  schema: rideProgramFiltersSchema,
  alias: rideProgramFiltersAlias,
} as const

/** The templates to choose from: the same first page as the « Sur quelle base » screen. */
export const PROGRAM_TEMPLATES_PARAMS = { page: 0, size: 50 } as const satisfies ListTemplatesParams

/** A template's upcoming rides, soonest first, as list rows (groups and their routes included). */
export function programmeRidesParams(
  templateId: string,
  page: number,
  size: number
): ListPublicationsParams & { page: number } {
  return {
    type: PublicationType.RIDE,
    when: PublicationWhen.UPCOMING,
    template: templateId,
    view: ListViewMode.COMPACT,
    page,
    size,
  }
}

function templateOf(
  templates: RideTemplateListResponse | undefined,
  slug: string | undefined
): RideTemplateDto | undefined {
  return slug ? templates?.templates.find((t) => t.slug === slug) : undefined
}

/** The rows of a page of publications that are rides — a `type=RIDE` list holds nothing else. */
export function ridesOf(list: PublicationListResponse | undefined): RideDto[] {
  return (list?.publications ?? []) as RideDto[]
}

/**
 * `canRead`: the templates are listed to an organizer only (`RideTemplateAccessChecker`); nothing
 * is asked before the reader's role is known.
 */
export function useRideProgramData(teamSlug: string | undefined, canRead: boolean) {
  const filterState = useUrlFilters(rideProgramFilterOptions)
  const { filters } = filterState

  const templates = useListTemplates(teamSlug!, PROGRAM_TEMPLATES_PARAMS, {
    query: { enabled: !!teamSlug && canRead },
    request: LIST_REQUEST,
  })
  const template = templateOf(templates.data, filters.template)

  const templateId = template?.id ?? ''
  // Where the first date falls back once nothing is programmed (WEB-408)
  const lastRides = useListPublications(teamSlug!, templateLastRideParams(template?.name ?? ''), {
    query: { enabled: !!teamSlug && canRead && !!template },
    request: LIST_REQUEST,
  })
  const params = useMemo(
    () => programmeRidesParams(templateId, filters.page, filters.size),
    [templateId, filters.page, filters.size]
  )
  const rides = useListPublications(teamSlug!, params, {
    query: {
      // The previous page stays while the next one loads, but never another template's rides: the
      // form would take its first date from them, once (WEB-408).
      placeholderData: (previous, previousQuery) =>
        (previousQuery?.queryKey[1] as ListPublicationsParams | undefined)?.template === templateId
          ? previous
          : undefined,
      enabled: !!teamSlug && canRead && !!template,
    },
    request: LIST_REQUEST,
  })

  const prefetchPage = useCallback(
    (page: number) => ({
      queryKey: getListPublicationsQueryKey(teamSlug!, { ...params, page }),
      queryFn: () => listPublications(teamSlug!, { ...params, page }, LIST_REQUEST),
    }),
    [teamSlug, params]
  )
  const { totalPages } = usePaginatedQuery({
    page: filters.page,
    pageSize: filters.size,
    totalItems: rides.data?.total ?? 0,
    prefetchPage,
  })

  const rows = useMemo(() => (template ? ridesOf(rides.data) : []), [template, rides.data])
  const routeSlugs = useMemo(() => programmeRouteSlugs(rows), [rows])
  const routes = useRoutesBulk(
    teamSlug!,
    { slug: routeSlugs, geometry: false },
    { enabled: !!teamSlug && routeSlugs.length > 0 }
  )

  return { ...filterState, templates, template, rides, lastRides, rows, routes, totalPages }
}

/** Server-side counterpart of {@link useRideProgramData}: the same keys, read from the address. */
export async function prefetchRideProgram(
  queryClient: QueryClient,
  teamSlug: string,
  url: URL
): Promise<void> {
  const filters = readUrlFilters(url.searchParams, rideProgramFilterOptions)
  await prefetchGetTeamQuery(queryClient, teamSlug)
  if (!organizesTeam(queryClient, teamSlug)) return
  await prefetchListTemplatesQuery(queryClient, teamSlug, PROGRAM_TEMPLATES_PARAMS, {
    request: LIST_REQUEST,
  })
  const templates = queryClient.getQueryData<RideTemplateListResponse>(
    getListTemplatesQueryKey(teamSlug, PROGRAM_TEMPLATES_PARAMS)
  )
  const template = templateOf(templates, filters.template)
  if (!template) return
  const params = programmeRidesParams(template.id, filters.page, filters.size)
  await Promise.all([
    prefetchPageWindow(params, (p) =>
      prefetchListPublicationsQuery(queryClient, teamSlug, p, { request: LIST_REQUEST })
    ),
    prefetchListPublicationsQuery(queryClient, teamSlug, templateLastRideParams(template.name), {
      request: LIST_REQUEST,
    }),
  ])
  const rides = ridesOf(
    queryClient.getQueryData<PublicationListResponse>(getListPublicationsQueryKey(teamSlug, params))
  )
  await prefetchRoutesBulkChunked(queryClient, teamSlug, programmeRouteSlugs(rides), {
    geometry: false,
  })
}
