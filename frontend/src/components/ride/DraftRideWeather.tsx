import { useMemo } from 'react'
import type { RideDto, RouteDetailDto } from '@/api/dto'
import { useDepartureWeather } from '@/hooks/useDepartureWeather'
import { geoPointOf } from '@/lib/rideRouteGap'
import { RideFormWeather } from './RideFormWeather'

interface DraftRideWeatherProps {
  ride: RideDto
  teamSlug: string
  routesBySlug: Map<string, RouteDetailDto>
}

/**
 * « Météo au départ » on the page of a draft (docs/LEDGER_*.md WEB-371). `GET …/rides/{slug}/weather`
 * answers OUT_OF_RANGE for a draft: its groups' routes are sampled only once it is published. So this
 * reads what the ride form reads, the forecast at one point: the start place, else the start of the
 * first group's route. Organisers only, as the endpoint (the page mounts it under `canEdit`).
 */
export function DraftRideWeather({ ride, teamSlug, routesBySlug }: DraftRideWeatherProps) {
  const startPoint = geoPointOf(ride.startPlace?.geometry)
  const routeSlug = ride.groups?.find((g) => g.routeSlug)?.routeSlug
  const route = routeSlug ? routesBySlug.get(routeSlug) : undefined
  const at = useMemo(() => new Date(ride.dateTime), [ride.dateTime])
  const state = useDepartureWeather(teamSlug, startPoint ?? geoPointOf(route?.start), at)

  return (
    <RideFormWeather
      onDraftPage
      state={state}
      source={startPoint ? 'startPlace' : 'routeStart'}
      routeName={route?.name}
      at={ride.dateTime}
      zone={ride.timezone}
    />
  )
}
