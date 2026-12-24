import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { TrackSurface, type TrackDto } from '@/api/dto'
import type { LineColorAt } from '@/components/map/mapUtils'
import {
  TRACK_CLASS_LABEL_KEYS,
  isDashedTrackClass,
  pointClasses,
  trackClassColors,
} from '@/lib/trackSurface'
import type { PlannerColorBy } from '@/lib/plannerSurface'
import { useMapPalette, useThemePalette } from '@/lib/mapPalette'

/**
 * The surface colouring of a saved route's profile and line (WEB-100 C1b), shared by the embedded
 * map and the fullscreen viewer: undefined unless `colorBy` is `surface` and the route has its
 * surface, the profile and the line then keep the grade. `surfaceLabelAt`, the name of each
 * segment's class, is there in every mode: the profile's tooltip always says the surface
 * (docs/LEDGER_*.md WEB-281).
 */
export function useRouteSurfaceColors(tracks: TrackDto[], colorBy: PlannerColorBy) {
  // The profile is drawn on the page, so by the theme's tone; the line over the basemap, by its
  // tone (a light basemap kept in dark mode, a satellite), as in the editor (ledger BRAND-12).
  const { t } = useTranslation()
  const themePalette = useThemePalette()
  const mapPalette = useMapPalette()
  const chartColors = useMemo(() => trackClassColors(themePalette), [themePalette])
  const lineColors = useMemo(() => trackClassColors(mapPalette), [mapPalette])

  // Class of every point of the flattened tracks, null while the route has no surface.
  const classes = useMemo(() => pointClasses(tracks), [tracks])
  const surfaces = colorBy === 'surface' ? classes : null
  const surfaceAt = useMemo(
    () => (surfaces ? (i: number) => chartColors[surfaces[i]] : undefined),
    [surfaces, chartColors]
  )
  // Its name, for the profile's tooltip
  const surfaceLabelAt = useMemo(
    () =>
      classes
        ? (i: number) =>
            classes[i] === TrackSurface.UNKNOWN
              ? t('map.tooltip.surfaceUnknown')
              : t(TRACK_CLASS_LABEL_KEYS[classes[i]])
        : undefined,
    [classes, t]
  )
  // The map asks per track: the flat index is the size of the tracks before it plus the point's.
  const lineColorAt = useMemo(() => {
    if (!surfaces) return undefined
    const offsets: number[] = []
    let offset = 0
    for (const track of tracks) {
      offsets.push(offset)
      offset += track.line.coordinates.length
    }
    const colorAt: LineColorAt = (trackIndex, pointIndex) =>
      lineColors[surfaces[offsets[trackIndex] + pointIndex]]
    // What is not asphalt is drawn dashed, in the colour of its class (the gaps show the casing)
    colorAt.dashedAt = (trackIndex, pointIndex) =>
      isDashedTrackClass(surfaces[offsets[trackIndex] + pointIndex])
    return colorAt
  }, [surfaces, lineColors, tracks])

  return { surfaceAt, surfaceLabelAt, lineColorAt }
}
