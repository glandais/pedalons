export const HILLSHADE_SOURCE_ID = 'terrain3d-hillshade'
export const TERRAIN_SOURCE_ID = 'terrain3d-elevation'
export const HILLSHADE_LAYER_ID = 'terrain3d-hillshade-layer'

import type { MapStyleDto } from '@/api/dto'

/**
 * The elevation source is served too (`ConfigDto.terrain`), for the same reason the basemaps are: it
 * is a third-party tile provider that was hard-coded here, and the mobile app — which now shades its
 * relief from the very same TileJSON — had none at all. A deployment that configures none serves
 * null, and both clients then drop the relief controls rather than reaching for a provider of their
 * own.
 */

/**
 * A basemap the switcher may offer.
 *
 * The list is **served** by `GET /api/config` (`MapStyleDto[]`); it is no longer compiled in. This
 * file used to hold a nine-entry table plus a `rasterStyle()` helper hand-building a MapLibre
 * wrapper around XYZ tile providers, and the mobile app held its own, different, copy. The server
 * now owns both — including the generated wrapper, which it serves on `/api/map/styles/{id}.json` —
 * so changing a tile provider is a restart rather than two releases.
 *
 * The id stays a plain string for the same reason: a union type would mean the server cannot add a
 * basemap without the web being rebuilt, which is exactly what this replaces.
 */
export type MapStyle = MapStyleDto
export type MapStyleId = string

/** Buckets the switcher renders as sections; label keys are `map.styles.group.<group>`. */
export type MapStyleGroup = 'vector' | 'satellite' | 'raster'

/** The groups this build knows how to name. Anything else is rendered under its raw value. */
const KNOWN_GROUPS: readonly string[] = ['vector', 'satellite', 'raster'] satisfies MapStyleGroup[]

export function isKnownGroup(group: string): group is MapStyleGroup {
  return KNOWN_GROUPS.includes(group)
}

/**
 * The basemap to render, given what the server serves and what the user picked.
 *
 * A remembered id that has since left the contract falls back to the first served basemap: better a
 * map than none. An id written before docs/LEDGER_*.md WEB-177 may carry a `:light` / `:dark`
 * suffix (the rendering used to be part of the pick): it is read as its basemap.
 */
export function resolveMapChoice(
  styles: readonly MapStyle[],
  selectedId: MapStyleId | null
): MapStyle | undefined {
  const baseId = selectedId?.split(':')[0]
  return styles.find((candidate) => candidate.id === baseId) ?? styles[0]
}

/**
 * Whether the basemap renders its dark counterpart: under a dark theme, when it has one, unless the
 * user asked for a light map (`lightInDark`). A light theme never renders a dark map.
 */
export function rendersDark(
  style: MapStyle | undefined,
  dark: boolean,
  lightInDark: boolean
): boolean {
  return dark && !lightInDark && !!style?.darkVariant
}

/**
 * The style document URL to load for a given colour scheme and interface language.
 *
 * A basemap with no dark counterpart is rendered as it is rather than hidden — a satellite view or a
 * scanned map has no night version, and dropping it from the map at dusk would be worse than
 * showing it.
 *
 * A basemap published per language (`labels`, cycling-style ≥ 1.1.0) is loaded in the interface's
 * language — « London / Londres » for a reader in French — and falls back on `url` / `darkVariant`
 * when it does not announce that language (docs/LEDGER_*.md WEB-306). The language is chosen here
 * rather than by the server: `/api/config` is start-up data cached under one key, and a language
 * changed during the session would otherwise keep the previous URL.
 */
export function styleUrlFor(style: MapStyle, dark: boolean, language?: string): string {
  const code = language ? labelLanguage(language) : undefined
  const labels = code ? style.labels?.find((entry) => entry.language === code) : undefined
  const light = labels?.url ?? style.url
  const night = style.darkVariant ? (labels?.darkVariant ?? style.darkVariant) : undefined
  return sameOriginIfApi(dark && night ? night : light)
}

/** `fr-FR` → `fr`: the basemaps name their documents by language only. */
export function labelLanguage(language: string): string {
  return language.split(/[-_]/)[0].toLowerCase()
}

/**
 * Whether the basemap as rendered is dark, for what is drawn over it: a satellite view at any hour,
 * or the dark counterpart `styleUrlFor` loads. A basemap without one stays light in dark mode, so
 * the colour scheme alone does not tell.
 */
export function isDarkBasemap(style: MapStyle | undefined, dark: boolean): boolean {
  if (!style) return dark
  return style.group === 'satellite' || (dark && !!style.darkVariant)
}

/**
 * The basemaps the server wraps itself are served as ABSOLUTE URLs on the tenant's `baseUrl`
 * (`MapStyleService.generatedStyleUrl`), because the mobile and device clients have no origin to
 * resolve a path against. The web client does, and must use it: an absolute URL bypasses the dev
 * proxy, so the browser fetches the style straight from the API host and it is refused as
 * cross-origin — the style silently fails to load and the map keeps the previous basemap.
 *
 * Third-party style URLs (IGN, cycling-style…) are left alone; they are meant to be cross-origin and
 * serve the CORS headers for it.
 */
function sameOriginIfApi(url: string): string {
  try {
    const parsed = new URL(url, 'http://localhost')
    return parsed.pathname.startsWith('/api/') ? parsed.pathname + parsed.search : url
  } catch {
    return url
  }
}

/** The served basemaps grouped for the switcher, in served order — the server does the sorting. */
export function groupStyles<T extends MapStyle>(
  styles: readonly T[]
): { group: string; styles: T[] }[] {
  const sections: { group: string; styles: T[] }[] = []
  for (const style of styles) {
    const last = sections.at(-1)
    if (last && last.group === style.group) last.styles.push(style)
    else sections.push({ group: style.group, styles: [style] })
  }
  return sections
}
