import { createContext, createElement, useContext, type ReactNode } from 'react'
import { useMapStyle } from '@/hooks/useMapStyle'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { MAP_PALETTE, type MapTone, type MapTonePalette } from './mapColors.generated'

/**
 * The tone of a basemap as rendered (`useMapStyle().darkBasemap`): a dark variant or a satellite is
 * `dark`, whatever the theme says (ledger BRAND-12).
 */
export function toneOf(darkBasemap: boolean): MapTone {
  return darkBasemap ? 'dark' : 'light'
}

/**
 * The colour of a slope. Zero is the neutral colour (no grade known); otherwise the last stop whose
 * grade does not exceed the slope, a descent in a climb staying on the first stop.
 */
export function slopeColor(palette: MapTonePalette, grade: number): string {
  if (grade === 0) return palette.slope.neutral
  const g = Math.max(grade, 0)
  let color = palette.slope.stops[0].color
  for (const stop of palette.slope.stops) {
    if (stop.grade <= g) color = stop.color
    else break
  }
  return color
}

/**
 * The stroke of the n-th trace of a map with several: the palette's colours in order, then the same
 * colours again, dashed.
 */
export function multiTrackStroke(
  palette: MapTonePalette,
  index: number
): { color: string; dashed: boolean } {
  const n = palette.multiTrack.length
  const i = Math.max(0, Math.floor(index))
  return { color: palette.multiTrack[i % n], dashed: i >= n }
}

/** The tone a subtree of a map screen draws its traces with, when it is not the map's own. */
export const MapToneContext = createContext<MapTone | undefined>(undefined)

export function MapToneProvider({ tone, children }: { tone: MapTone; children?: ReactNode }) {
  return createElement(MapToneContext.Provider, { value: tone }, children)
}

/**
 * The trace palette of the basemap on screen: the tone a `MapToneProvider` sets, otherwise that of
 * the basemap `useMapStyle` resolves.
 */
export function useMapPalette(): MapTonePalette {
  const fromContext = useContext(MapToneContext)
  const { darkBasemap } = useMapStyle()
  return MAP_PALETTE[fromContext ?? toneOf(darkBasemap)]
}

/**
 * The palette by the tone of the **theme**, for a chart laid on the interface (the elevation profile)
 * rather than on a map.
 */
export function useThemePalette(): MapTonePalette {
  return MAP_PALETTE[useResolvedColorScheme()]
}
