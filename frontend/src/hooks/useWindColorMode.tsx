import { Suspense, useMemo, type ReactNode } from 'react'
import type { TrackDto, WeatherAttributionDto, WeatherLegDto } from '@/api/dto'
import type { ColorByOption } from '@/components/route/ColorByControl'
import type { PlannerColorBy } from '@/lib/plannerSurface'
import { hasSurfaces } from '@/lib/trackSurface'
import type { WindLegendContent, WindLegendSubject } from '@/lib/traceLegend'
import { attributionHtml } from '@/lib/weatherOnRoute'
import { LazyWeatherCheckpointMarkers as WeatherCheckpointMarkers } from '@/components/weather/LazyWeatherCheckpointMarkers'
import { useForecastWinds, useRouteWindColors } from './useRouteWindColors'
import { useUrlFilters } from './useUrlFilters'
import { mapColorFiltersAlias, mapColorFiltersSchema } from './filters/mapColorFilters'

const NO_TRACKS: TrackDto[] = []

interface WindColorModeOptions {
  /** The tracks the map draws; undefined while the route loads. */
  tracks: TrackDto[] | undefined
  /**
   * The leg whose wind the Météo mode shows, only when the mode is on offer (a forecast, an event
   * neither finished nor cancelled, a stage not gone): the page decides. Without it, no Météo mode,
   * and a Météo choice reads as the grade.
   */
  leg: WeatherLegDto | undefined
  /** The forecast's credit, owed while the wind colours the line. */
  attribution?: WeatherAttributionDto
  /** Whose speed the legend speaks of when the passages assume the default one (a group's). */
  subject?: WindLegendSubject
  /** The ride's or the stage's zone: the passages of the forecast's points read in it. */
  timezone?: string
  /** The checkpoint whose popup is open, when the page holds it (WEB-117); left out, the badges keep their own. */
  openIndex?: number | null
  onOpenChange?: (index: number | null) => void
}

/**
 * What colours one route's line on a detail page — the grade, the surface, or the wind of a leg
 * (ledger WEB-115/116, plan 2026-10-24-weather-on-map.md) —, held by the page and handed to its
 * `RouteMapView` (`mapProps`) and its `ColorModeControls`. One logic for a ride's page, whichever group it shows, a solo
 * ride's and a trip stage's (WEB-118): the mode is exclusive, never the default, the profile stays
 * on the grade with the wind as a band under it (WEB-129), and a leg losing its forecast (a refetch) falls back on the grade. The Météo mode
 * puts a badge at every forecast point and a drop where rain becomes likely, the km markers giving
 * way to them.
 */
export function useWindColorMode({
  tracks = NO_TRACKS,
  leg,
  attribution,
  subject,
  timezone,
  openIndex,
  onOpenChange,
}: WindColorModeOptions) {
  // In the URL (`?color=`, the fullscreen map's own parameter): the page's map opens its fullscreen
  // in this mode, and a return from it — or a shared link — finds the page in the mode it left.
  const {
    filters: { colorBy: chosen },
    setFilters,
  } = useUrlFilters({ schema: mapColorFiltersSchema, alias: mapColorFiltersAlias })
  const setColorBy = (next: ColorByOption) => setFilters({ colorBy: next })
  const options = useMemo(() => {
    const modes: ColorByOption[] = ['grade']
    if (hasSurfaces(tracks)) modes.push('surface')
    if (leg) modes.push('wind', 'difficulty')
    return modes
  }, [tracks, leg])
  // A mode the route cannot offer (no surface, the forecast gone) reads as the grade.
  const colorBy: ColorByOption = options.includes(chosen) ? chosen : 'grade'
  const windLeg = colorBy === 'wind' || colorBy === 'difficulty' ? leg : undefined
  const { lineColorAt, profileWind } = useRouteWindColors(
    tracks,
    windLeg,
    colorBy === 'difficulty' ? 'difficulty' : 'wind'
  )
  const forecastWinds = useForecastWinds(tracks, leg)
  const windLegend: WindLegendContent | undefined = windLeg && {
    mode: colorBy === 'difficulty' ? 'difficulty' : 'wind',
    leg: windLeg,
    subject,
    attribution,
    unknownWind: forecastWinds?.some((wind) => !wind),
  }
  const overlays: ReactNode = windLeg ? (
    <Suspense fallback={null}>
      <WeatherCheckpointMarkers
        tracks={tracks}
        leg={windLeg}
        timezone={timezone}
        openIndex={openIndex}
        onOpenChange={onOpenChange}
      />
    </Suspense>
  ) : undefined
  // The profile and the surface's own colouring know the grade and the surface only: in the Météo
  // mode the profile stays on the grade and gains the wind band (`profileWind`, WEB-129)
  const plannerColorBy: PlannerColorBy = colorBy === 'surface' ? 'surface' : 'grade'

  return {
    colorBy,
    setColorBy,
    options,
    /** The leg the line is coloured by, in the Météo mode only. */
    windLeg,
    plannerColorBy,
    /** For `RouteMapView` / `RouteTrackMap`, beside `colorBy={plannerColorBy}`. */
    mapProps: {
      lineColorAt,
      lineAttribution: windLeg && attribution ? attributionHtml(attribution) : undefined,
      /** The profile stays on the grade, with the wind as a band under it (WEB-129). */
      profileWind,
      /** The wind the profile's tooltip says, in every mode (WEB-281). */
      forecastWinds,
      /** What the map's legend and the profile's scale say in those two modes (WEB-282). */
      windLegend,
      overlays,
      kmMarkers: !windLeg,
    },
  }
}

export type WindColorMode = ReturnType<typeof useWindColorMode>
