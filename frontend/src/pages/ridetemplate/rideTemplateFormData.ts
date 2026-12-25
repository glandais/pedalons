import type { QueryClient } from '@tanstack/react-query'
import { useGetTeam } from '@/api/endpoints/teams/teams'
import {
  getGetTemplateQueryKey,
  useGetTemplate,
  prefetchGetTemplateQuery,
} from '@/api/endpoints/ride-templates/ride-templates'
import { prefetchGetPlaceQuery } from '@/api/endpoints/places/places'
import type { RideTemplateDto, RideTemplateRequest, TeamDetailDto } from '@/api/dto'
import { prefetchRoutesBulkChunked, prefetchTeamTags } from '@/config/prefetchHelpers'
import { prefetchRideFormPlaces, rideFormGroupRouteSlugs } from '@/pages/ride/rideFormData'
import { teamAccess } from '@/lib/teamAccess'
import { paths } from '@/config/paths'

/**
 * `CreateRideTemplatePage` and `EditRideTemplatePage` read the team (and, for the edit page, the
 * template itself), and `RideTemplateEditor`'s `TagPicker` reads the team's ride tags. The team
 * query is covered server-side by the `teamScopedPrefetch` wrapper on both `ride-template-new` and
 * `ride-template-edit` in `routes.config.ts` — never prefetched here, it would go out twice under
 * the same key. {@link prefetchCreateRideTemplateForm} adds the tags, and
 * {@link prefetchEditRideTemplateForm} the tags and the template: it calls the same generated
 * `prefetchGetTemplateQuery` — same `teamSlug`/`templateSlug` params, same order —
 * `useEditRideTemplateFormData` builds via `useGetTemplate`, so the primed cache entry and the
 * client read share one key.
 */

/** The `RideTemplateRequest` that rewrites `template` as it stands: what the editor opens on. */
export function templateToRequest(template: RideTemplateDto): RideTemplateRequest {
  return {
    name: template.name,
    markdown: template.markdown,
    visibility: template.visibility,
    status: template.status,
    nextNumber: template.nextNumber,
    startPlaceId: template.startPlace?.id,
    endPlaceId: template.endPlace?.id,
    tagIds: template.tags.map((tag) => tag.id),
    groups: template.groups.map((g) => ({
      id: g.id,
      name: g.name,
      time: g.time,
      averageSpeed: g.averageSpeed,
      maxParticipants: g.maxParticipants,
      practice: g.practice,
      routeSlug: g.routeSlug,
      leaderId: g.leader?.id,
    })),
  }
}

/**
 * What the editor's values send over the stored `template`. An absent route or captain means
 * « unchanged » to the server: an emptied field says so with `clearRoute` / `clearLeader`, and so
 * does one the server could no longer use, which the form shows empty and says it removes. In a
 * team without capitaines neither captain field is sent, so the stored one stays.
 */
export function templateSaveRequest(
  values: RideTemplateRequest,
  template: RideTemplateDto,
  team: Pick<TeamDetailDto, 'enableGroupLeader'>
): RideTemplateRequest {
  const stored = new Map(template.groups.map((g) => [g.id, g]))
  return {
    ...values,
    groups: values.groups.map((group) => {
      const before = group.id ? stored.get(group.id) : undefined
      return {
        ...group,
        clearRoute:
          !group.routeSlug && (before?.routeSlug || before?.routeUnavailable) ? true : undefined,
        leaderId: team.enableGroupLeader ? group.leaderId : undefined,
        clearLeader:
          team.enableGroupLeader && !group.leaderId && (before?.leader || before?.leaderUnavailable)
            ? true
            : undefined,
      }
    }),
  }
}

/** Every query `CreateRideTemplatePage` itself owns — just the team. */
export function useCreateRideTemplateFormData(teamSlug: string | undefined) {
  return useGetTeam(teamSlug!, {
    query: { enabled: !!teamSlug },
  })
}

/**
 * Every query `EditRideTemplatePage` itself owns, returned as the raw query results so the page
 * keeps reading `.data` / `.isLoading` directly.
 */
export function useEditRideTemplateFormData(
  teamSlug: string | undefined,
  templateSlug: string | undefined
) {
  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
  const template = useGetTemplate(teamSlug!, templateSlug!, {
    query: { enabled: !!teamSlug && !!templateSlug },
  })
  return { team, template }
}

/**
 * Server-side counterpart of what `RideTemplateEditor` reads on a new template: its tags, and the
 * two filtered place lists its start and end `PlaceSelect` query from the mount (API-233).
 */
export async function prefetchCreateRideTemplateForm(queryClient: QueryClient, teamSlug: string) {
  await Promise.all([
    prefetchTeamTags(queryClient, teamSlug, 'RIDE'),
    prefetchRideFormPlaces(queryClient, teamSlug),
  ])
}

/**
 * Primes the template query `EditRideTemplatePage` reads via `useEditRideTemplateFormData`, and the
 * editor's tags. Wrapped in `teamScopedPrefetch` in `routes.config.ts`, next to the team fetch that
 * wrapper already covers.
 */
export async function prefetchEditRideTemplateForm(
  queryClient: QueryClient,
  teamSlug: string,
  templateSlug: string
) {
  const [template] = await Promise.all([
    prefetchGetTemplateQuery(queryClient, teamSlug, templateSlug).then(() =>
      queryClient.getQueryData<RideTemplateDto>(getGetTemplateQueryKey(teamSlug, templateSlug))
    ),
    prefetchCreateRideTemplateForm(queryClient, teamSlug),
  ])
  // Each `PlaceSelect` looks its selected place up by id to show its name, and the editor reads
  // the names of the groups' routes.
  await Promise.all([
    ...[template?.startPlace?.id, template?.endPlace?.id]
      .filter((id): id is string => !!id)
      .map((placeId) => prefetchGetPlaceQuery(queryClient, teamSlug, placeId)),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideFormGroupRouteSlugs(template), {
      geometry: false,
    }),
  ])
}

/**
 * Where a ride template's forms leave to: the team, for anyone but its organizers — not the template
 * list, which would only send them on. One rule for the routes' loaders and the pages' own
 * `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function rideTemplateFormLeavesTo(
  team: TeamDetailDto,
  isPlatformAdmin: boolean
): string | undefined {
  return teamAccess(team, isPlatformAdmin).isOrganizer ? undefined : paths.team(team.slug)
}
