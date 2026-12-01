import { useMemo } from 'react'
import type { RelativeWind, TrackDto, WeatherLegDto } from '@/api/dto'
import type { ProfileWind } from '@/components/route/windBand'
import { pointRelativeWinds, windIntensity, type PointWind } from '@/lib/weatherOnRoute'
import { useMapPalette, useThemePalette, windAlignmentColor } from '@/lib/mapPalette'

type Winds = (PointWind | undefined)[][]

function colorOf(winds: Winds, colors: Record<RelativeWind, string>, neutral: string) {
  return (trackIndex: number, pointIndex: number) => {
    const wind = winds[trackIndex]?.[pointIndex]
    return wind ? windAlignmentColor(colors, windIntensity(wind)) : neutral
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
 * Pure, for a map drawing several legs at once (a trip's stages, ledger WEB-118), each on its own
 * route; a single route reads it through {@link useRouteWindColors}.
 */
export function windLineColorAt(
  tracks: Pick<TrackDto, 'line'>[],
  leg: WeatherLegDto,
  colors: Record<RelativeWind, string>,
  neutral: string
): (trackIndex: number, pointIndex: number) => string {
  return colorOf(pointRelativeWinds(tracks, leg.checkpoints), colors, neutral)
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
  profile: { colors: Record<RelativeWind, string>; neutral: string } = { colors, neutral }
): { lineColorAt: (trackIndex: number, pointIndex: number) => string; profileWind: ProfileWind } {
  const winds = pointRelativeWinds(tracks, leg.checkpoints)
  return {
    lineColorAt: colorOf(winds, colors, neutral),
    profileWind: {
      winds: winds.flat(),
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
export function useRouteWindColors(tracks: TrackDto[], leg: WeatherLegDto | undefined) {
  const line = useMapPalette()
  const chart = useThemePalette()
  const wind = useMemo(
    () =>
      leg
        ? routeWind(tracks, leg, line.wind, line.slope.neutral, {
            colors: chart.wind,
            neutral: chart.slope.neutral,
          })
        : undefined,
    [tracks, leg, line, chart]
  )
  return { lineColorAt: wind?.lineColorAt, profileWind: wind?.profileWind }
}
