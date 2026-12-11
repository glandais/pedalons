import type { FilterSpecification } from 'maplibre-gl'
import type { RelativeWind, TrackDto } from '@/api/dto'
import { createGradientLineFeatures } from '@/components/map/mapUtils'
import { windLineColorAt, type WindColoring } from '@/hooks/useRouteWindColors'
import type { MapTonePalette } from '@/lib/mapColors.generated'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'

/**
 * One trace of a several-route map (`RoutesMapView`) in the Météo mode (a trip's overview, ledger
 * WEB-118), or in the Difficulté one (WEB-247, `slope` then given): coloured by its own leg, laid on its own tracks — each stage's distances are
 * chained from its own start, never from the trip's —, a feature per stretch of one colour. A trace
 * without a wind forecast (a stage gone, not yet forecast, without weather) takes the line's default
 * colour, never its stage colour (one of them could read as a wind) nor the grey of a cross wind.
 */
export function windTraceLines(
  tracks: TrackDto[],
  wind: MapItemWind | undefined,
  colors: Record<RelativeWind, string>,
  neutralColor: string,
  coloring: WindColoring = 'wind',
  slope?: MapTonePalette['slope']
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return createGradientLineFeatures(
    tracks,
    wind
      ? windLineColorAt(tracks, wind.leg, colors, neutralColor, coloring, slope)
      : () => neutralColor,
    { slopeColor: () => neutralColor }
  )
}

/** The features `createGradientLineFeatures` marks `dashed`: they get the dashed layer of a trace. */
export const DASHED_FILTER: FilterSpecification = ['==', ['get', 'dashed'], true]
