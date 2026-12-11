import { useMemo } from 'react'
import type { RelativeWind, TrackDto, WeatherLegDto } from '@/api/dto'
import type { ProfileWind } from '@/components/route/windBand'
import { pointRelativeWinds, windIntensity, type PointWind } from '@/lib/weatherOnRoute'
import {
  difficultyColor,
  useMapPalette,
  useThemePalette,
  windAlignmentColor,
} from '@/lib/mapPalette'
import type { MapTonePalette } from '@/lib/mapColors.generated'
import { DIFFICULTY_EASY_AT, pointDifficulties } from '@/lib/routeDifficulty'

type Winds = (PointWind | undefined)[][]

/** What the line's colour reads: the wind alone (WEB-115), or the grade and the wind together (WEB-247). */
export type WindColoring = 'wind' | 'difficulty'

/**
 * The value of every point, undefined where nothing is known: the wind's ramp value, -1 to 1
 * (`windIntensity`), or the equivalent grade, % (`pointDifficulties`).
 */
function pointValues(
  tracks: Pick<TrackDto, 'line'>[],
  winds: Winds,
  coloring: WindColoring
): (number | undefined)[][] {
  if (coloring === 'difficulty') return pointDifficulties(tracks, winds)
  return winds.map((row) => row.map((w) => (w ? windIntensity(w) : undefined)))
}

/** How a value of `pointValues` is drawn on a palette. */
function valueColor(
  palette: Pick<MapTonePalette, 'wind' | 'slope'>,
  coloring: WindColoring
): (value: number) => string {
  return coloring === 'difficulty'
    ? (grade) => difficultyColor(palette as MapTonePalette, grade, DIFFICULTY_EASY_AT)
    : (value) => windAlignmentColor(palette.wind, value)
}

function colorOf(
  values: (number | undefined)[][],
  color: (value: number) => string,
  neutral: string
) {
  return (trackIndex: number, pointIndex: number) => {
    const value = values[trackIndex]?.[pointIndex]
    return value === undefined ? neutral : color(value)
  }
}

/**
 * The colour of the segment starting at a point (track index, point index in the track), from how
 * the wind meets it (`pointRelativeWinds`: its direction against the direction of travel and its
 * speed, interpolated linearly between the leg's forecast points on `tracks`' own chained measure,
 * plan §3), its component along the route (`windIntensity`) read on the `wind` set as a ramp —
 * face, across or light, behind. A point without a known wind
 * gets the line's default colour (`neutral`, the palette's `slope.neutral`): never the grey of a
 * cross wind, and never the grade's own colour either — in a climb that runs from yellow to red
 * through an orange a reader would take for a head wind.
 *
 * With `coloring` at `difficulty`, the grade and the wind together instead, on the stops of `slope`
 * (WEB-247).
 *
 * Pure, for a map drawing several legs at once (a trip's stages, ledger WEB-118), each on its own
 * route; a single route reads it through {@link useRouteWindColors}.
 */
export function windLineColorAt(
  tracks: Pick<TrackDto, 'line'>[],
  leg: WeatherLegDto,
  colors: Record<RelativeWind, string>,
  neutral: string,
  coloring: WindColoring = 'wind',
  slope?: MapTonePalette['slope']
): (trackIndex: number, pointIndex: number) => string {
  const mode = coloring === 'difficulty' && slope ? 'difficulty' : 'wind'
  return colorOf(
    pointValues(tracks, pointRelativeWinds(tracks, leg.checkpoints), mode),
    valueColor({ wind: colors, slope: slope ?? { neutral, stops: [] } }, mode),
    neutral
  )
}

/**
 * The wind of one route, measured once for its line and its profile (ledger WEB-129): the line's
 * colour per (track, point), and the profile's band — the wind of every point of the tracks laid
 * one after the other, the profile's own indexing, so the band sits on the profile's points
 * whatever its axis does between two tracks. The line takes the colours of `colors` / `neutral`
 * (the basemap's tone), the band those of `profile` (the theme's, ledger BRAND-12).
 */
export function routeWind(
  tracks: Pick<TrackDto, 'line'>[],
  leg: WeatherLegDto,
  colors: Record<RelativeWind, string>,
  neutral: string,
  profile: { colors: Record<RelativeWind, string>; neutral: string } = { colors, neutral },
  coloring: WindColoring = 'wind',
  /** The grade's stops of the line's and the profile's palettes, which the difficulty reads (WEB-247). */
  slopes?: { line: MapTonePalette['slope']; profile: MapTonePalette['slope'] }
): { lineColorAt: (trackIndex: number, pointIndex: number) => string; profileWind: ProfileWind } {
  const winds = pointRelativeWinds(tracks, leg.checkpoints)
  const mode = coloring === 'difficulty' && slopes ? 'difficulty' : 'wind'
  const values = pointValues(tracks, winds, mode)
  const lineColor = valueColor(
    { wind: colors, slope: slopes?.line ?? { neutral, stops: [] } },
    mode
  )
  const profileColor = valueColor(
    { wind: profile.colors, slope: slopes?.profile ?? { neutral, stops: [] } },
    mode
  )
  return {
    lineColorAt: colorOf(values, lineColor, neutral),
    profileWind: {
      winds: winds.flat(),
      pointColors:
        mode === 'difficulty'
          ? values.flat().map((v) => (v === undefined ? profile.neutral : profileColor(v)))
          : undefined,
      colors: profile.colors,
      neutral: profile.neutral,
    },
  }
}

/**
 * The wind colouring of a route's line (ledger WEB-115) and the band under its profile (WEB-129),
 * from {@link routeWind}. Both undefined without a leg — the line then keeps its grade or surface,
 * the profile its grade without a band.
 */
export function useRouteWindColors(
  tracks: TrackDto[],
  leg: WeatherLegDto | undefined,
  coloring: WindColoring = 'wind'
) {
  const line = useMapPalette()
  const chart = useThemePalette()
  const wind = useMemo(
    () =>
      leg
        ? routeWind(
            tracks,
            leg,
            line.wind,
            line.slope.neutral,
            {
              colors: chart.wind,
              neutral: chart.slope.neutral,
            },
            coloring,
            { line: line.slope, profile: chart.slope }
          )
        : undefined,
    [tracks, leg, line, chart, coloring]
  )
  return { lineColorAt: wind?.lineColorAt, profileWind: wind?.profileWind }
}

/**
 * How the forecast wind meets every point of the profile (the tracks' points laid one after the
 * other), whatever colours the line: the profile's tooltip says it in every mode as soon as there is
 * a forecast (docs/LEDGER_*.md WEB-281). Undefined without a leg.
 */
export function useForecastWinds(
  tracks: TrackDto[],
  leg: WeatherLegDto | undefined
): readonly (PointWind | undefined)[] | undefined {
  return useMemo(
    () => (leg ? pointRelativeWinds(tracks, leg.checkpoints).flat() : undefined),
    [tracks, leg]
  )
}
