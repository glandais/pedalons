import type { MapStyleDto } from '@/api/dto'

/** How the relief is shaded over a basemap (BRAND-12): mirrors the server's `HillshadeMode`. */
export type HillshadeModeValue = 'FULL' | 'SHADOW' | 'NONE'

type LayerRef = { id: string; type: string }

/** Layer types the hillshade goes above: flat fills and rasters. Anything else is "drawing". */
const FLAT_TYPES = ['background', 'fill', 'raster', 'hillshade']

/**
 * The mode to apply: the dark counterpart's declared mode when the basemap is rendered dark and
 * declares one, else the basemap's. A missing `hillshade` reads FULL (an older bridge sends none).
 * Same rule as the mobile app (`config_provider.dart`).
 */
export function effectiveHillshadeMode(
  style: Pick<MapStyleDto, 'hillshade' | 'darkHillshade'> | undefined,
  renderDark: boolean
): HillshadeModeValue {
  if (renderDark && style?.darkHillshade) return style.darkHillshade
  return style?.hillshade ?? 'FULL'
}

/** FULL keeps the paint; SHADOW makes the light fully transparent so it does not veil the map. */
export function hillshadePaint(mode: HillshadeModeValue) {
  return {
    'hillshade-method': 'igor' as const,
    'hillshade-exaggeration': 0.4,
    'hillshade-highlight-color': mode === 'SHADOW' ? 'rgba(0,0,0,0)' : 'rgb(255, 255, 228)',
    'hillshade-shadow-color': 'rgb(114, 124, 131)',
  }
}

/**
 * The layer id to insert the hillshade just below, or undefined for the top of the stack.
 * The present anchor wins; else the first layer that is neither background, fill, raster nor
 * hillshade; `selfId` is ignored. Same rule as mobile `hillshadeBelowLayerId`.
 */
export function hillshadeBeforeId(
  layers: readonly LayerRef[],
  anchor: string | null | undefined,
  selfId: string
): string | undefined {
  const others = layers.filter((l) => l.id !== selfId)
  if (anchor && others.some((l) => l.id === anchor)) return anchor
  return others.find((l) => !FLAT_TYPES.includes(l.type))?.id
}
