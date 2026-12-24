// The surface along a saved track (WEB-100 C1b): the spans the API derives from OpenStreetMap
// after the save, turned into the colour of each profile and map segment and into the breakdown of
// the route sheet. The colours come from the trace palette (`mapPalette.ts`, docs/BRANDING.md §3.6,
// `TrackSurface`). The route being drawn takes its colours from the same palette
// (`plannerSurface.ts`), so it looks like the saved one. `suggestSurfaceType` (C1c) reads the same
// spans to offer a value for the route form's surface type, never to apply it.
//
// The asphalt is told by the traffic to expect where the API says it (WEB-403, API-337): what is
// drawn, named and added up is a `TrackClass`, a surface or, in place of PAVED, a level of traffic.
import { DASHED_SURFACES, type MapTonePalette } from './mapColors.generated'
import {
  SurfaceType,
  TrackSurface,
  TrackSurfaceState,
  TrackTraffic,
  type SurfaceSpanDto,
  type TrackDto,
} from '@/api/dto'

/** What a stretch is drawn as: its surface, or the level of traffic of an asphalt that has one. */
export type TrackClass = TrackSurface | TrackTraffic

/** The levels of traffic, from the quietest. */
const TRACK_TRAFFICS: TrackTraffic[] = [
  TrackTraffic.CALM,
  TrackTraffic.MODERATE,
  TrackTraffic.BUSY,
  TrackTraffic.HEAVY,
]

/** The classes, in the order of the legend. */
const TRACK_CLASSES: TrackClass[] = [
  ...TRACK_TRAFFICS,
  TrackSurface.PAVED,
  TrackSurface.PAVED_ROUGH,
  TrackSurface.GRAVEL,
  TrackSurface.DIRT,
  TrackSurface.PATH,
  TrackSurface.UNKNOWN,
  TrackSurface.OFF_NETWORK,
]

/** The name of each class, in the legend of the route sheet and the profile's tooltip. */
export const TRACK_CLASS_LABEL_KEYS = {
  CALM: 'routes.surface.traffic.CALM',
  MODERATE: 'routes.surface.traffic.MODERATE',
  BUSY: 'routes.surface.traffic.BUSY',
  HEAVY: 'routes.surface.traffic.HEAVY',
  PAVED: 'routes.surface.class.PAVED',
  PAVED_ROUGH: 'routes.surface.class.PAVED_ROUGH',
  GRAVEL: 'routes.surface.class.GRAVEL',
  DIRT: 'routes.surface.class.DIRT',
  PATH: 'routes.surface.class.PATH',
  UNKNOWN: 'routes.surface.class.UNKNOWN',
  OFF_NETWORK: 'routes.surface.class.OFF_NETWORK',
} as const satisfies Record<TrackClass, string>

/** The colour of every class, from the palette of the map's tone or of the theme's. */
export function trackClassColors(palette: MapTonePalette): Record<TrackClass, string> {
  return { ...palette.surface, ...palette.traffic }
}

/** The class says a level of traffic. */
export const isTraffic = (c: TrackClass): c is TrackTraffic =>
  (TRACK_TRAFFICS as TrackClass[]).includes(c)

/** Drawn dashed, on the map and in its legends: what is not asphalt, and what is not known. */
export const isDashedTrackClass = (c: TrackClass) =>
  (DASHED_SURFACES as readonly TrackClass[]).includes(c)

/** The class of a span; a level of a later release leaves the asphalt as it is. */
function classOf({ surface, traffic }: SurfaceSpanDto): TrackClass {
  return surface === TrackSurface.PAVED && traffic && isTraffic(traffic) ? traffic : surface
}

/**
 * The class at `m` metres (binary search: the spans are contiguous and sorted), UNKNOWN outside the
 * spans or without any. A boundary belongs to the span that starts there.
 */
export function classAtDistance(spans: SurfaceSpanDto[] | null | undefined, m: number): TrackClass {
  if (!spans || spans.length === 0) return TrackSurface.UNKNOWN
  let lo = 0
  let hi = spans.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const span = spans[mid]
    if (m < span.from) hi = mid - 1
    else if (m > span.to || (m === span.to && mid < spans.length - 1)) lo = mid + 1
    else return classOf(span)
  }
  return TrackSurface.UNKNOWN
}

function readySpans(track: TrackDto): SurfaceSpanDto[] | null {
  return track.surfaceState === TrackSurfaceState.READY && track.surfaces?.length
    ? track.surfaces
    : null
}

/** At least one track has its surface. */
export function hasSurfaces(tracks: TrackDto[]): boolean {
  return tracks.some((track) => readySpans(track) !== null)
}

/** No track has its surface yet, and at least one is being computed. */
export function surfacesPending(tracks: TrackDto[]): boolean {
  return (
    !hasSurfaces(tracks) && tracks.some((track) => track.surfaceState === TrackSurfaceState.PENDING)
  )
}

/**
 * The class of every point of the flattened tracks (the index of the profile and of the map): that
 * of the segment the point starts, read at its midpoint; the last point of a track repeats the
 * previous one. The measure restarts at 0 on every track. A track without its surface is UNKNOWN.
 * Null when no track has one.
 */
export function pointClasses(tracks: TrackDto[]): TrackClass[] | null {
  if (!hasSurfaces(tracks)) return null
  const result: TrackClass[] = []
  for (const track of tracks) {
    const spans = readySpans(track)
    const points = track.line.coordinates
    for (let i = 0; i < points.length; i++) {
      if (!spans) {
        result.push(TrackSurface.UNKNOWN)
      } else if (i === points.length - 1) {
        result.push(i > 0 ? result[result.length - 1] : classAtDistance(spans, points[i][3]))
      } else {
        result.push(classAtDistance(spans, (points[i][3] + points[i + 1][3]) / 2))
      }
    }
  }
  return result
}

/** A stretch of one track, in its M frame: the part of a route a climb covers. */
export interface SurfaceRange {
  trackIndex: number
  from: number
  to: number
}

/**
 * Length of each class over every track that has its surface, in legend order, empty classes
 * dropped. With a `range`, only that track and, on it, only what lies inside the range.
 */
export function surfaceShares(
  tracks: TrackDto[],
  range?: SurfaceRange
): { surface: TrackClass; length: number; share: number }[] {
  const lengths = new Map<TrackClass, number>()
  let total = 0
  tracks.forEach((track, index) => {
    if (range && index !== range.trackIndex) return
    for (const span of readySpans(track) ?? []) {
      const length = range
        ? Math.max(0, Math.min(span.to, range.to) - Math.max(span.from, range.from))
        : span.to - span.from
      if (length <= 0) continue
      const surface = classOf(span)
      lengths.set(surface, (lengths.get(surface) ?? 0) + length)
      total += length
    }
  })
  if (total === 0) return []
  return TRACK_CLASSES.filter((surface) => lengths.has(surface)).map((surface) => ({
    surface,
    length: lengths.get(surface)!,
    share: lengths.get(surface)! / total,
  }))
}

/** Above this share of the whole length unknown or off the network, no suggestion (WEB-100 C1c). */
export const SUGGEST_MAX_MISSING = 0.3
/** Above this share of paths (of the known length), MTB. */
export const SUGGEST_MTB_PATH = 0.3
/** Below this share of unpaved (of the known length), ROAD; up to SUGGEST_MIXED_MAX, MIXED; above, GRAVEL. */
export const SUGGEST_ROAD_BELOW = 0.05
export const SUGGEST_MIXED_MAX = 0.2

/**
 * The surface type a route's surface suggests (WEB-100 C1c), never applied by itself: the form
 * offers it. Read over every track: one whose surface is not READY counts as unknown for its whole
 * length (last M of its line). Null without any READY track, or when more than 30 % of the length
 * is unknown or off the network. On the known length: more than 30 % path -> MTB; else unpaved
 * (GRAVEL, DIRT, PATH; PAVED_ROUGH is paved) below 5 % -> ROAD, 5 to 20 % -> MIXED, above -> GRAVEL.
 */
export function suggestSurfaceType(tracks: TrackDto[]): SurfaceType | null {
  if (!hasSurfaces(tracks)) return null
  let total = 0
  let missing = 0
  let path = 0
  let unpaved = 0
  for (const track of tracks) {
    const spans = readySpans(track)
    if (!spans) {
      const length = track.line.coordinates.at(-1)?.[3] ?? 0
      total += length
      missing += length
      continue
    }
    for (const span of spans) {
      const length = span.to - span.from
      if (length <= 0) continue
      total += length
      switch (span.surface) {
        case TrackSurface.UNKNOWN:
        case TrackSurface.OFF_NETWORK:
          missing += length
          break
        case TrackSurface.PATH:
          path += length
          unpaved += length
          break
        case TrackSurface.GRAVEL:
        case TrackSurface.DIRT:
          unpaved += length
          break
        // PAVED, PAVED_ROUGH (and a later value): paved
      }
    }
  }
  if (total <= 0 || missing / total > SUGGEST_MAX_MISSING) return null
  const known = total - missing
  if (known <= 0) return null
  if (path / known > SUGGEST_MTB_PATH) return SurfaceType.MTB
  const share = unpaved / known
  if (share < SUGGEST_ROAD_BELOW) return SurfaceType.ROAD
  if (share <= SUGGEST_MIXED_MAX) return SurfaceType.MIXED
  return SurfaceType.GRAVEL
}
