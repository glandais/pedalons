import { distance } from '@/components/map/mapUtils'
import { plannerTransport } from '@/lib/plannerTransport'
import KDBush from 'kdbush'
import { around } from 'geokdbush'
import {
  RouterEngine,
  RouterProfile,
  type GpxImportTrack,
  type UnpavedSpan,
  type WaypointDto,
} from '@/api/dto'
import { decode1, decode2 } from '@/lib/polyline'
import { tRegister, type TranslationKey } from '@/lib/i18nUtils'
import type { MappableRoute } from '@/components/route/RouteMapView'

export interface Point {
  lng: number
  lat: number
}

/**
 * The relief of a straight edge, as the elevation service read it (FAST, like a routed leg): the
 * densified line from one end to the other, its elevations and its climb. Display data only: it is
 * never part of the route's geometry, nor of the saved state.
 */
export interface DirectProfile {
  /** {@link edgeKey} of the edge it was read for: a profile whose edge changed no longer matches. */
  key: string
  /** [lng, lat] of every sample, the two ends included. */
  lngLat: number[][]
  /** Elevation (m) of every sample. */
  ele: number[]
  /** Climb (m) of the edge, dead-band like a routed leg's. */
  ascend: number
}

/**
 * The router's own geometry of a routed leg (docs/LEDGER_*.md API-149, phase C): the saved track is
 * derived from it rather than from the simplified points the planner shows. Carried opaquely to the
 * planner state, never decoded, never displayed, never edited: a gesture that changes the leg
 * without asking the router again drops it (a dropped shape only costs precision, a wrong one would
 * corrupt the saved track).
 */
export interface LegShape {
  /** Where the leg started when the router drew it (its start junction, snapped). */
  from: Point
  /** Where the leg ended (its arrival point). */
  to: Point
  /** `RouterResponse.shape`, as the router answered it. */
  shape: string
}

export interface RoutePoint {
  id: string
  idx: number
  lng: number
  lat: number
  ele?: number
  manual: boolean
  /** Comes from a loaded track (file, existing route), not from the router or a gesture. */
  imported: boolean
  /**
   * The edge `points[i-1] -> points[i]` is a straight line (requested mode, not "no router call").
   * Carried by the arrival point, like the leg data of the profile; always false on the first point.
   * A straight leg has no inner point: it is exactly one edge.
   */
  direct: boolean
  /**
   * Climb (m) of the routed leg arriving at this point, as /api/router measured it. Absent: this
   * point does not end a routed leg. Carried by the leg's last point, like `direct`.
   */
  legAscend?: number
  /**
   * Raw geometry of the routed leg arriving at this point, written with `legAscend` by every
   * operation that writes it (set when the router answered with one, cleared otherwise). Read only
   * by the planner state, through {@link pieceShape}.
   */
  legShape?: LegShape
  /**
   * Relief of the straight edge arriving at this point, once the elevation service answered. Carried
   * by the arrival point like `direct`; ignored (stale) as soon as its `key` is not the edge's.
   */
  directProfile?: DirectProfile
  /**
   * Share (0..1, by length) of the edge `points[i-1] -> points[i]` that is unpaved, as the router's
   * own maneuvers said (WEB-100 C1a). Carried by the arrival point like `direct`. Absent: unknown
   * (a loaded track, a router that gave no surface, a hop under 5 m); meaningless on a straight
   * edge, which is off the network. A fraction and not a flag, so that simplifying the route (which
   * merges the edges between two kept points into one) never makes a run of unpaved edges vanish:
   * the merged edge keeps the length-weighted share.
   */
  unpaved?: number
  /**
   * Cumulative climb (m) of the loaded track from its start to this point, scaled to the track's
   * reference D+. Imported points only.
   */
  importAscend?: number
  /** Index of the loaded track this point comes from, in the editor's `sources` (imported points only). */
  sourceId?: number
  /** Index of this point in that source track: lets a deletion give back the file between two of its points. */
  sourceIdx?: number
  rdpDistance?: number
  zoom: number
}

export interface Route {
  points: RoutePoint[]
  dist: number
  ascend: number
  index: KDBush
}

/**
 * What the router is asked: the profile and, for the bicycle ones, the two tuning knobs (0..1).
 * An absent knob means « the profile's value » and is not sent, so the call stays what it was
 * before the knobs existed.
 */
export interface RouterSettings {
  profile: RouterProfile
  /** 0 avoids hills, 1 ignores them. */
  useHills?: number
  /** 0 prefers cycleways and paths, 1 roads. */
  useRoads?: number
  /** Only ever PEDALONS: absent means the server's default (Stadia), so the call stays what it was. */
  engine?: RouterEngine
  /** With PEDALONS only: main roads cost more, without being forbidden. Sent only when true. */
  avoidMainRoads?: boolean
}

export function definedSettings(settings: RouterSettings): RouterSettings {
  const { profile, useHills, useRoads, engine, avoidMainRoads } = settings
  return {
    profile,
    ...(engine === RouterEngine.PEDALONS && { engine }),
    ...(engine === RouterEngine.PEDALONS && avoidMainRoads === true && { avoidMainRoads }),
    ...(useHills !== undefined && { useHills }),
    ...(useRoads !== undefined && { useRoads }),
  }
}

let pointIdCounter = 0

/**
 * A loaded track kept whole, beside the simplified route: what the editor gives back when the
 * portion of the file between two of its points is restored, and what the planner state saves.
 */
export interface PlannerSource {
  /** [lng, lat, ele?] of the loaded track, unsimplified. */
  coords: number[][]
  /** Raw cumulative climb (m) per point: the sum of the positive steps between points that have an elevation. */
  cumul: number[]
  /** Factor that scales the raw climb onto the stored D+ of the route (1 without reference). */
  ascendScale: number
  /**
   * `cumul` is the server's dead-band climb of the imported file (and `ascendScale` is 1), not a
   * raw sum: the saved state carries it as `climb`, trimmed to the range in use.
   */
  serverClimb?: boolean
  /**
   * `GpxImportTrack.shape`: the raw track of the file, as the server sanitized it, for the whole of
   * `coords` (docs/LEDGER_*.md API-149, phase C). Opaque, never edited; the planner state sends it
   * only with the source untrimmed, so that it still stands for the source's whole line.
   */
  shape?: string
  /**
   * A proposal of the team route generator, not a file (docs/LEDGER_*.md WEB-179): the planner
   * state says so, and its imported pieces then count as a drawing in the planner quota.
   */
  generated?: true
  /**
   * Indices k of `coords` whose arriving edge (`coords[k - 1] -> coords[k]`) is a straight line
   * drawn on purpose, in a source made by a reversal (WEB-350): the file must never be given back
   * across one ({@link spansStraightLine}). Absent on a file.
   */
  straightAt?: number[]
}

/** The source has a straight line among the edges between its points `from` and `to` (WEB-350). */
export function spansStraightLine(source: PlannerSource, from: number, to: number): boolean {
  return source.straightAt?.some((k) => k > from && k <= to) === true
}

/**
 * Cumulative climb of the whole loaded track, computed before any simplification (which drops
 * vertices and their climb). Points without elevation are skipped: they carry the running total.
 */
export function cumulativeClimb(coords: number[][]): number[] {
  const cumul: number[] = new Array(coords.length)
  let total = 0
  let previous: number | undefined
  for (let i = 0; i < coords.length; i++) {
    const ele = coords[i][2]
    if (ele !== undefined && ele !== null) {
      if (previous !== undefined && ele > previous) total += ele - previous
      previous = ele
    }
    cumul[i] = total
  }
  return cumul
}

/** A loaded track as a source; its climb is scaled to the reference D+ of the stored route when known. */
export function sourceOf(coords: number[][], referenceAscend?: number): PlannerSource {
  const cumul = cumulativeClimb(coords)
  const total = cumul.length > 0 ? cumul[cumul.length - 1] : 0
  const ascendScale =
    referenceAscend !== undefined && referenceAscend > 0 && total > 0 ? referenceAscend / total : 1
  return { coords, cumul, ascendScale }
}

/**
 * A track of an imported GPX file (POST /api/router/import-gpx) as a source: its climb is the
 * server's, per point, so the D+ of the route is the file's reported one.
 */
export function sourceFromImport(track: GpxImportTrack): PlannerSource {
  const lngLat = decode2(track.line)
  if (lngLat.length < 2) throw new Error('imported track under two points')
  let coords: number[][] = lngLat
  if (track.ele !== undefined) {
    const ele = decode1(track.ele)
    if (ele.length !== lngLat.length) throw new Error('imported track elevations')
    coords = lngLat.map((c, i) => [c[0], c[1], ele[i]])
  }
  if (track.climb !== undefined && track.ele !== undefined) {
    const cumul = decode1(track.climb)
    if (cumul.length !== coords.length) throw new Error('imported track climb')
    return { coords, cumul, ascendScale: 1, serverClimb: true, ...shapeOf(track) }
  }
  return { ...sourceOf(coords), ...shapeOf(track) }
}

export const shapeOf = (x: { shape?: string }) => (x.shape !== undefined ? { shape: x.shape } : {})

/**
 * The route of imported sources, side by side: the points of each carry their provenance (source
 * `firstId + k`, index in it) and the climb of the file; the ends of every track are control points
 * and a track starts from the end of the previous one by a straight line.
 */
export function routeFromSources(sources: PlannerSource[], firstId: number): Route {
  const points: RoutePoint[] = []
  sources.forEach((source, k) => {
    const start = points.length
    source.coords.forEach((c, i) => {
      const p = createPoint(c[0], c[1], c[2], true)
      p.sourceId = firstId + k
      p.sourceIdx = i
      p.importAscend = source.cumul[i] * source.ascendScale
      points.push(p)
    })
    points[start].manual = true
    points[points.length - 1].manual = true
    if (k > 0) points[start].direct = true
  })
  return computeRoute(points)
}

/**
 * Adds imported tracks (`imported`, made by {@link routeFromSources}) at the end of `route`. The
 * last point is joined to the first imported one the way the current mode says: a straight line,
 * or a routed leg (one request) unless the two are under 5 m apart (none). Nothing of the route
 * is touched before the router answered: a failure leaves it intact.
 */
export async function appendImport(
  route: Route,
  imported: Route,
  settings: RouterSettings,
  straight: boolean,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Route> {
  signal?.throwIfAborted()
  if (route.points.length === 0) return imported
  const last = route.points[route.points.length - 1]
  const first = imported.points[0]
  const leg = await router(last, first, settings, straight, signal, teamSlug)
  const routed = isRouted(last, first, straight)
  last.manual = true
  // The router's own last point stands for the first imported one, which stays where the file has it.
  const interior = leg.points.slice(0, -1)
  if (routed && leg.points.length > 0) {
    last.lng = leg.points[0].lng
    last.lat = leg.points[0].lat
    last.ele ??= leg.points[0].ele
  }
  first.direct = straight
  first.legAscend = leg.ascend ?? (straight ? undefined : 0)
  first.legShape = legShapeOf(leg, last, first)
  // The edge into it is the leg's last one (its own last point stands for it)
  first.unpaved = leg.points.at(-1)?.unpaved
  first.manual = true
  const points = [...route.points, ...interior, ...imported.points]
  return computeRoute(points, { start: last, end: first })
}

// The only place where points become `imported` from a file or an existing route (restoring a saved
// planner state and giving a source span back do too). The re-fit of a track onto the road network
// (B2, D1) will go through createPoints(…, true) as well.
export function createRoute(coords: number[][], referenceAscend?: number, sourceId = 0): Route {
  const points = createPoints(coords, true)
  const source = sourceOf(coords, referenceAscend)
  points.forEach((p, i) => {
    p.sourceId = sourceId
    p.sourceIdx = i
    p.importAscend = source.cumul[i] * source.ascendScale
  })
  return computeRoute(points)
}

/** A gesture refused before any request: the route is left as it was; `messageKey` is shown. */
export class PlannerRefusedError extends Error {
  constructor(readonly messageKey: TranslationKey) {
    super(messageKey)
  }
}

const CUT_NEEDS_ZOOM_KEY = tRegister('planner.error.cutNeedsZoom')

/** The anchors enclosing a gesture; undefined where the route has nothing on that side. */
export interface Bounds {
  start?: RoutePoint
  end?: RoutePoint
}

function findBounds(
  route: Route,
  before: number,
  after: number,
  isBound: (p: RoutePoint) => boolean
): Bounds {
  const points = route.points
  const last = points.length - 1
  let start: RoutePoint | undefined
  if (before >= 0 && last >= 0) {
    start = points[0]
    for (let i = Math.min(before, last); i >= 0; i--) {
      if (isBound(points[i])) {
        start = points[i]
        break
      }
    }
  }
  let end: RoutePoint | undefined
  if (after <= last && last >= 0) {
    end = points[last]
    for (let i = Math.max(after, 0); i <= last; i++) {
      if (isBound(points[i])) {
        end = points[i]
        break
      }
    }
  }
  return { start, end }
}

/**
 * Leg bounds: the first point that is manual or imported, searched backward from `before` and
 * forward from `after` (both inclusive). Zoom-independent.
 */
export function legBounds(route: Route, before: number, after: number): Bounds {
  return findBounds(route, before, after, (p) => p.manual || p.imported)
}

/**
 * Span bounds: the first point that is manual, or imported and visible at `zoom`
 * (`p.zoom <= zoom`, as the layer filter), searched the same way. Routed points never bound a span.
 */
export function spanBounds(route: Route, before: number, after: number, zoom: number): Bounds {
  return findBounds(route, before, after, (p) => p.manual || (p.imported && p.zoom <= zoom))
}

const NEAREST_VERTICES = 6

/** The route segment nearest to `p`: its start index and the projection of `p` on it. */
export function nearestSegment(route: Route, p: Point): { index: number; point: Point } | null {
  const points = route.points
  if (points.length < 2) return null
  // The nearest vertex is not always on the nearest segment (a long straight leg, a route coming
  // back near itself): test the segments next to several close vertices.
  const nearest = around(route.index, p.lng, p.lat, NEAREST_VERTICES)
  if (nearest.length === 0) return null
  const tried = new Set<number>()
  let best: { index: number; point: Point; distance: number } | null = null
  for (const k of nearest) {
    for (const index of [k - 1, k]) {
      if (tried.has(index) || index < 0 || index + 1 >= points.length) continue
      tried.add(index)
      const projection = projectOnSegment(points[index], points[index + 1], p)
      if (!best || projection.distance < best.distance) best = { index, ...projection }
    }
  }
  return best && { index: best.index, point: best.point }
}

function getDist(points: RoutePoint[]): number {
  let dist = 0
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i - 1]
    const p2 = points[i]
    dist = dist + distance(p1.lng, p1.lat, p2.lng, p2.lat)
  }
  return dist
}

/**
 * Elevation of every point, the missing ones filled by linear interpolation along the distance
 * between the neighbours that have one (the nearest known one at the ends). All undefined when no
 * point has an elevation.
 */
export function fillElevations(points: RoutePoint[]): (number | undefined)[] {
  const n = points.length
  const cum = cumulativeDistances(points)
  const known: number[] = []
  for (let i = 0; i < n; i++) if (typeof points[i].ele === 'number') known.push(i)
  if (known.length === 0) return points.map(() => undefined)
  const result: (number | undefined)[] = new Array(n)
  let k = 0
  for (let i = 0; i < n; i++) {
    const ele = points[i].ele
    if (typeof ele === 'number') {
      result[i] = ele
      continue
    }
    while (k + 1 < known.length && known[k + 1] < i) k++
    const prev = known[k] < i ? known[k] : undefined
    const next = known.find((j) => j > i)
    if (prev === undefined) result[i] = points[next!].ele
    else if (next === undefined) result[i] = points[prev].ele
    else {
      const span = cum[next] - cum[prev]
      const t = span > 0 ? (cum[i] - cum[prev]) / span : 0
      result[i] = points[prev].ele! + t * (points[next].ele! - points[prev].ele!)
    }
  }
  return result
}

export function cumulativeDistances(points: readonly RoutePoint[]): number[] {
  const cum: number[] = new Array(points.length)
  let dist = 0
  for (let i = 0; i < points.length; i++) {
    if (i > 0) {
      const p1 = points[i - 1]
      const p2 = points[i]
      dist += distance(p1.lng, p1.lat, p2.lng, p2.lat)
    }
    cum[i] = dist
  }
  return cum
}

/** What an edge of a route is made of. */
export type EdgeMode = 'DIRECT' | 'ROUTED' | 'IMPORTED'

/**
 * What the edge `points[i-1] -> points[i]` is. Exported for the planner state and the D+.
 *
 * <p>Relies on an invariant of the planner: a point carrying `legAscend` ends a routed leg (`add`,
 * `insert` and `remove` write it after the router answered; a hop under 5 m writes 0), and an
 * imported point never carries one otherwise. Without that condition, a routed leg whose interior
 * Douglas-Peucker dropped entirely, between two imported points, would be taken for the portion of
 * the file it replaced.
 */
export function edgeMode(points: RoutePoint[], i: number): EdgeMode {
  const p = points[i]
  const q = points[i - 1]
  if (p.direct) return 'DIRECT'
  if (p.legAscend !== undefined) return 'ROUTED' // closes a routed leg (or a hop: legAscend 0)
  if (
    q &&
    p.imported &&
    q.imported &&
    p.sourceId !== undefined &&
    p.sourceId === q.sourceId &&
    p.sourceIdx !== undefined &&
    q.sourceIdx !== undefined &&
    p.sourceIdx > q.sourceIdx
  ) {
    return 'IMPORTED'
  }
  return 'ROUTED'
}

/**
 * What an edge is, for the surface display (WEB-100 C1a): `offNetwork` is a straight line, `unknown`
 * a loaded track or a routed edge the router said nothing about.
 */
export type SurfaceClass = 'paved' | 'unpaved' | 'unknown' | 'offNetwork'

/**
 * An edge counts as unpaved as soon as any part of it is (what is saved, drawn and counted): like the
 * router's `rough`, the display errs towards over-reporting, so a short unpaved run inside a merged
 * edge never shows as paved.
 */
export const isUnpavedShare = (share: number) => share > 0

/** The surface class of the edge `points[i-1] -> points[i]`. */
export function edgeSurface(points: RoutePoint[], i: number): SurfaceClass {
  const p = points[i]
  if (p.direct) return 'offNetwork'
  if (edgeMode(points, i) === 'IMPORTED' || p.unpaved === undefined) return 'unknown'
  return isUnpavedShare(p.unpaved) ? 'unpaved' : 'paved'
}

/** Length (m) of the route by surface class; `total` is their sum. */
export type SurfaceStats = Record<SurfaceClass, number> & { total: number }

export function surfaceStats(route: Route): SurfaceStats {
  const stats: SurfaceStats = { paved: 0, unpaved: 0, unknown: 0, offNetwork: 0, total: 0 }
  const points = route.points
  for (let i = 1; i < points.length; i++) {
    const d = distance(points[i - 1].lng, points[i - 1].lat, points[i].lng, points[i].lat)
    stats[edgeSurface(points, i)] += d
    stats.total += d
  }
  return stats
}

/**
 * Puts the router's unpaved runs (edge indices of its line, half-open) on `points`, the points of
 * that line: each point carries the share of the edge that arrives at it. The first point has no
 * arriving edge in the line: it takes its successor's, so the few metres of snapping before a leg
 * are not a gap in the surface.
 */
function applyUnpaved(points: RoutePoint[], spans: UnpavedSpan[]) {
  const edges = Math.max(0, points.length - 1)
  const flags = new Array<number>(edges).fill(0)
  for (const { from, to } of spans) {
    for (let e = Math.max(0, from); e < Math.min(edges, to); e++) flags[e] = 1
  }
  for (let e = 0; e < edges; e++) points[e + 1].unpaved = flags[e]
  if (edges > 0) points[0].unpaved = flags[0]
}

/**
 * After a simplification, `kept` (a subsequence of `input`, in order) holds the edges between two
 * consecutive kept points as one: the arrival point gets the length-weighted share of unpaved of the
 * edges it replaced, so a run is never lost because a point inside it was dropped. Unknown as soon
 * as one replaced edge is (or is a straight line). Edges of no length weigh nothing: the router's
 * duplicates of a point do not turn a known surface into an unknown one.
 */
function foldUnpaved(input: RoutePoint[], kept: RoutePoint[]) {
  if (kept.length < 2) return
  let prev = input.indexOf(kept[0])
  if (prev < 0) return
  let j = prev
  for (let k = 1; k < kept.length; k++) {
    while (j < input.length && input[j] !== kept[k]) j++
    if (j >= input.length) return
    if (j - prev > 1) {
      let total = 0
      let unpaved = 0
      let unknown = false
      for (let e = prev + 1; e <= j; e++) {
        const a = input[e - 1]
        const b = input[e]
        const len = distance(a.lng, a.lat, b.lng, b.lat)
        if (len === 0) continue
        if (b.direct || b.unpaved === undefined) unknown = true
        else unpaved += b.unpaved * len
        total += len
      }
      if (total === 0) kept[k].unpaved = input[j].unpaved
      else kept[k].unpaved = unknown ? undefined : unpaved / total
    }
    prev = j
  }
}

/**
 * D+ of a route, edge by edge (the first point never counts). The arrival point of an edge says
 * where its climb comes from: a straight line is the climb the elevation service measured for it
 * (`directProfile`, same dead-band as a routed leg) and, until it answered or if it failed, the net
 * climb between its filled elevations; a
 * routed leg is the router's own figure, counted once at its end; two consecutive points of a
 * loaded track are the difference of their cumulative climb. The interior of a routed leg counts 0.
 */
export function routeAscend(points: RoutePoint[]): number {
  const eleF = fillElevations(points)
  let ascend = 0
  for (let i = 1; i < points.length; i++) ascend += edgeAscend(points, eleF, i)
  return ascend
}

/** The climb (m) {@link routeAscend} counts for the edge `points[i-1] -> points[i]`. */
function edgeAscend(points: RoutePoint[], eleF: (number | undefined)[], i: number): number {
  const p = points[i]
  const q = points[i - 1]
  const mode = edgeMode(points, i)
  if (mode === 'DIRECT') {
    if (p.directProfile && p.directProfile.key === edgeKey(q, p)) return p.directProfile.ascend
    const a = eleF[i]
    const b = eleF[i - 1]
    return a !== undefined && b !== undefined ? Math.max(0, a - b) : 0
  }
  if (mode === 'ROUTED') return p.legAscend ?? 0
  if (p.importAscend !== undefined && q.importAscend !== undefined) {
    return Math.max(0, p.importAscend - q.importAscend)
  }
  return 0
}

/** Identity of a straight edge: its two ends rounded to 1e-6 degrees (0.11 m). */
export function edgeKey(from: Point, to: Point): string {
  const r = (v: number) => v.toFixed(6)
  return `${r(from.lng)},${r(from.lat)}>${r(to.lng)},${r(to.lat)}`
}

/** The profile of the straight edge `points[i-1] -> points[i]`, when it is still the one that was read. */
function validProfile(points: RoutePoint[], i: number): DirectProfile | undefined {
  const p = points[i]
  if (i < 1 || !p.direct || !p.directProfile) return undefined
  return p.directProfile.key === edgeKey(points[i - 1], p) ? p.directProfile : undefined
}

/**
 * The route with the relief of its straight edges that `lookup` knows (by {@link edgeKey}) put on
 * their arrival points, and the ends of those edges given an elevation when they have none. A new
 * `Route` made of copies of the points that change (the others are shared), through `finishRoute`
 * and never `computeRoute`: same points, same `id` and `idx`, no simplification. The very same
 * object when nothing changes.
 */
export function withDirectProfiles(
  route: Route,
  lookup: (key: string) => DirectProfile | undefined
): Route {
  const points = route.points
  const out = points.slice()
  const own = (i: number): RoutePoint =>
    out[i] === points[i] ? (out[i] = { ...points[i] }) : out[i]
  let changed = false
  for (let i = 1; i < points.length; i++) {
    if (!points[i].direct) continue
    const profile = lookup(edgeKey(points[i - 1], points[i]))
    if (!profile) continue
    const n = profile.ele.length
    if (n < 2 || profile.lngLat.length !== n) continue
    const needsProfile = out[i].directProfile !== profile
    const needsStart = out[i - 1].ele === undefined
    const needsEnd = out[i].ele === undefined
    if (!needsProfile && !needsStart && !needsEnd) continue
    changed = true
    if (needsProfile) own(i).directProfile = profile
    if (needsStart) own(i - 1).ele = profile.ele[0]
    if (needsEnd) own(i).ele = profile.ele[n - 1]
  }
  return changed ? finishRoute(out) : route
}

/** A straight edge whose relief is still to read. */
export interface StraightEdge {
  key: string
  from: Point
  to: Point
  /** Length in metres. */
  meters: number
}

/** Under this length a straight edge has no relief worth a request. */
export const MIN_PROFILE_METERS = 10
/** Over this length the server refuses the edge (GpxLimits.MAX_STRAIGHT_LINE_METERS). */
export const MAX_PROFILE_METERS = 100_000

/** The straight edges of 10 m to 100 km that have no valid profile yet. */
export function straightEdgesMissingProfile(route: Route): StraightEdge[] {
  const points = route.points
  const edges: StraightEdge[] = []
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    if (!p.direct || validProfile(points, i)) continue
    const q = points[i - 1]
    const meters = distance(q.lng, q.lat, p.lng, p.lat)
    if (meters < MIN_PROFILE_METERS || meters > MAX_PROFILE_METERS) continue
    edges.push({
      key: edgeKey(q, p),
      from: { lng: q.lng, lat: q.lat },
      to: { lng: p.lng, lat: p.lat },
      meters,
    })
  }
  return edges
}

/**
 * The elevation profile of a route being drawn, in the shape ElevationChart reads, plus what the
 * planner needs to follow it. The profile has one entry per point of `route.points`, and under a
 * straight edge whose relief was read, the samples of that relief between the two ends.
 */
export type PlannerMappable = MappableRoute & {
  /** [lng, lat] of every entry of the profile. */
  positions: Point[]
  /** Index in `route.points` of every entry: itself for a point, the edge's arrival for a sample. */
  routeIndex: number[]
  /** Index in the profile of every point of `route.points`. */
  profileIndexOfRoute: number[]
  /** Whether the segment starting at this entry is a straight line (drawn dashed). */
  dashed: boolean[]
  /** Surface class of the segment starting at this entry (the last entry repeats the one before). */
  surface: SurfaceClass[]
}

export function plannerRouteToMappable(
  route: Route,
  waypoints: WaypointDto[] = []
): PlannerMappable | null {
  const points = route.points
  if (points.length < 2) return null
  // The ends of an edge whose relief is known take its elevations, so a route of straight lines
  // only has a profile as soon as one was read.
  const ends = points.map((p) => ({ ...p }))
  for (let i = 1; i < points.length; i++) {
    const profile = validProfile(points, i)
    if (!profile) continue
    ends[i - 1].ele ??= profile.ele[0]
    ends[i].ele ??= profile.ele[profile.ele.length - 1]
  }
  const eleF = fillElevations(ends)
  if (eleF.every((e) => e === undefined)) return null
  const cum = cumulativeDistances(points)
  const coordinates: number[][] = []
  const positions: Point[] = []
  const routeIndex: number[] = []
  const profileIndexOfRoute: number[] = []
  const dashed: boolean[] = []
  for (let i = 0; i < points.length; i++) {
    const profile = validProfile(points, i)
    if (profile && profile.lngLat.length > 2) {
      // Samples: the distance along the sampled line, scaled onto the edge so the profile stays
      // monotonic and ends exactly on the next point
      const line = profile.lngLat
      const along: number[] = [0]
      for (let k = 1; k < line.length; k++) {
        along.push(along[k - 1] + distance(line[k - 1][0], line[k - 1][1], line[k][0], line[k][1]))
      }
      const total = along[along.length - 1]
      const edge = cum[i] - cum[i - 1]
      for (let k = 1; k < line.length - 1; k++) {
        const x = total > 0 ? (along[k] / total) * edge : (k / (line.length - 1)) * edge
        coordinates.push([line[k][0], line[k][1], profile.ele[k], cum[i - 1] + x])
        positions.push({ lng: line[k][0], lat: line[k][1] })
        routeIndex.push(i)
        dashed.push(true)
      }
    }
    profileIndexOfRoute.push(coordinates.length)
    coordinates.push([points[i].lng, points[i].lat, eleF[i] as number, cum[i]])
    positions.push({ lng: points[i].lng, lat: points[i].lat })
    routeIndex.push(i)
    dashed.push(!!points[i + 1]?.direct)
  }
  // The segment from entry k to entry k + 1 is the edge arriving at the point of entry k + 1
  const surface: SurfaceClass[] = routeIndex.map((_, k) =>
    edgeSurface(points, routeIndex[Math.min(k + 1, routeIndex.length - 1)])
  )
  return {
    distance: route.dist,
    waypoints,
    tracks: [{ line: { type: 'LineString', coordinates }, climbs: [] }],
    positions,
    routeIndex,
    profileIndexOfRoute,
    dashed,
    surface,
  } as PlannerMappable
}

const EARTH_RADIUS = 6371008.8
const MIN_ANCHOR_ZOOM = 0
const MAX_ANCHOR_ZOOM = 22

function getZoomLevelForDistance(lat: number, dist?: number): number {
  if (dist === undefined || dist <= 0) return MIN_ANCHOR_ZOOM
  const rad = (lat * Math.PI) / 180
  return Math.min(
    MAX_ANCHOR_ZOOM,
    Math.max(MIN_ANCHOR_ZOOM, Math.round(Math.log2((EARTH_RADIUS * Math.cos(rad)) / dist)))
  )
}

export function createPoint(
  lng: number,
  lat: number,
  ele?: number,
  imported = false,
  direct = false
): RoutePoint {
  return {
    id: `p-${++pointIdCounter}`,
    idx: 0,
    lng,
    lat,
    ele,
    manual: false,
    imported,
    direct,
    zoom: 0,
  }
}

function createPoints(coords: number[][], imported = false): RoutePoint[] {
  return coords.map((coord) => createPoint(coord[0], coord[1], coord[2], imported))
}

/** How far a point dropped by the simplification of a trace may stand from the line kept. */
export const SIMPLIFY_TOLERANCE_M = 5

/**
 * Simplifies `input` into a route. With `changed`, only the span between the two bounds is
 * simplified again (they are objects of `input`, found by identity): everything outside keeps its
 * points and its zoom levels, so a gesture does not reshuffle the anchors far from it.
 */
export function computeRoute(input: RoutePoint[], changed?: Bounds): Route {
  if (changed && input.length >= 2) {
    return simplifySpans(input, [
      { start: changed.start ?? input[0], end: changed.end ?? input[input.length - 1] },
    ])
  }
  const points = ramerDouglasPeucker(input, SIMPLIFY_TOLERANCE_M)
  points.forEach((p) => {
    p.zoom = p.manual ? MIN_ANCHOR_ZOOM : getZoomLevelForDistance(p.lat, p.rdpDistance)
  })
  foldUnpaved(input, points)
  return finishRoute(points)
}

/**
 * Simplifies again the spans of `input` between their bounds, in order (disjoint, objects of
 * `input` found by identity; two consecutive spans may share a bound). Everything outside the spans
 * keeps its points and its zoom levels.
 */
export function simplifySpans(input: RoutePoint[], spans: Required<Bounds>[]): Route {
  const points: RoutePoint[] = []
  let cursor = 0
  for (const span of spans) {
    const s = input.indexOf(span.start)
    const e = input.indexOf(span.end)
    if (s < 0 || e < 0) throw new Error('planner: bound not in route')
    if (e <= s) continue
    // The recursion is called directly: ramerDouglasPeucker would make the bounds manual, and an
    // imported anchor used as a bound would become a marker.
    const middle: RoutePoint[] = []
    ramerDouglasPeuckerRecursive(input, middle, SIMPLIFY_TOLERANCE_M, s, e)
    points.push(...input.slice(cursor, s + 1), ...middle)
    cursor = e
    for (const p of middle) p.zoom = getZoomLevelForDistance(p.lat, p.rdpDistance)
  }
  points.push(...input.slice(cursor))
  points[0].manual = true
  points[points.length - 1].manual = true
  // Other points, the bounds included, keep their zoom: only a manual one is always visible
  for (const p of points) if (p.manual) p.zoom = MIN_ANCHOR_ZOOM
  foldUnpaved(input, points)
  return finishRoute(points)
}

/** Indexes the points and measures the route: the end of every computation of a route. */
export function finishRoute(points: RoutePoint[]): Route {
  points.forEach((p, idx) => {
    p.idx = idx
  })
  if (points.length) {
    points[0].direct = false
    points[0].unpaved = undefined
  }
  const index = new KDBush(points.length)
  for (const { lng, lat } of points) index.add(lng, lat)
  return {
    points,
    dist: getDist(points),
    ascend: routeAscend(points),
    index: index.finish(),
  }
}

/**
 * A route from points already cut into pieces (a saved planner state): `junctions` are the indices,
 * ascending, of the points that bound the pieces: the first and the last of `input` among them.
 * Each piece is simplified on its own and the junctions are always kept, visible at every zoom (a
 * control point, or a join which is a handle that means something). Nothing is requested.
 */
export function computeRouteFromPieces(input: RoutePoint[], junctions: number[]): Route {
  const points: RoutePoint[] = []
  for (let k = 0; k < junctions.length; k++) {
    const a = junctions[k]
    points.push(input[a])
    input[a].zoom = MIN_ANCHOR_ZOOM
    const b = junctions[k + 1]
    if (b === undefined) break
    const middle: RoutePoint[] = []
    ramerDouglasPeuckerRecursive(input, middle, SIMPLIFY_TOLERANCE_M, a, b)
    for (const p of middle) p.zoom = getZoomLevelForDistance(p.lat, p.rdpDistance)
    points.push(...middle)
  }
  foldUnpaved(input, points)
  return finishRoute(points)
}

// add points between route end and p. `teamSlug` names the team the route is drawn for: the backend
// checks that team's planner flag and the caller's right to create routes there (absent: GPX tools).
export async function add(
  route: Route,
  p: Point,
  settings: RouterSettings,
  direct = false,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Route> {
  signal?.throwIfAborted()
  if (route.points.length === 0) {
    const point = createPoint(p.lng, p.lat)
    point.manual = true
    return computeRoute([point])
  }

  const last = route.points[route.points.length - 1]

  const leg = await router(last, p, settings, direct, signal, teamSlug)
  const segment = leg.points
  // Nothing of the route is touched before the router answered: an abandoned call leaves it intact.
  last.manual = true
  if (segment.length > 0) {
    // Written after the await, on the point that stays (the router's last one)
    segment[segment.length - 1].direct = direct
    segment[segment.length - 1].legAscend = leg.ascend
    // Snap the previous control point to the route start (nearest road). Only a routed leg moves
    // it: a straight line returns just its target, which is not where the leg starts.
    if (isRouted(last, p, direct)) {
      last.lng = segment[0].lng
      last.lat = segment[0].lat
      // The first point of a route is created without elevation: it takes the road's
      last.ele ??= segment[0].ele
    }
    // Once the start is snapped: the ends recorded are the junctions the piece will have
    segment[segment.length - 1].legShape = legShapeOf(leg, last, segment[segment.length - 1])
    route.points.push(...segment)
  }
  route.points[route.points.length - 1].manual = true

  return computeRoute(route.points, { start: last })
}

/**
 * Below this distance between the end and the start, the trace is already closed: « Retour au
 * départ » would pay a router request for nothing (docs/LEDGER_*.md WEB-100, B2a).
 */
export const RETURN_TO_START_CLOSED_METERS = 50

/** « Retour au départ » makes sense: two points at least, the end away from the start. */
export function canReturnToStart(route: Route): boolean {
  const { points } = route
  if (points.length < 2) return false
  const first = points[0]
  const last = points[points.length - 1]
  return distance(first.lng, first.lat, last.lng, last.lat) > RETURN_TO_START_CLOSED_METERS
}

/**
 * « Retour au départ » (B2a): one last leg from the end back to the start, drawn like any added
 * point (by the profile, or straight). One router request, none when `direct`.
 */
export function returnToStart(
  route: Route,
  settings: RouterSettings,
  direct = false,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Route> {
  if (!canReturnToStart(route)) return Promise.reject(new Error('planner: nothing to close'))
  const { lng, lat } = route.points[0]
  return add(route, { lng, lat }, settings, direct, signal, teamSlug)
}

/** Clamp of a source's `ascendScale`, as the planner state bounds it. */
const MIN_REVERSE_SCALE = 1e-3
const MAX_REVERSE_SCALE = 100

/** « Inverser le sens » makes sense: two points at least (a closed loop is reversed too). */
export function canReverse(route: Route): boolean {
  return route.points.length >= 2
}

/** « Aller-retour » makes sense: like « Retour au départ », the end away from the start. */
export function canOutAndBack(route: Route): boolean {
  return canReturnToStart(route)
}

/** What a reversal produced: the route, and the source its reversed points now come from. */
export interface ReversedRoute {
  route: Route
  /** To add to the editor's sources at index `sourceId` (never part of the history). */
  source: PlannerSource
}

/**
 * The trace `points` run the other way, as a loaded track (docs/LEDGER_*.md WEB-350, D1): a
 * source whose `coords` are the points in their new order, and copies of the points that carry it
 * (`imported`, `sourceId`, increasing `sourceIdx`, `importAscend`). Nothing is requested: the same
 * roads are followed backwards, one-way streets unchecked (WEB-350 will re-fit them on the network).
 *
 * <p>The edge data moves with its edge, from one end to the other: a straight line stays a straight
 * line (`direct` is carried by the new arrival point). What describes a routed leg or an edge in its
 * own direction is dropped (`legAscend`, `legShape`, `unpaved`, `directProfile`): the surface reads
 * as unknown, the saved track derives from the points, the relief of a straight line is read again.
 * Control points stay control points (`manual`); with `freshIds` the copies take new ids (the return
 * of an out-and-back sits beside the points it copies), otherwise they keep theirs.
 *
 * <p>The D+ of a routed or imported edge is the raw climb of the reversed points, scaled by what the
 * trace showed over the raw climb of the same points the original way (the same smoothing both
 * ways, docs/plans/2026-10-17-editeur-parcours-web.md Q11 of B2b), bounded like `ascendScale`.
 */
export function reversedTrace(
  points: RoutePoint[],
  sourceId: number,
  freshIds: boolean,
  sources: readonly PlannerSource[] = []
): { points: RoutePoint[]; source: PlannerSource } {
  const n = points.length
  const coordsOf = (list: RoutePoint[]) =>
    list.map((p) => (p.ele === undefined ? [p.lng, p.lat] : [p.lng, p.lat, p.ele]))
  // The scale: shown climb over raw climb, both over the edges that are not straight lines
  const eleF = fillElevations(points)
  const forward = cumulativeClimb(coordsOf(points))
  let shown = 0
  let raw = 0
  for (let i = 1; i < n; i++) {
    if (points[i].direct) continue
    shown += edgeAscend(points, eleF, i)
    raw += forward[i] - forward[i - 1]
  }
  const scale =
    raw > 0 && shown > 0 ? Math.min(MAX_REVERSE_SCALE, Math.max(MIN_REVERSE_SCALE, shown / raw)) : 1
  const reversed = points.slice().reverse()
  const coords = coordsOf(reversed)
  const cumul = cumulativeClimb(coords)
  const out = reversed.map((p, k): RoutePoint => {
    const q: RoutePoint = { ...p }
    delete q.legAscend
    delete q.legShape
    delete q.unpaved
    delete q.directProfile
    // The edge arriving at the k-th reversed point was the edge arriving at points[n - k]
    const direct = k > 0 && points[n - k].direct
    return {
      ...q,
      ...(freshIds && { id: `p-${++pointIdCounter}` }),
      direct,
      imported: true,
      sourceId,
      sourceIdx: k,
      importAscend: cumul[k] * scale,
    }
  })
  let generated = false
  for (let i = 1; i < n && !generated; i++) generated = isPlannedEdge(points, i, sources)
  const straightAt = out.flatMap((p, k) => (k > 0 && p.direct ? [k] : []))
  return {
    points: out,
    source: {
      coords,
      cumul,
      ascendScale: scale,
      ...(generated && { generated: true as const }),
      ...(straightAt.length > 0 && { straightAt }),
    },
  }
}

/** Two points this close (degrees, about 10 cm) are the same place: what a saved junction keeps. */
const HOP_EPSILON = 1e-6

/**
 * The edge `points[i-1] -> points[i]` is a hop (WEB-350): a routed edge of no length and no climb,
 * the join of two sources at one place (the turning point of an out-and-back of an import). It is
 * not a drawing: the planner quota ignores it, here and on the server (`PlannerState#drawn`).
 */
export function isHop(points: RoutePoint[], i: number): boolean {
  const p = points[i]
  const q = points[i - 1]
  return (
    !p.direct &&
    p.legAscend === 0 &&
    p.legShape === undefined &&
    Math.abs(p.lng - q.lng) <= HOP_EPSILON &&
    Math.abs(p.lat - q.lat) <= HOP_EPSILON
  )
}

/**
 * The edge `points[i-1] -> points[i]` was calculated by the planner (WEB-350, RG-20 of
 * docs/OFFRES.md): a routed leg, or a stretch of a source that is itself a proposal of the route
 * generator or a re-fitted trace (`generated`). A straight line is a drawing of its own, and a
 * stretch of a plain imported file is not calculated by anyone: a trace made only of those does not
 * count in the planner quota, reversed or not.
 */
export function isPlannedEdge(
  points: RoutePoint[],
  i: number,
  sources: readonly PlannerSource[]
): boolean {
  const mode = edgeMode(points, i)
  if (mode === 'ROUTED') return !isHop(points, i)
  if (mode === 'DIRECT') return false
  const id = points[i].sourceId
  return id !== undefined && sources[id]?.generated === true
}

/**
 * « Inverser le sens » (WEB-350): the whole trace, start and end swapped, as one imported piece of a
 * new source `sourceId` (D1), its straight lines kept. No request; the caller adds the source to its
 * own once the gesture went through. Throws on a route under two points.
 */
export function reverseRoute(
  route: Route,
  sourceId: number,
  sources: readonly PlannerSource[] = []
): ReversedRoute {
  if (!canReverse(route)) throw new Error('planner: nothing to reverse')
  const { points, source } = reversedTrace(route.points, sourceId, false, sources)
  return { route: finishRoute(points), source }
}

/**
 * « Aller-retour » (WEB-350): the trace, then the same trace run back to its start, as an imported
 * piece of a new source `sourceId` (D1: the way out keeps its provenance, only the way back is
 * imported). The end is the turning point, one point shared by both: when it has no provenance it
 * becomes the first point of the new source; when it comes from another source it keeps that one,
 * and the first point of the way back stays beside it, as a hop of no length that is no drawing
 * ({@link isHop}). No request. Throws when {@link canOutAndBack}
 * is false.
 */
export function outAndBack(
  route: Route,
  sourceId: number,
  sources: readonly PlannerSource[] = []
): ReversedRoute {
  if (!canOutAndBack(route)) throw new Error('planner: nothing to go back along')
  const { points: back, source } = reversedTrace(route.points, sourceId, true, sources)
  return { route: joinWayBack(route, back), source }
}

/**
 * The way out of `route`, then `back` (the points of the trace reversed, `back[0]` standing at the
 * turning point) as one route: the turning point is the end of the way out, shared by both. When it
 * has no provenance it takes the one of `back[0]` (it becomes the first point of the way back's
 * source); when it comes from a source it keeps it, and the first point of the way back stays beside
 * it as a hop of no length, no climb and no drawing ({@link isHop}). The way out is never touched;
 * `back` is consumed.
 */
export function joinWayBack(route: Route, back: RoutePoint[]): Route {
  const end = route.points[route.points.length - 1]
  const first = back[0]
  const adopted = !(end.imported && end.sourceId !== undefined && end.sourceIdx !== undefined)
  // A copy: the history never shares a point with the current trace
  const turn: RoutePoint = adopted
    ? {
        ...end,
        manual: true,
        imported: first.imported,
        ...(first.sourceId !== undefined && {
          sourceId: first.sourceId,
          sourceIdx: first.sourceIdx,
          importAscend: first.importAscend,
        }),
      }
    : { ...end, manual: true }
  if (adopted) return finishRoute([...route.points.slice(0, -1), turn, ...back.slice(1)])
  // The turning point keeps its own source: `back[0]` stays as a point of its own, at the same
  // place, so that the way back's first edge (`back[0] -> back[1]`) is still a stretch of the new
  // source, with its real climb and shape. The join is a hop of no length and no climb, which is
  // no drawing ({@link isHop}).
  const hopped: RoutePoint = {
    ...first,
    lng: turn.lng,
    lat: turn.lat,
    ele: turn.ele ?? first.ele,
    manual: false,
    direct: false,
    legAscend: 0,
  }
  return finishRoute([...route.points.slice(0, -1), turn, hopped, ...back.slice(1)])
}

// keep route up to startPoint, compute points between startPoint and p, compute points between p and endPoint, keep route after endPoint
export async function insert(
  route: Route,
  startPoint: RoutePoint | undefined,
  p: Point,
  endPoint: RoutePoint | undefined,
  settings: RouterSettings,
  direct = false,
  signal?: AbortSignal,
  teamSlug?: string,
  keepId?: string
): Promise<Route> {
  signal?.throwIfAborted()
  // Bounds are found by id: `idx` is renumbered by every computation, and the bounds may have been
  // frozen when a menu opened.
  const startIdx = startPoint ? indexOfPoint(route, startPoint) : -1
  const endIdx = endPoint ? indexOfPoint(route, endPoint) : route.points.length

  // Keep points up to and including start
  const before = route.points.slice(0, startIdx + 1)

  // Route segments (parallel if both needed)
  const emptyLeg: Leg = { points: [] }
  const [toP, toEnd] = await Promise.all([
    startPoint ? router(startPoint, p, settings, direct, signal, teamSlug) : emptyLeg,
    endPoint ? router(p, endPoint, settings, direct, signal, teamSlug) : emptyLeg,
  ])
  const segmentToP = toP.points
  const segmentToEnd = toEnd.points

  // Snap the manual point to the nearest road using segment endpoints
  const snappedP =
    segmentToP.length > 0
      ? segmentToP[segmentToP.length - 1]
      : segmentToEnd.length > 0
        ? segmentToEnd[0]
        : null
  const manualPoint = createPoint(snappedP?.lng ?? p.lng, snappedP?.lat ?? p.lat)
  // A move keeps the id of the point it replaces (a real insertion never passes one): the marker is
  // not remounted, so it keeps the focus and its place in the tab order. The old point lies
  // strictly between the bounds, hence is dropped below: no two points share the id.
  if (keepId) manualPoint.id = keepId
  manualPoint.manual = true
  manualPoint.direct = startPoint ? direct : false
  // The inserted point sits on the road: it takes its elevation, and closes the leg that reached it
  manualPoint.ele = snappedP?.ele
  manualPoint.legAscend = startPoint && segmentToP.length > 0 ? toP.ascend : undefined
  manualPoint.unpaved = startPoint && segmentToP.length > 0 ? segmentToP.at(-1)?.unpaved : undefined

  // Snap boundary points to route endpoints
  if (before.length > 0 && segmentToP.length > 0 && isRouted(startPoint!, p, direct)) {
    const lastBefore = before[before.length - 1]
    lastBefore.lng = segmentToP[0].lng
    lastBefore.lat = segmentToP[0].lat
    lastBefore.ele ??= segmentToP[0].ele
  }

  // Keep points after and including end
  const after = route.points.slice(endIdx)

  // The mode of the gesture wins over what the leg was (no inheritance). A point carrying `direct`
  // is manual or a bound (manualPoint, after[0]): it never enters the simplified middle, and the
  // duplicates the router leaves next to them, which Douglas-Peucker drops, carry nothing.
  if (endPoint && after.length > 0) {
    after[0].direct = direct
    after[0].legAscend = toEnd.ascend
    after[0].unpaved = segmentToEnd.at(-1)?.unpaved
  }

  if (after.length > 0 && segmentToEnd.length > 0 && isRouted(p, endPoint!, direct)) {
    const firstAfter = after[0]
    firstAfter.lng = segmentToEnd[segmentToEnd.length - 1].lng
    firstAfter.lat = segmentToEnd[segmentToEnd.length - 1].lat
  }

  // The raw geometry of the two new legs, once their ends are snapped. The leg leaving `after[0]`
  // keeps its own: if the snap moved its start too far, pieceShape no longer takes it.
  manualPoint.legShape =
    before.length > 0 && segmentToP.length > 0
      ? legShapeOf(toP, before.at(-1)!, manualPoint)
      : undefined
  if (endPoint && after.length > 0) after[0].legShape = legShapeOf(toEnd, manualPoint, after[0])

  // Build new points array
  const points = [...before, ...segmentToP, manualPoint, ...segmentToEnd, ...after]
  return computeRoute(points, { start: before.at(-1), end: after[0] })
}

function indexOfPoint(route: Route, point: RoutePoint): number {
  const i = route.points.findIndex((pt) => pt.id === point.id)
  if (i < 0) throw new Error('planner: bound not in route')
  return i
}

// keep route up to startPoint, compute points between startPoint and endPoint, keep route after endPoint
export async function remove(
  route: Route,
  startPoint: RoutePoint | undefined,
  endPoint: RoutePoint | undefined,
  settings: RouterSettings,
  direct = false,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Route> {
  signal?.throwIfAborted()
  const startIdx = startPoint ? indexOfPoint(route, startPoint) : -1
  const endIdx = endPoint ? indexOfPoint(route, endPoint) : -1

  // Removing first point: just keep from endPoint onwards
  if (!startPoint && endPoint) {
    const kept = route.points.slice(endIdx)
    // A loaded track must not collapse to a stub because no anchor was visible at this zoom
    if (kept.length < 2 && route.points.slice(0, endIdx).some((p) => p.imported)) {
      throw new PlannerRefusedError(CUT_NEEDS_ZOOM_KEY)
    }
    return computeRoute(kept, { start: kept[0], end: kept[0] })
  }

  // Removing last point: just keep up to startPoint
  if (startPoint && !endPoint) {
    const kept = route.points.slice(0, startIdx + 1)
    if (kept.length < 2 && route.points.slice(startIdx + 1).some((p) => p.imported)) {
      throw new PlannerRefusedError(CUT_NEEDS_ZOOM_KEY)
    }
    return computeRoute(kept, { start: kept.at(-1), end: kept.at(-1) })
  }

  // Both undefined: clear route
  if (!startPoint && !endPoint) {
    return computeRoute([])
  }

  // Normal case: reroute around removed point. The request goes out before the array is cut.
  // The reconnection is straight when asked, or when no routed leg is lost (the replaced legs are
  // all straight); if the router fails the route is left intact.
  const straight = direct || isStraightSpan(route, startIdx, endIdx)
  const leg = await router(
    route.points[startIdx],
    route.points[endIdx],
    settings,
    straight,
    signal,
    teamSlug
  )
  const segment = leg.points
  const before = route.points.slice(0, startIdx + 1)
  const after = route.points.slice(endIdx)
  // Written after the await. A bound (manual or imported) never enters the simplified middle, so
  // the flag survives the simplification; the router's own duplicate of it is dropped.
  after[0].direct = straight
  // Neither routed nor straight (a hop between bounds a few metres apart): no climb, and not the
  // imported fallback either, which would credit the span that was just removed
  after[0].legAscend = leg.ascend ?? (straight ? undefined : 0)
  after[0].legShape = legShapeOf(leg, before.at(-1)!, after[0])
  after[0].unpaved = segment.at(-1)?.unpaved

  return computeRoute([...before, ...segment, ...after], { start: before.at(-1), end: after[0] })
}

/** A leg the router drew: `start` and `end` are the points of the route that bound it. */
export interface RoutedLeg {
  start: RoutePoint
  end: RoutePoint
}

/**
 * The routed legs of a route, in order: the pieces a recalculation sends to the router again.
 *
 * <p>A route is cut at its leg ends: the first point, then every point that is manual, imported,
 * direct or carries `legAscend`. A span between two consecutive ends is a routed leg if and only if
 * its arrival point is not straight and carries `legAscend` (the invariant of {@link edgeMode}:
 * `add`, `insert` and `remove` write it after the router answered, a hop included, and
 * Douglas-Peucker never drops such a point). Straight lines are excluded (a recalculation never
 * draws one by road), and so are the spans imported from a file, an opened route or a generator
 * proposal: rerouting them would destroy the file, and an intact import has no routed leg at all.
 */
export function routedLegs(route: Route): RoutedLeg[] {
  const points = route.points
  const legs: RoutedLeg[] = []
  let previous = 0
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    if (!(p.manual || p.imported || p.direct || p.legAscend !== undefined)) continue
    if (!p.direct && p.legAscend !== undefined) {
      legs.push({ start: points[previous], end: p })
    }
    previous = i
  }
  return legs
}

/**
 * What a recalculation would touch: the number of routed legs, their summed length in metres, and
 * whether the route also has straight or imported pieces that stay as they are.
 */
export function recalcScope(route: Route): { legs: number; distance: number; keeps: boolean } {
  const points = route.points
  const legs = routedLegs(route)
  const cumul = cumulativeDistances(points)
  const indexOf = new Map(points.map((p, i) => [p, i]))
  let distance = 0
  for (const { start, end } of legs)
    distance += cumul[indexOf.get(end)!] - cumul[indexOf.get(start)!]
  let keeps = false
  for (let i = 1; i < points.length && !keeps; i++) keeps = edgeMode(points, i) !== 'ROUTED'
  // Routed legs that are only hops (under 5 m, no request) leave nothing to recalculate.
  if (distance < 5) return { legs: 0, distance: 0, keeps }
  return { legs: legs.length, distance, keeps }
}

/** More routed legs than this are refused: the server caps a user's calculations per day (300). */
export const MAX_RECALC_LEGS = 100
/** Requests of a recalculation in flight at the same time. */
export const RECALC_CONCURRENCY = 4

const RECALC_TOO_MANY_KEY = tRegister('planner.recalc.tooMany')

/**
 * Routes every routed leg of `route` again with `settings` (WEB-202): one request per leg (a hop
 * under 5 m costs none), at most {@link RECALC_CONCURRENCY} at a time, the first failure aborting
 * the rest so nothing more is billed. All or nothing: nothing in `route` is touched before every
 * leg has answered, and a failure rejects with the first error and leaves the route intact. The
 * ends of the legs do not move; they take the new climb, shape and surface.
 */
export async function rerouteLegs(
  route: Route,
  settings: RouterSettings,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Route> {
  signal?.throwIfAborted()
  const legs = routedLegs(route)
  if (legs.length === 0) return route
  if (legs.length > MAX_RECALC_LEGS) throw new PlannerRefusedError(RECALC_TOO_MANY_KEY)

  const internal = new AbortController()
  const onAbort = () => internal.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  const answers: Leg[] = new Array(legs.length)
  let failure: { error: unknown } | undefined
  let next = 0
  const worker = async () => {
    while (!failure && !internal.signal.aborted) {
      const i = next++
      if (i >= legs.length) return
      try {
        answers[i] = await router(
          legs[i].start,
          legs[i].end,
          settings,
          false,
          internal.signal,
          teamSlug
        )
      } catch (error) {
        failure ??= { error }
        internal.abort()
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(RECALC_CONCURRENCY, legs.length) }, worker))
  } finally {
    signal?.removeEventListener('abort', onAbort)
  }
  // The caller's own abort wins over the failure it caused downstream
  signal?.throwIfAborted()
  if (failure) throw failure.error

  // Every leg answered: only now is the route written, leg by leg, in order
  let points = route.points
  legs.forEach(({ start, end }, k) => {
    const leg = answers[k]
    const startIdx = points.indexOf(start)
    const endIdx = points.indexOf(end)
    if (startIdx < 0 || endIdx < 0) throw new Error('planner: bound not in route')
    end.direct = false
    end.legAscend = leg.ascend ?? 0
    end.legShape = legShapeOf(leg, start, end)
    end.unpaved = leg.points.at(-1)?.unpaved
    points = [...points.slice(0, startIdx + 1), ...leg.points, ...points.slice(endIdx)]
  })
  return simplifySpans(
    points,
    legs.map(({ start, end }) => ({ start, end }))
  )
}

/**
 * Gives back the source track between two imported bounds of the same import: no request. What lies
 * strictly between `start` and `end` is replaced by `source.coords[start.sourceIdx + 1 ..
 * end.sourceIdx - 1]`, and the edge into `end` is the file's again. The bounds do not move (one
 * snapped on the road network by a routing stays where it is: a few metres from the source point).
 */
export function restoreSourceSpan(
  route: Route,
  start: RoutePoint,
  end: RoutePoint,
  source: PlannerSource
): Route {
  const startIdx = indexOfPoint(route, start)
  const endIdx = indexOfPoint(route, end)
  const from = start.sourceIdx!
  const to = end.sourceIdx!
  const given: RoutePoint[] = []
  for (let i = from + 1; i < to; i++) {
    const c = source.coords[i]
    const p = createPoint(c[0], c[1], c[2], true)
    p.sourceId = start.sourceId
    p.sourceIdx = i
    p.importAscend = source.cumul[i] * source.ascendScale
    given.push(p)
  }
  const target = route.points[endIdx]
  target.direct = false
  target.legAscend = undefined
  target.legShape = undefined
  target.unpaved = undefined
  const points = [...route.points.slice(0, startIdx + 1), ...given, ...route.points.slice(endIdx)]
  return computeRoute(points, { start: route.points[startIdx], end: target })
}

/** Whether every edge of `points[startIdx..endIdx]` is a straight line (false for an empty or inverted range). */
export function isStraightSpan(route: Route, startIdx: number, endIdx: number): boolean {
  if (endIdx <= startIdx) return false
  return route.points.slice(startIdx + 1, endIdx + 1).every((p) => p.direct)
}

export function geojson(route: Route): GeoJSON.LineString {
  return {
    type: 'LineString',
    coordinates: route.points.map((p) => [p.lng, p.lat]),
  }
}

export type LegProperties = { direct: boolean; surface: SurfaceClass }

/**
 * The route as a FeatureCollection of LineStrings, consecutive edges of the same kind (straight or
 * not) and of the same surface class grouped; each feature repeats the shared vertex so the line stays continuous.
 */
export function legsGeojson(
  route: Route
): GeoJSON.FeatureCollection<GeoJSON.LineString, LegProperties> {
  const features: GeoJSON.Feature<GeoJSON.LineString, LegProperties>[] = []
  const points = route.points
  for (let i = 1; i < points.length; i++) {
    const direct = points[i].direct
    const surface = edgeSurface(points, i)
    const last = features.at(-1)
    if (last && last.properties.direct === direct && last.properties.surface === surface) {
      last.geometry.coordinates.push([points[i].lng, points[i].lat])
    } else {
      features.push({
        type: 'Feature',
        properties: { direct, surface },
        geometry: {
          type: 'LineString',
          coordinates: [
            [points[i - 1].lng, points[i - 1].lat],
            [points[i].lng, points[i].lat],
          ],
        },
      })
    }
  }
  return { type: 'FeatureCollection', features }
}

/** Above this length, one straight leg is worth a warning at save time. */
export const DIRECT_WARNING_METERS = 300

export interface DirectStats {
  total: number
  longest: number
  count: number
}

export function directStats(route: Route): DirectStats {
  let total = 0
  let longest = 0
  let count = 0
  const points = route.points
  for (let i = 1; i < points.length; i++) {
    if (!points[i].direct) continue
    const d = distance(points[i - 1].lng, points[i - 1].lat, points[i].lng, points[i].lat)
    total += d
    longest = Math.max(longest, d)
    count++
  }
  return { total, longest, count }
}

/** Whether the leg from `from` to `to` goes through the router (a straight line or a hop under 5 m does not). */
function isRouted(from: Point, to: Point, direct: boolean): boolean {
  return !direct && distance(from.lng, from.lat, to.lng, to.lat) >= 5
}

/** A leg answered by the router: its points and its climb (absent for a straight line or a hop). */
interface Leg {
  points: RoutePoint[]
  ascend?: number
  /** `RouterResponse.shape`: absent for a straight line, a hop, or a backend that sends none. */
  shape?: string
}

/** The raw geometry of `leg` between `from` and `to` as they stand now (copied: points move). */
function legShapeOf(leg: Leg, from: Point, to: Point): LegShape | undefined {
  return leg.shape === undefined ? undefined : legShape(from, to, leg.shape)
}

/** A leg's raw geometry between `from` and `to` as they stand now (copied: points move). */
export function legShape(from: Point, to: Point, shape: string): LegShape {
  return { from: { lng: from.lng, lat: from.lat }, to: { lng: to.lng, lat: to.lat }, shape }
}

/**
 * How far a junction may have moved since its leg was drawn and the leg keep its raw geometry:
 * the router snapping the shared end of the next leg moves it a few metres, a gesture further.
 */
export const LEG_SHAPE_TOLERANCE_M = 5

/**
 * The raw geometry of the routed piece `points[a] -> points[b]`, when it is exactly one leg the
 * router drew between those ends: the arrival point carries its shape, nothing inside the piece
 * ends another leg or is straight, and neither end moved more than {@link LEG_SHAPE_TOLERANCE_M}
 * since. Undefined otherwise: the server then derives the piece from its simplified line.
 */
export function pieceShape(
  points: readonly RoutePoint[],
  a: number,
  b: number
): string | undefined {
  const end = points[b]
  const s = end?.legShape
  if (!s || b <= a || end.direct || end.legAscend === undefined) return undefined
  for (let i = a + 1; i < b; i++) {
    if (points[i].legAscend !== undefined || points[i].direct) return undefined
  }
  const start = points[a]
  if (distance(s.from.lng, s.from.lat, start.lng, start.lat) > LEG_SHAPE_TOLERANCE_M)
    return undefined
  if (distance(s.to.lng, s.to.lat, end.lng, end.lat) > LEG_SHAPE_TOLERANCE_M) return undefined
  return s.shape
}

async function router(
  from: Point,
  to: Point,
  settings: RouterSettings,
  direct: boolean,
  signal?: AbortSignal,
  teamSlug?: string
): Promise<Leg> {
  if (!isRouted(from, to, direct)) {
    return { points: [createPoint(to.lng, to.lat, undefined, false, direct)] }
  }
  // Routing is billed per request: never send one for an operation already abandoned.
  signal?.throwIfAborted()
  const response = await plannerTransport().route(
    { from, to, ...definedSettings(settings), teamSlug },
    signal
  )
  const points = createPoints(response.route.coordinates)
  // Absent from the answer (an older backend, a router without maneuvers): the surface stays unknown
  if (response.unpaved !== undefined) applyUnpaved(points, response.unpaved)
  let positive = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1].ele
    const b = points[i].ele
    if (a !== undefined && b !== undefined && b > a) positive += b - a
  }
  return { points, ascend: response.ascend ?? positive, shape: response.shape }
}

function ramerDouglasPeucker(points: RoutePoint[], epsilon: number = 50): RoutePoint[] {
  if (points.length === 0) {
    return []
  } else if (points.length == 1) {
    return points
  }

  points[0].manual = true
  const filtered: RoutePoint[] = [points[0]]
  ramerDouglasPeuckerRecursive(points, filtered, epsilon, 0, points.length - 1)
  points[points.length - 1].manual = true
  filtered.push(points[points.length - 1])
  return filtered
}

function ramerDouglasPeuckerRecursive(
  points: RoutePoint[],
  filtered: RoutePoint[],
  epsilon: number,
  start: number,
  end: number
) {
  const largest = {
    index: 0,
    distance: 0,
  }

  for (let i = start + 1; i < end; i++) {
    const p = points[i]
    const distance =
      p.manual || p.legAscend !== undefined ? 100000 : crossarc(points[start], points[end], p)
    if (distance > largest.distance) {
      largest.index = i
      largest.distance = distance
    }
  }

  if (largest.distance > epsilon && largest.index != 0) {
    ramerDouglasPeuckerRecursive(points, filtered, epsilon, start, largest.index)
    const kept = points[largest.index]
    kept.rdpDistance = largest.distance
    filtered.push(kept)
    ramerDouglasPeuckerRecursive(points, filtered, epsilon, largest.index, end)
  }
}

const metersPerLatitudeDegree = 111320

function getMetersPerLongitudeDegree(latitude: number): number {
  return Math.cos((latitude * Math.PI) / 180) * metersPerLatitudeDegree
}

function crossarc(coord1: Point, coord2: Point, coord3: Point): number {
  // Perpendicular distance in meters between the segment [coord1, coord2] and coord3.
  return projectOnSegment(coord1, coord2, coord3).distance
}

/**
 * Projection of p3 onto the segment [p1, p2] and the distance to it, in meters. Uses simple planar
 * geometry (ignores earth curvature).
 */
function projectOnSegment(
  coord1: Point,
  coord2: Point,
  coord3: Point
): { distance: number; point: Point } {
  const metersPerLongitudeDegree = getMetersPerLongitudeDegree(coord1.lat)

  const x1 = coord1.lng * metersPerLongitudeDegree
  const y1 = coord1.lat * metersPerLatitudeDegree
  const x2 = coord2.lng * metersPerLongitudeDegree
  const y2 = coord2.lat * metersPerLatitudeDegree
  const x3 = coord3.lng * metersPerLongitudeDegree
  const y3 = coord3.lat * metersPerLatitudeDegree

  const dx = x2 - x1
  const dy = y2 - y1
  const segmentLengthSquared = dx * dx + dy * dy

  // p1 and p2 are the same point: t = 0
  const t =
    segmentLengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((x3 - x1) * dx + (y3 - y1) * dy) / segmentLengthSquared))

  const projX = x1 + t * dx
  const projY = y1 + t * dy

  return {
    distance: Math.sqrt((x3 - projX) * (x3 - projX) + (y3 - projY) * (y3 - projY)),
    point: {
      lng: coord1.lng + t * (coord2.lng - coord1.lng),
      lat: coord1.lat + t * (coord2.lat - coord1.lat),
    },
  }
}
