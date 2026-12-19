import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useQueries } from '@tanstack/react-query'
import type { PlaceDetailDto, RouteDetailDto, TeamDetailDto, TripRequest } from '@/api/dto'
import { getGetPlaceQueryOptions } from '@/api/endpoints/places/places'
import { useGetRoute } from '@/api/endpoints/routes/routes'
import {
  chainCandidate,
  useLastKnown,
  useZoneResolver,
  zoneSource,
  type ZoneResolution,
} from '@/hooks/useEventTimezone'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'

export interface TripSheetDerived {
  stageRoutesBySlug: Map<string, RouteDetailDto>
  isStageRouteLoading: (slug: string | undefined) => boolean
  /** A stage's place, once loaded. */
  placeOf: (placeId: string | undefined) => PlaceDetailDto | undefined
  stageZones: string[]
  tripZone: string
}

/** What the trip sheet reads off its values: its stages' routes and places, and every zone. */
export function useTripSheetDerived({
  form,
  team,
  teamSlug,
  initialValues,
  timezone,
  stageTimezones,
  zoneRef,
}: {
  form: UseFormReturnType<TripRequest>
  team: TeamDetailDto
  teamSlug: string
  initialValues: TripRequest
  timezone?: string
  stageTimezones?: Record<string, string>
  /** The trip's zone, read by the form's validator, which keeps the one it was given first. */
  zoneRef: MutableRefObject<string>
}): TripSheetDerived {
  const { status, stages, routeSlug } = form.values

  // One bulk request for every stage's route preview, instead of one `getRoute` per stage —
  // stages frequently share the same route. The key string is memoized on the slugs' own
  // values (not the `stages` array reference, which mantine's `useForm` may recreate on
  // unrelated field edits) so the request stays stable across renders that don't touch routes.
  const stageRouteSlugsKey = stages
    .map((s) => s.routeSlug)
    .filter((s): s is string => !!s)
    .sort()
    .join(',')
  const stageRouteSlugs = useMemo(
    () => (stageRouteSlugsKey ? Array.from(new Set(stageRouteSlugsKey.split(','))) : []),
    [stageRouteSlugsKey]
  )
  const {
    data: stageRoutesBulk,
    isLoading: isLoadingStageRoutes,
    isFetching: isFetchingStageRoutes,
    failedSlugs: failedStageRouteSlugs,
  } = useRoutesBulk(teamSlug, {
    // The card shows the thumbnail, name, distance and elevation gain — no geometry at all rather
    // than downloading each stage's track to throw it away.
    slug: stageRouteSlugs,
    geometry: false,
  })
  const stageRoutesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of stageRoutesBulk?.routes ?? []) {
      map.set(route.slug, route)
    }
    return map
  }, [stageRoutesBulk])
  // `useRoutesBulk` keeps previous data while the slug set changes, so `isLoadingStageRoutes`
  // alone would only be true on first mount — picking a new route for one stage must still show
  // a spinner for THAT row rather than briefly rendering nothing (no match in `stageRoutesBySlug`
  // yet) or stale data for a different route. Rows whose slug is already resolved keep rendering
  // from the previous data untouched. A slug whose chunk failed (`failedStageRouteSlugs`) is never
  // "loading" — even while another chunk is still in flight — so its row falls through to
  // `RoutePreviewCard`'s "not found" state instead of spinning forever.
  const isStageRouteLoading = (slug: string | undefined) =>
    !!slug &&
    !stageRoutesBySlug.has(slug) &&
    !failedStageRouteSlugs.has(slug) &&
    (isLoadingStageRoutes || isFetchingStageRoutes)

  // Each stage's zone, and the trip's, for the « heure de … » mention of the date fields
  // (docs/LEDGER_*.md API-60, plan §4). A stage: its start place, else its route's start, else the
  // previous stage's zone, else the trip route's start, else the team. The trip: its first stage's,
  // else its route's, else the team. Derived on every render rather than held per stage, so that
  // reordering, inserting or removing a stage re-chains the inheritance.
  //
  // One place query per distinct place (the cache PlaceSelect fills), the finishes for the blocks'
  // own line and what is said between two stages; the stage routes' starts from the bulk query
  // above, the trip route from RoutePreview's cache.
  const stagePlaceIdsKey = Array.from(
    new Set(
      stages.flatMap((s) => [s.startPlaceId, s.endPlaceId]).filter((id): id is string => !!id)
    )
  )
    .sort()
    .join(',')
  const stagePlaceIds = useMemo(
    () => (stagePlaceIdsKey ? stagePlaceIdsKey.split(',') : []),
    [stagePlaceIdsKey]
  )
  const stagePlaceQueries = useQueries({
    queries: stagePlaceIds.map((id) => getGetPlaceQueryOptions(teamSlug, id)),
  })
  const tripRoute = useGetRoute(teamSlug, routeSlug ?? '', { query: { enabled: !!routeSlug } })

  const stageCandidates = stages.map((stage) => {
    const placeIndex = stage.startPlaceId ? stagePlaceIds.indexOf(stage.startPlaceId) : -1
    const place = placeIndex >= 0 ? stagePlaceQueries[placeIndex] : undefined
    const route = stage.routeSlug ? stageRoutesBySlug.get(stage.routeSlug) : undefined
    return chainCandidate([
      zoneSource(stage.startPlaceId && `place:${stage.startPlaceId}`, {
        loaded: !!place?.data,
        point: place?.data?.geometry,
        failed: place?.isError,
      }),
      zoneSource(stage.routeSlug && `route:${stage.routeSlug}`, {
        loaded: !!route,
        point: route?.start,
        failed: !!stage.routeSlug && failedStageRouteSlugs.has(stage.routeSlug),
      }),
    ])
  })
  const tripRouteCandidate = chainCandidate([
    zoneSource(routeSlug && `route:${routeSlug}`, {
      loaded: !!tripRoute.data,
      point: tripRoute.data?.start,
      failed: tripRoute.isError,
    }),
  ])
  // The trip route only counts when the first stage has neither place nor route.
  const needsTripRoute = stageCandidates.length === 0 || stageCandidates[0] === null
  // An edited trip already has its zones: each source that located a stage (or the trip) is seeded
  // with it, so nothing is asked until the organiser picks another place or route.
  const [zoneSeeds] = useState<Record<string, string>>(() => {
    const seeds: Record<string, string> = {}
    if (!timezone) return seeds
    for (const stage of initialValues.stages) {
      const zone = stage.id ? stageTimezones?.[stage.id] : undefined
      const key = stage.startPlaceId
        ? `place:${stage.startPlaceId}`
        : stage.routeSlug && `route:${stage.routeSlug}`
      if (zone && key) seeds[key] = zone
    }
    const first = initialValues.stages[0]
    const tripRouteKey = initialValues.routeSlug && `route:${initialValues.routeSlug}`
    if (
      tripRouteKey &&
      !seeds[tripRouteKey] &&
      (!first || (!first.startPlaceId && !first.routeSlug))
    ) {
      seeds[tripRouteKey] = timezone
    }
    return seeds
  })
  const resolveZone = useZoneResolver(
    teamSlug,
    [...stageCandidates, needsTripRoute ? tripRouteCandidate : null],
    zoneSeeds
  )
  const tripRouteResolution = resolveZone(tripRouteCandidate)
  const tripRouteZone = tripRouteResolution === null ? team.timezone : tripRouteResolution
  const stageResolutions: ZoneResolution[] = []
  stageCandidates.forEach((candidate, index) => {
    const own = resolveZone(candidate)
    stageResolutions.push(
      own !== null ? own : index > 0 ? stageResolutions[index - 1] : tripRouteZone
    )
  })
  const lastStageZones = useLastKnown(
    stageResolutions.every((zone) => zone !== undefined) ? stageResolutions.join('|') : undefined,
    initialValues.stages
      .map((stage) => (stage.id && stageTimezones?.[stage.id]) || timezone || team.timezone)
      .join('|')
  ).split('|')
  const stageZones = stageResolutions.map(
    (zone, index) => zone || lastStageZones[index] || team.timezone
  )
  const routeOnlyZone = useLastKnown(tripRouteZone, timezone ?? team.timezone)
  const tripZone = stageZones[0] ?? routeOnlyZone
  zoneRef.current = tripZone

  useEffect(() => {
    form.validateField('publishAt')
  }, [status, tripZone, form])

  const placeOf = (placeId: string | undefined) => {
    const index = placeId ? stagePlaceIds.indexOf(placeId) : -1
    return index >= 0 ? stagePlaceQueries[index]?.data : undefined
  }

  return { stageRoutesBySlug, isStageRouteLoading, placeOf, stageZones, tripZone }
}
