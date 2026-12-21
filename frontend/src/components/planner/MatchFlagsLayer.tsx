import { useMemo } from 'react'
import { Source } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import type { MatchFlag } from '@/lib/plannerMatch'
import { useMapPalette } from '@/lib/mapPalette'
import { TraceLayers } from '../map/TraceLayers'
import { MATCH_FLAG_KINDS, matchFlagStyle } from './matchFlagStyle'

interface MatchFlagsLayerProps {
  flags: readonly MatchFlag[]
}

/**
 * The stretches the engine flagged after « Inverser le sens » or « Aller-retour » (docs/LEDGER_*.md
 * WEB-350), over the trace and under its direction arrows and anchors: each one with its own
 * geometry, in the palette of the basemap (`matchFlagStyle`), on the casing every trace has. Display
 * only; not part of what is saved. Render it inside the map, always: a layer added to the map late
 * goes on top of the stack whatever its place in the JSX, so the source and the layers stay mounted,
 * empty when nothing is flagged, to keep their place under the arrows.
 */
export function MatchFlagsLayer({ flags }: MatchFlagsLayerProps) {
  const palette = useMapPalette()
  const data = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(
    () => ({
      type: 'FeatureCollection',
      features: flags
        .filter((flag) => flag.line.length >= 2)
        .map((flag) => ({
          type: 'Feature' as const,
          properties: { kind: flag.kind },
          geometry: { type: 'LineString' as const, coordinates: flag.line },
        })),
    }),
    [flags]
  )
  const { color, dashed } = useMemo(() => {
    const byKind = MATCH_FLAG_KINDS.map((kind) => ({ kind, ...matchFlagStyle(palette, kind) }))
    const fallback = palette.roles.trackChanged
    return {
      color: [
        'match',
        ['get', 'kind'],
        ...byKind.flatMap(({ kind, color: c }) => [kind, c]),
        fallback,
      ] as unknown as ExpressionSpecification,
      dashed: [
        'match',
        ['get', 'kind'],
        byKind.filter((s) => s.dashed).map((s) => s.kind),
        true,
        false,
      ] as unknown as FilterSpecification,
    }
  }, [palette])
  return (
    <Source id="match-flags" type="geojson" data={data}>
      <TraceLayers id="match-flags-line" stroke="trackChanged" color={color} dashed={dashed} />
    </Source>
  )
}
