// The one legend of the traces (docs/LEDGER_*.md WEB-282): what it says per colour mode, and where a
// value stands on its ramps. Pure, shared by the map's panel and the scale above the profile.
import type { TrackDto, WeatherAttributionDto } from '@/api/dto'
import type { MapTonePalette } from './mapColors.generated'
import { slopeColor, windAlignmentColor } from './mapPalette'
import type { SurfaceStats } from './planner'
import { DIFFICULTY_EASY_AT, difficultyOf } from './routeDifficulty'
import type { WindLegendSource } from './tripWeatherOnMap'
import { windIntensity, type PointWind } from './weatherOnRoute'

/** Whose speed the passages assume when it is the default, which only changes how that is said. */
export type WindLegendSubject = 'group' | 'stage' | 'trip' | 'track'

export interface WindLegendContent {
  mode: 'wind' | 'difficulty'
  /** A leg — a group's, a stage's —, or a trip's stages taken together (`combinedWindLegend`). */
  leg: WindLegendSource
  subject?: WindLegendSubject
  /** The forecast's credit, owed wherever its colours are. */
  attribution?: WeatherAttributionDto
  /** Part of the line has no known wind: it is drawn in the neutral colour, which needs its word. */
  unknownWind?: boolean
}

/** The lines of a retouch's map (docs/LEDGER_*.md WEB-284): only those drawn are named. */
export interface RetouchLegendContent {
  mode: 'retouch'
  /** A proposal is on the map. */
  kept: boolean
  /** The proposal has a new stretch: one that only stops earlier has none. */
  changed: boolean
  /** Other proposals are on the map, in the very stroke of the current track. */
  others: boolean
}

/** What a map's line is coloured by, with the data its legend quotes. */
export type TraceLegendContent =
  | { mode: 'grade' }
  | { mode: 'surface'; tracks: TrackDto[] }
  // The route being drawn, whose router only tells paved from unpaved (docs/LEDGER_*.md WEB-285)
  | { mode: 'surface'; planned: SurfaceStats }
  | WindLegendContent
  | RetouchLegendContent

/** The grades at both ends of the slope's ramp, %: nothing changes colour beyond them. */
export const SLOPE_RAMP = { min: DIFFICULTY_EASY_AT, max: 18 } as const
/** The grades written under the slope's ramp, between its ends. */
export const SLOPE_TICKS = [0, 4, 8, 12] as const

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

/** Where a grade, %, stands on the slope's ramp: 0 (easiest) to 1 (steepest). */
export function slopeRampPosition(grade: number): number {
  return clamp01((grade - SLOPE_RAMP.min) / (SLOPE_RAMP.max - SLOPE_RAMP.min))
}

/** Where a value of `windIntensity` stands on the wind's ramp: 0 in the back, 1 in the face. */
export function windRampPosition(intensity: number): number {
  return clamp01((1 - intensity) / 2)
}

/** The colours of a ramp, left to right, in the very steps the line is drawn in. */
export function rampColors(mode: 'grade' | 'difficulty' | 'wind', palette: MapTonePalette) {
  if (mode === 'wind') {
    return Array.from({ length: 21 }, (_, i) => windAlignmentColor(palette.wind, 1 - i / 10))
  }
  const steps = (SLOPE_RAMP.max - SLOPE_RAMP.min) * 2
  return Array.from({ length: steps + 1 }, (_, i) => slopeColor(palette, SLOPE_RAMP.min + i / 2))
}

/**
 * Where a point of the profile stands on the scale of a mode, from its smoothed grade (%) and its
 * forecast wind; undefined where what the mode reads is not known.
 */
export function scalePosition(
  mode: 'grade' | 'difficulty' | 'wind',
  grade: number | undefined,
  wind: PointWind | undefined
): number | undefined {
  if (mode === 'wind') return wind && windRampPosition(windIntensity(wind))
  if (grade === undefined) return undefined
  if (mode === 'grade') return slopeRampPosition(grade)
  return wind && slopeRampPosition(difficultyOf(grade / 100, wind))
}
