import { Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MapColorFullscreenView } from '@/components/route/MapColorFullscreenView'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { paths } from '@/config/paths'
import { useBarePageTitle } from '@/hooks/useDocumentTitle'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { soloTripWindLeg } from '@/lib/tripWeatherOnMap'
import { useTripDetailData } from './tripDetailData'

/**
 * The map of a trip without stages, riding its own route, in full screen (`…/trips/{tripSlug}/map`,
 * ledger WEB-324): the trip's route, plus the Météo mode of its page when it offers it
 * (`soloTripWindLeg`, the page's own rule). A trip of one stage opens its stage's map
 * (`StageFullscreenMapPage`) instead. Bare layout, so it owns its `document.title`.
 *
 * The mode arrives in the URL (`?color=wind`, `MapColorFullscreenView`), which the trip's page
 * writes on its fullscreen button. Its data is the trip page's (`tripDetailData.ts`), under the same
 * keys. A trip with stages or without a route has no such map: the route's loader sends it to the
 * trip (`tripMapDataRedirect`), and this page does when it could not.
 */
export function TripFullscreenMapPage() {
  const { teamSlug, tripSlug } = useParams<{ teamSlug: string; tripSlug: string }>()
  const { t } = useTranslation()

  const {
    trip: { data: trip, isLoading: isLoadingTrip },
    weather,
    routes,
    routesBySlug,
  } = useTripDetailData(teamSlug, tripSlug)

  // The trip's embedded team: never `GET team`, closed to a link reader (docs/LEDGER_*.md WEB-166).
  const team = trip?.team
  const hasStages = !!trip?.stages?.length
  const routeSlug = hasStages ? undefined : trip?.routeSlug
  const route = routeSlug ? routesBySlug.get(routeSlug) : undefined

  useCanonicalPath(team && trip && routeSlug ? paths.tripMap(team.slug, trip.slug) : undefined)

  useBarePageTitle('trip-map', { trip })

  if (isLoadingTrip || (routeSlug && routes.isLoading)) {
    return <LoadingPage message={t('loading')} />
  }

  // No team, no trip, stages, or no route to draw: the trip's page says what it has
  if (!team || !trip || !route) {
    return <Navigate to={paths.trip(teamSlug!, trip?.slug ?? tripSlug!)} replace />
  }

  const windLeg = soloTripWindLeg(trip, weather.data)

  return (
    <MapColorFullscreenView
      route={route}
      title={trip.name}
      departure={{ date: trip.dateTime, zone: trip.timezone }}
      backTo={paths.trip(team.slug, trip.slug)}
      windLeg={windLeg}
      windAttribution={windLeg ? weather.data?.attribution : undefined}
      windSubject="stage"
      timezone={trip.timezone}
    />
  )
}
