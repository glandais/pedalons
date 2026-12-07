import { createGradientLineFeatures } from '@/components/map/mapUtils'
import type { PlannerMappable } from './planner'

/** `direct`: part of a straight line, drawn dashed, as in `legsGeojson`. */
export type GradeLineProperties = { color: string; direct: boolean }

/**
 * The route being drawn, cut where the colour of its grade changes (docs/LEDGER_*.md WEB-285): the
 * smoothed grade of the profile under the map, so both say the same thing at the same place.
 */
export function plannerGradeLine(
  { tracks, dashed }: Pick<PlannerMappable, 'tracks' | 'dashed'>,
  slopeColor: (grade: number | undefined) => string
): GeoJSON.FeatureCollection<GeoJSON.LineString, GradeLineProperties> {
  const { features } = createGradientLineFeatures(tracks, undefined, {
    slopeColor,
    dashedAt: (_, i) => dashed[i] ?? false,
  })
  return {
    type: 'FeatureCollection',
    features: features.map((f) => ({
      ...f,
      properties: { color: f.properties?.color, direct: f.properties?.dashed },
    })),
  }
}
