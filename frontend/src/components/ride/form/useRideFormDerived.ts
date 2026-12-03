import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import type { RideRequest, RouteDetailDto, TeamDetailDto } from '@/api/dto'
import { useGetPlace } from '@/api/endpoints/places/places'
import { chainCandidate, useLastKnown, useZoneResolver, zoneSource } from '@/hooks/useEventTimezone'
import { departureWind, useDepartureWeather } from '@/hooks/useDepartureWeather'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { useZoneMention } from '@/hooks/useZoneMention'
import { geoPointOf, routeGap } from '@/lib/rideRouteGap'
import { wallTimeToInstant } from '@/utils/wallTime'

export interface RideFormDerived {
  routesBySlug: Map<string, RouteDetailDto>
  isGroupRouteLoading: (slug: string | undefined) => boolean
  startPoint: ReturnType<typeof geoPointOf>
  endPoint: ReturnType<typeof geoPointOf>
  unplacedStart?: string
  unplacedEnd?: string
  /** The places' names, once loaded (the sheet's route panel says « {départ} vers {arrivée} »). */
  startPlaceName?: string
  endPlaceName?: string
  rideZone: string
  groupTimesMention: ReturnType<typeof useZoneMention>
  weather: ReturnType<typeof useDepartureWeather>
  wind: ReturnType<typeof departureWind>
  weatherPoint: ReturnType<typeof geoPointOf>
  weatherSource: 'startPlace' | 'routeStart'
  weatherAt?: Date
  firstGroupRoute?: RouteDetailDto
  groupGap: (slug: string) => ReturnType<typeof routeGap>
}

/**
 * What the ride form reads off its values: the routes of its groups (one bulk request), its
 * places, its zone, the forecast at departure and the gaps between its places and its routes.
 */
export function useRideFormDerived({
  form,
  team,
  teamSlug,
  timezone,
  initialValues,
  zoneRef,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  teamSlug: string
  timezone?: string
  initialValues: RideRequest
  zoneRef: MutableRefObject<string>
}): RideFormDerived {
  const status = form.values.status
  const groups = form.values.groups
  const startPlaceId = form.values.startPlaceId

  // One bulk request for every group's route preview, instead of one `getRoute` per group —
  // groups frequently share the same route. The key string is memoized on the slugs' own
  // values (not the `groups` array reference, which mantine's `useForm` may recreate on
  // unrelated field edits) so the request stays stable across renders that don't touch routes.
  const groupRouteSlugsKey = groups
    .map((g) => g.routeSlug)
    .filter((s): s is string => !!s)
    .sort()
    .join(',')
  const groupRouteSlugs = useMemo(
    () => (groupRouteSlugsKey ? Array.from(new Set(groupRouteSlugsKey.split(','))) : []),
    [groupRouteSlugsKey]
  )
  const {
    data: groupRoutesBulk,
    isLoading: isLoadingGroupRoutes,
    isFetching: isFetchingGroupRoutes,
    failedSlugs: failedGroupRouteSlugs,
  } = useRoutesBulk(teamSlug, {
    // The card shows the thumbnail, name, distance and elevation gain — ask for no geometry at
    // all rather than downloading each group's track to throw it away.
    slug: groupRouteSlugs,
    geometry: false,
  })
  const routesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of groupRoutesBulk?.routes ?? []) {
      map.set(route.slug, route)
    }
    return map
  }, [groupRoutesBulk])

  // The ride's zone, for the « heure de … » mention of its date fields (docs/LEDGER_*.md API-60,
  // plan §4): its start place, else the start of the route of its first group that has one, else
  // the team. Both lookups share their cache with PlaceSelect and RoutePreview.
  const startPlace = useGetPlace(teamSlug, startPlaceId ?? '', {
    query: { enabled: !!startPlaceId },
  })
  const endPlaceId = form.values.endPlaceId
  const endPlace = useGetPlace(teamSlug, endPlaceId ?? '', { query: { enabled: !!endPlaceId } })
  const startPoint = geoPointOf(startPlace.data?.geometry)
  const endPoint = geoPointOf(endPlace.data?.geometry)
  // A place may have no position: the generator is told, rather than silently starting from the
  // route's start or the team, or making a loop of a ride that ends elsewhere
  const unplacedStart = startPlace.data && !startPoint ? startPlace.data.name : undefined
  const unplacedEnd =
    endPlace.data && !endPoint && endPlaceId !== startPlaceId ? endPlace.data.name : undefined
  const rideCandidate = chainCandidate([
    zoneSource(startPlaceId && `place:${startPlaceId}`, {
      loaded: !!startPlace.data,
      point: startPlace.data?.geometry,
      failed: startPlace.isError,
    }),
    // The first group with a route decides, as on the backend; a route that did not load, or that
    // the bulk did not return (deleted), is skipped like it is there.
    ...groups.map((g) => {
      const route = g.routeSlug ? routesBySlug.get(g.routeSlug) : undefined
      return zoneSource(g.routeSlug && `route:${g.routeSlug}`, {
        loaded: !!route,
        point: route?.start,
        failed:
          !!g.routeSlug &&
          (failedGroupRouteSlugs.has(g.routeSlug) ||
            (!route && !isLoadingGroupRoutes && !isFetchingGroupRoutes)),
      })
    }),
  ])
  // An edited ride already has its zone: the source that located it is seeded with it, so nothing
  // is asked until the organiser picks another place or route.
  const [zoneSeeds] = useState<Record<string, string>>(() => {
    const firstGroupRoute = initialValues.groups.find((g) => g.routeSlug)?.routeSlug
    const key = initialValues.startPlaceId
      ? `place:${initialValues.startPlaceId}`
      : firstGroupRoute && `route:${firstGroupRoute}`
    return timezone && key ? { [key]: timezone } : {}
  })
  const resolveZone = useZoneResolver(teamSlug, [rideCandidate], zoneSeeds)
  const resolvedZone = resolveZone(rideCandidate)
  const rideZone = useLastKnown(
    resolvedZone === null ? team.timezone : resolvedZone,
    timezone ?? team.timezone
  )
  zoneRef.current = rideZone
  const groupTimesMention = useZoneMention(rideZone, form.values.dateTime)

  // The forecast at departure: the start place, else the start of the first group's route.
  // Nothing is asked without a point and a valid date (the hook guarantees it).
  const firstRoutedGroup = groups.find((g) => g.routeSlug)
  const firstGroupRoute = firstRoutedGroup?.routeSlug
    ? routesBySlug.get(firstRoutedGroup.routeSlug)
    : undefined
  const weatherPoint = startPoint ?? geoPointOf(firstGroupRoute?.start)
  const weatherSource = startPoint ? 'startPlace' : 'routeStart'
  const weatherAt = useMemo(() => {
    const d = wallTimeToInstant(form.values.dateTime, rideZone)
    return isNaN(d.getTime()) ? undefined : d
  }, [form.values.dateTime, rideZone])
  const weather = useDepartureWeather(teamSlug, weatherPoint, weatherAt)
  const wind = departureWind(weather)

  // `useRoutesBulk` keeps previous data while the slug set changes, so `isLoadingGroupRoutes`
  // alone would only be true on first mount — picking a new route for one group must still show
  // a spinner for THAT row rather than briefly rendering nothing (no match in `routesBySlug`
  // yet) or stale data for a different route. Rows whose slug is already resolved keep rendering
  // from the previous data untouched. A slug whose chunk failed (`failedGroupRouteSlugs`) is never
  // "loading" — even while another chunk is still in flight — so its row falls through to
  // `RoutePreviewCard`'s "not found" state instead of spinning forever.
  const isGroupRouteLoading = (slug: string | undefined) =>
    !!slug &&
    !routesBySlug.has(slug) &&
    !failedGroupRouteSlugs.has(slug) &&
    (isLoadingGroupRoutes || isFetchingGroupRoutes)

  // While the finish place loads the ride looks like a loop: the route's end is not compared
  // to the start meanwhile
  const endLoading = !!endPlaceId && endPlaceId !== startPlaceId && !endPoint && !unplacedEnd
  const groupGap = (slug: string) =>
    routeGap(
      { start: startPoint, end: endPoint },
      {
        start: geoPointOf(routesBySlug.get(slug)?.start),
        end: endLoading ? undefined : geoPointOf(routesBySlug.get(slug)?.end),
      }
    )

  useEffect(() => {
    form.validateField('publishAt')
  }, [status, rideZone, form])

  return {
    routesBySlug,
    isGroupRouteLoading,
    startPoint,
    endPoint,
    unplacedStart,
    unplacedEnd,
    startPlaceName: startPlace.data?.name,
    endPlaceName: endPlace.data?.name,
    rideZone,
    groupTimesMention,
    weather,
    wind,
    weatherPoint,
    weatherSource,
    weatherAt,
    firstGroupRoute,
    groupGap,
  }
}
