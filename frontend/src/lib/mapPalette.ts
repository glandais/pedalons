import { createContext, createElement, useContext, type ReactNode } from 'react'
import { RelativeWind } from '@/api/dto'
import { useMapStyle } from '@/hooks/useMapStyle'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { MAP_PALETTE, type MapTone, type MapTonePalette } from './mapColors.generated'
import { DIFFICULTY_EASY_AT } from './routeDifficulty'

/**
 * The tone of a basemap as rendered (`useMapStyle().darkBasemap`): a dark variant or a satellite is
 * `dark`, whatever the theme says (ledger BRAND-12).
 */
export function toneOf(darkBasemap: boolean): MapTone {
  return darkBasemap ? 'dark' : 'light'
}

/**
 * The colour of a slope, %: the one the « Difficulté » mode gives the same equivalent grade
 * (`difficultyColor`), flats and descents included — one colour code for both modes. A slope that is
 * not known (a point without an altitude) is the neutral colour.
 */
export function slopeColor(palette: MapTonePalette, grade: number | undefined): string {
  if (grade === undefined) return palette.slope.neutral
  return difficultyColor(palette, grade, DIFFICULTY_EASY_AT)
}

/**
 * The stroke of the n-th trace of a map with several: the palette's colours in order, then the same
 * colours dashed, then plain again, and so on, one loop out of two.
 */
export function multiTrackStroke(
  palette: MapTonePalette,
  index: number
): { color: string; dashed: boolean } {
  const n = palette.multiTrack.length
  const i = Math.max(0, Math.floor(index))
  return { color: palette.multiTrack[i % n], dashed: Math.floor(i / n) % 2 === 1 }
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

type Vec3 = [number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** `#rrggbb` to OKLab (Björn Ottosson's matrices). */
function hexToOklab(hex: string): Vec3 {
  const n = parseInt(hex.slice(1, 7), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => toLinear(c / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToHex([L, A, B]: Vec3): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return `#${rgb
    .map((c) =>
      Math.round(Math.max(0, Math.min(1, toGamma(c))) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

/** Two colours mixed in OKLab, where a step of the mix is a step the eye sees: `t` 0 is `from`. */
function mixOklab(from: string, to: string, t: number): string {
  if (t <= 0) return from
  if (t >= 1) return to
  const a = hexToOklab(from)
  const b = hexToOklab(to)
  return oklabToHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Vec3)
}

/** Steps of the wind's alignment the line is drawn in: one colour per step, so a stretch stays one feature. */
const WIND_ALIGNMENT_STEPS = 10

/**
 * The colour of a wind alignment (the dot product of the direction of travel and the direction the
 * wind blows towards, -1 in the face to 1 behind): the palette's `wind` set read as a ramp — `HEAD`
 * at -1, `CROSS` at 0, `TAIL` at 1 — mixed in OKLab between them, by tenths.
 */
export function windAlignmentColor(
  colors: Record<RelativeWind, string>,
  alignment: number
): string {
  const a =
    Math.round(Math.max(-1, Math.min(1, alignment)) * WIND_ALIGNMENT_STEPS) / WIND_ALIGNMENT_STEPS
  return a < 0
    ? mixOklab(colors[RelativeWind.CROSS], colors[RelativeWind.HEAD], -a)
    : mixOklab(colors[RelativeWind.CROSS], colors[RelativeWind.TAIL], a)
}

/** Steps of the equivalent grade the difficulty line is drawn in, %: one colour per step, so a stretch stays one feature. */
const DIFFICULTY_STEP = 0.5

/**
 * The colour of an equivalent grade, % (ledger WEB-247): the stops of the grade's palette, mixed in
 * OKLab between them by half percents. `slopeColor` reads the same ramp, so a flat road that rides
 * like 4 % into the wind wears the colour of a 4 % climb in the « Pente » mode. Below 0 the first
 * stop turns to the wind's `TAIL` colour, full at `easyAt` (a negative grade): the stretches that
 * ride easier than a flat road in a calm.
 */
export function difficultyColor(palette: MapTonePalette, grade: number, easyAt: number): string {
  const stops = palette.slope.stops
  if (grade < 0) {
    const t = Math.round(Math.min(1, grade / easyAt) * WIND_ALIGNMENT_STEPS) / WIND_ALIGNMENT_STEPS
    return mixOklab(stops[0].color, palette.wind[RelativeWind.TAIL], t)
  }
  const g = Math.round(grade / DIFFICULTY_STEP) * DIFFICULTY_STEP
  for (let k = 1; k < stops.length; k++) {
    if (g <= stops[k].grade) {
      const a = stops[k - 1]
      return mixOklab(a.color, stops[k].color, (g - a.grade) / (stops[k].grade - a.grade))
    }
  }
  return stops[stops.length - 1].color
}
