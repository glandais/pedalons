/**
 * Contour lines computed in the browser from the served elevation source (`ConfigDto.terrain`, the
 * one Terrain 3D and the hillshade read), by maplibre-contour: no contour tileset to host.
 */

export const CONTOUR_SOURCE_ID = 'contours-source'
export const CONTOUR_LINE_LAYER_ID = 'contours-line'
export const CONTOUR_LABEL_LAYER_ID = 'contours-label'
/** The vector-tile layer maplibre-contour writes the lines into. */
export const CONTOUR_SOURCE_LAYER = 'contours'

/**
 * Below this zoom a whole massif fits in a few pixels: the lines would be a grey wash. Above it, the
 * cost per screen stays about the same (as many tiles, each from a DEM tile one zoom up).
 */
export const CONTOUR_MIN_ZOOM = 7

/**
 * `[minor, major]` spacing in metres from each zoom: an entry holds until the next one. Major
 * lines (`level` 1) are drawn thicker and carry the altitude. Wide at low zoom so a map without the
 * hillshade still shows its relief, not a flat colour.
 */
export const CONTOUR_THRESHOLDS: Record<number, [number, number]> = {
  7: [500, 1000],
  8: [200, 1000],
  10: [100, 500],
  12: [50, 250],
  13: [20, 100],
  15: [10, 50],
}

type LayerRef = { id: string; type: string }

/**
 * The layer to insert the contours below: the first label of the basemap, so the place names stay
 * readable, and every layer added later (the traces) stays above them. Undefined: top of the stack.
 */
export function contourBeforeId(layers: readonly LayerRef[]): string | undefined {
  return layers.find(
    (l) => l.type === 'symbol' && l.id !== CONTOUR_LABEL_LAYER_ID && !l.id.startsWith('contours-')
  )?.id
}

type StyleLike = {
  glyphs?: string
  layers?: readonly { id: string; type: string; layout?: Record<string, unknown> }[]
}

/**
 * The font to label the major lines with, or null for no labels. A raster basemap has no `glyphs`
 * (`mapImageResolver.ts`), and each vector one ships its own fonts: borrow the font stack of one of
 * its labels rather than name one it may not serve.
 */
export function contourLabelFont(style: StyleLike | undefined): string[] | null {
  if (!style?.glyphs) return null
  for (const layer of style.layers ?? []) {
    if (layer.type !== 'symbol') continue
    const font = layer.layout?.['text-font']
    if (Array.isArray(font) && font.length > 0 && font.every((f) => typeof f === 'string')) {
      return font as string[]
    }
  }
  return null
}

/** The tile template, encoding and deepest zoom a raster-DEM TileJSON declares. */
export interface DemTiles {
  url: string
  encoding: 'terrarium' | 'mapbox'
  maxzoom: number
}

/**
 * Reads a TileJSON document: maplibre-contour wants the tile template, the TileJSON only names it.
 * `maxZoom` is the served one (`MapTerrainDto.maxZoom`), which wins over the document's.
 */
export function demTilesFrom(tileJson: unknown, maxZoom: number): DemTiles | null {
  if (!tileJson || typeof tileJson !== 'object') return null
  const doc = tileJson as { tiles?: unknown; encoding?: unknown; maxzoom?: unknown }
  const url = Array.isArray(doc.tiles) ? doc.tiles[0] : undefined
  if (typeof url !== 'string' || !url) return null
  // MapLibre's own default for a raster-dem source without `encoding`.
  const encoding = doc.encoding === 'terrarium' ? 'terrarium' : 'mapbox'
  const declared = typeof doc.maxzoom === 'number' ? doc.maxzoom : undefined
  return { url, encoding, maxzoom: Math.min(maxZoom, declared ?? maxZoom) }
}

/**
 * Brown lines on a light basemap, as on a paper map; pale ones over satellite imagery or a dark
 * variant, where brown would vanish. The map's tone, never the theme's (as for the traces).
 */
export function contourColors(darkBasemap: boolean) {
  return darkBasemap
    ? { line: 'rgba(240, 225, 200, 0.55)', text: 'rgb(240, 225, 200)', halo: 'rgba(0, 0, 0, 0.6)' }
    : { line: 'rgba(140, 95, 50, 0.6)', text: 'rgb(120, 80, 40)', halo: 'rgba(255, 255, 255, 0.8)' }
}
