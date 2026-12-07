// How the surface of the route being drawn is coloured (WEB-100 C1a), on the map and on the
// profile. Its four classes take the colours of the saved route's (`trackSurface.ts`, C1b), whose
// families are the business colour code's (docs/BRANDING.md §3.6, `TrackSurface`): a paved edge is
// asphalt's grey (ROAD's on a route's badge), an unpaved one the compacted orange (GRAVEL's), so the
// colour means the same thing while drawing, once saved and on the badge. What is not known is a
// paler grey than paved, and what is not on the network (a straight line, drawn dashed) a medium
// one. The greys depend on the background, so that paved is always the strong one and unknown the
// faint one: on a dark background a dark grey vanishes, so there paved is the light grey. The map
// passes the basemap's tone (a satellite view, a light basemap kept in dark mode), the profile and
// its legend the theme's, which is their strip's.
import { TrackSurface } from '@/api/dto'
import type { SurfaceClass, SurfaceStats } from '@/lib/planner'
import type { MapTonePalette } from '@/lib/mapColors.generated'

/** What the profile and the map colour by. */
export type PlannerColorBy = 'grade' | 'surface'

/** The classes of the legend, in its order. */
const SURFACE_CLASSES: SurfaceClass[] = ['paved', 'unpaved', 'unknown', 'offNetwork']

export const SURFACE_CLASS_LABEL_KEYS = {
  paved: 'planner.surface.paved',
  unpaved: 'planner.surface.unpaved',
  unknown: 'planner.surface.unknown',
  offNetwork: 'planner.surface.offNetwork',
} as const satisfies Record<SurfaceClass, string>

/** The classes the route has, in the legend's order: it only names what is drawn. */
export const presentSurfaceClasses = (stats: SurfaceStats) =>
  SURFACE_CLASSES.filter((c) => stats[c] > 0)

/** Drawn dashed on the map, so in the legend too: what is not known, and the straight lines. */
export const isDashedClass = (c: SurfaceClass) => c === 'unknown' || c === 'offNetwork'

/** The class of the saved route whose colour each class of the route being drawn takes. */
const CLASS: Record<SurfaceClass, TrackSurface> = {
  paved: TrackSurface.PAVED,
  unpaved: TrackSurface.GRAVEL,
  unknown: TrackSurface.UNKNOWN,
  offNetwork: TrackSurface.OFF_NETWORK,
}

/**
 * The colour of every class from a trace palette (ledger BRAND-12): the map's own tone for the line,
 * the theme's for the legend and the profile.
 */
export function plannerSurfaceColors(palette: MapTonePalette): Record<SurfaceClass, string> {
  return {
    paved: palette.surface[CLASS.paved],
    unpaved: palette.surface[CLASS.unpaved],
    unknown: palette.surface[CLASS.unknown],
    offNetwork: palette.surface[CLASS.offNetwork],
  }
}
