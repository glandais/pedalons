// The wind on a group's route map (ledger WEB-115, plan docs/plans/archive/2026-10-24-weather-on-map.md):
// the leg's wind stretches, which the API places by distance only, laid on the track the page
// already holds. Pure and free of the map chunk, so the page and its tests read it without
// MapLibre.
//
// The trap (plan §3): the API measures its checkpoints and stretches along the route's tracks laid
// end to end *without* the gap between the end of one track and the start of the next
// (`RouteSampleLookup.chain`), while the 4th coordinate of a track restarts at 0 on each track.
// `chainedDistances` rebuilds the API's measure; nothing here measures the jump between tracks.
import { RelativeWind, WeatherCheckpointKind } from '@/api/dto'
import type {
  TrackDto,
  WeatherAttributionDto,
  WeatherCheckpointDto,
  WeatherConditionsDto,
  WeatherLegDto,
} from '@/api/dto'
import { hasForecast } from '@/components/weather/weatherDisplay'

type Tracks = Pick<TrackDto, 'line'>[]

/**
 * The distance of every point along the whole route, as the API measures it: each track starts
 * where the previous one ended, the gap between them counting for nothing, and never backwards (a
 * sanitised import is not something to bet on). One array per track, empty for an empty track.
 */
export function chainedDistances(tracks: Tracks): number[][] {
  let offset = 0
  return tracks.map((track) => {
    const points = track.line.coordinates
    if (points.length === 0) return []
    const first = points[0][3] ?? 0
    let last = offset
    const distances = points.map((point) => {
      last = Math.max(last, offset + (point[3] ?? 0) - first)
      return last
    })
    offset = last
    return distances
  })
}

/**
 * The points of every track with their 4th coordinate on the route's own measure
 * (`chainedDistances`): what the profile, the km markers and the zoom sync read, so that the tracks
 * of a multi-track GPX follow one another on one axis (ledger WEB-81). A route of one track keeps
 * its points as they are, the very same arrays.
 */
export function chainedCoordinates(tracks: Tracks): number[][][] {
  if (tracks.length <= 1) return tracks.map((track) => track.line.coordinates)
  const chained = chainedDistances(tracks)
  return tracks.map((track, t) =>
    track.line.coordinates.map((point, i) => [point[0], point[1], point[2], chained[t][i]])
  )
}

/** Half the length the direction of travel is read over around a segment: GPS points a few metres apart turn every way. */
const HEADING_HALF_WINDOW = 50

/** Where the wind comes from against the direction of travel, in five sectors of 45°. */
export type WindSector = 'TAIL' | 'QUARTER_TAIL' | 'CROSS' | 'QUARTER_HEAD' | 'HEAD'

/** cos 22.5° and cos 67.5°: the edges of the sectors, each centred on its own angle. */
const SECTOR_AXIS = Math.cos(Math.PI / 8)
const SECTOR_QUARTER = Math.cos((3 * Math.PI) / 8)

/**
 * The sector of an alignment, by the angle alone: within 22.5° of the axis, behind or in the face;
 * then three-quarter; across within 22.5° of the perpendicular. A light wind keeps its sector — its
 * strength is said beside it.
 */
export function windSectorOf(alignment: number): WindSector {
  if (alignment >= SECTOR_AXIS) return 'TAIL'
  if (alignment >= SECTOR_QUARTER) return 'QUARTER_TAIL'
  if (alignment > -SECTOR_QUARTER) return 'CROSS'
  if (alignment > -SECTOR_AXIS) return 'QUARTER_HEAD'
  return 'HEAD'
}

/** A forecast point as the line reads it: the wind vector (east, north, km/h, the way it blows towards), when forecast. */
interface WindPoint {
  distance: number
  /** The wind vector (east, north, km/h, the way it blows towards) and its speed, when forecast. */
  wind?: { vector: [number, number]; speed: number }
}

/**
 * The wind at a distance of the chained measure, linearly interpolated between the two forecast
 * points around it, the first or the last one's past them: its direction from the interpolated
 * vector, its speed interpolated on its own — a wind turning between two points does not drop
 * to a calm halfway. Undefined on a stretch one of whose ends has no forecast — never a wind made
 * up across a gap.
 */
function windAt(points: WindPoint[], distance: number): WindPoint['wind'] {
  if (points.length === 0) return undefined
  if (distance <= points[0].distance) return points[0].wind
  for (let k = 1; k < points.length; k++) {
    const b = points[k]
    if (distance > b.distance) continue
    const a = points[k - 1]
    if (!a.wind || !b.wind) return undefined
    const t = b.distance > a.distance ? (distance - a.distance) / (b.distance - a.distance) : 1
    const [ae, an] = a.wind.vector
    const [be, bn] = b.wind.vector
    return {
      vector: [ae + (be - ae) * t, an + (bn - an) * t],
      speed: a.wind.speed + (b.wind.speed - a.wind.speed) * t,
    }
  }
  return points[points.length - 1].wind
}

/** Below this length, km/h, an interpolated wind vector says nothing of its direction. */
const NO_DIRECTION = 1e-6

/** How the wind meets the rider on a segment. */
export interface PointWind {
  /** The dot product of the direction of travel and of the wind, unit vectors: 1 pushing, 0 across, -1 in the face. */
  alignment: number
  /** The wind's speed, km/h. */
  speed: number
}

/**
 * How the wind meets the rider at every point (one array per track, same indexes as the geometry).
 * The wind is interpolated linearly between the forecast points (by their distance on the chained
 * measure, `windAt`); the direction of travel of the segment a point starts is read over ±50 m
 * around its midpoint. The last point of a track repeats the previous one. Undefined without a
 * forecast at both ends of the stretch, in a calm, or on a segment of no length.
 */
export function pointRelativeWinds(
  tracks: Tracks,
  checkpoints: readonly WeatherCheckpointDto[]
): (PointWind | undefined)[][] {
  const forecast: WindPoint[] = checkpoints
    .map((c): WindPoint => {
      if (!c.weather) return { distance: c.distance }
      const from = (c.weather.wind.direction * Math.PI) / 180
      const speed = c.weather.wind.speed
      // Blowing FROM `direction`, so towards its opposite
      return {
        distance: c.distance,
        wind: { vector: [-Math.sin(from) * speed, -Math.cos(from) * speed], speed },
      }
    })
    .sort((a, b) => a.distance - b.distance)
  const chained = chainedDistances(tracks)
  return tracks.map((track, t) => {
    const points = track.line.coordinates
    const distances = chained[t]
    const n = points.length
    const winds: (PointWind | undefined)[] = []
    for (let i = 0; i < n - 1; i++) {
      const middle = (distances[i] + distances[i + 1]) / 2
      let a = i
      while (a > 0 && middle - distances[a] < HEADING_HALF_WINDOW) a--
      let b = i + 1
      while (b < n - 1 && distances[b] - middle < HEADING_HALF_WINDOW) b++
      const latitude = ((points[a][1] + points[b][1]) / 2) * (Math.PI / 180)
      const east = (points[b][0] - points[a][0]) * Math.cos(latitude)
      const north = points[b][1] - points[a][1]
      const heading = Math.hypot(east, north)
      const wind = windAt(forecast, middle)
      const norm = wind ? Math.hypot(wind.vector[0], wind.vector[1]) : 0
      winds.push(
        // A vector all but vanished (two opposite winds averaged) has no direction left
        wind && heading > 0 && norm > NO_DIRECTION && wind.speed > 0
          ? {
              alignment: (east * wind.vector[0] + north * wind.vector[1]) / (heading * norm),
              speed: wind.speed,
            }
          : undefined
      )
    }
    if (n > 0) winds.push(n > 1 ? winds[n - 2] : undefined)
    return winds
  })
}

/** Below this component of the wind along the route, km/h, a rider does not feel it: the line stays grey. */
export const WIND_FELT_FROM = 5
/** From this component on, km/h, the wind is plainly hard (Beaufort 5–6): the line's colour is full. */
export const WIND_FULL_AT = 30
/** Below 1, stretches the common winds (10–20 km/h), which would otherwise stay pale. */
export const WIND_INTENSITY_GAMMA = 0.7

/**
 * The value the line's colour reads, -1 to 1: the wind's component along the route
 * (`speed · alignment`, km/h, the one the rider feels), nothing below `WIND_FELT_FROM`, full from
 * `WIND_FULL_AT`, eased by `WIND_INTENSITY_GAMMA` between them. Grey is thus « across » or
 * « too light to matter ».
 */
export function windIntensity({ alignment, speed }: PointWind): number {
  const along = speed * alignment
  const felt = Math.min(
    1,
    Math.max(0, Math.abs(along) - WIND_FELT_FROM) / (WIND_FULL_AT - WIND_FELT_FROM)
  )
  return felt === 0 ? 0 : Math.sign(along) * felt ** WIND_INTENSITY_GAMMA
}

/**
 * Where a point of the leg (a checkpoint, the rain alert) stands on the map, from its distance
 * alone (ledger WEB-116, plan §5 palier 2): the first vertex whose chained distance reaches it,
 * within half a metre — the API rounds its distances, and a checkpoint falls on a vertex. Past the
 * end, the last vertex. Undefined without a single point. `chained` is `chainedDistances(tracks)`,
 * passed in by a caller placing several points so the whole geometry is measured once.
 */
export function checkpointPoint(
  tracks: Tracks,
  distance: number,
  chained: number[][] = chainedDistances(tracks)
): [number, number] | undefined {
  let last: number[] | undefined
  for (let t = 0; t < tracks.length; t++) {
    const points = tracks[t].line.coordinates
    for (let i = 0; i < points.length; i++) {
      if (chained[t][i] >= distance - 0.5) return [points[i][0], points[i][1]]
      last = points[i]
    }
  }
  return last ? [last[0], last[1]] : undefined
}

/** A checkpoint of the leg that has its weather, and its place on the map. */
export interface MapCheckpoint {
  checkpoint: WeatherCheckpointDto & { weather: WeatherConditionsDto }
  longitude: number
  latitude: number
  /** Who gives way when zoomed out (`checkpointRanks`): null never does, a lower rank goes first. */
  rank: number | null
}

/**
 * The checkpoints the map shows a badge for: only those with a forecast — a point « not yet
 * forecast » says nothing on a map — each placed by its distance on the chained measure.
 */
export function mapCheckpoints(
  tracks: Tracks,
  checkpoints: readonly WeatherCheckpointDto[],
  chained: number[][] = chainedDistances(tracks)
): MapCheckpoint[] {
  const placed: Omit<MapCheckpoint, 'rank'>[] = []
  for (const checkpoint of checkpoints) {
    if (!checkpoint.weather) continue
    const point = checkpointPoint(tracks, checkpoint.distance, chained)
    if (!point) continue
    placed.push({
      checkpoint: checkpoint as MapCheckpoint['checkpoint'],
      longitude: point[0],
      latitude: point[1],
    })
  }
  const ranks = checkpointRanks(placed.map((marker) => marker.checkpoint))
  return placed.map((marker, i) => ({ ...marker, rank: ranks[i] }))
}

/**
 * Which points hold out longest when the map zooms out (ledger WEB-142): null for a leg's start and
 * finish, always shown; for the points en route, their depth in a bisection of the route — the
 * middle 0, the quarters 1, the eighths 2… — so that the badges left stay evenly spread. Depends on
 * the leg alone, never on the zoom: the same point keeps its rank from one zoom to the next.
 */
export function checkpointRanks(checkpoints: readonly { kind: string }[]): (number | null)[] {
  const ranks = checkpoints.map((): number | null => null)
  const enRoute = checkpoints.flatMap((c, i) =>
    c.kind === WeatherCheckpointKind.START || c.kind === WeatherCheckpointKind.FINISH ? [] : [i]
  )
  const bisect = (from: number, to: number, depth: number) => {
    if (from > to) return
    const middle = Math.floor((from + to) / 2)
    ranks[enRoute[middle]] = depth
    bisect(from, middle - 1, depth + 1)
    bisect(middle + 1, to, depth + 1)
  }
  bisect(0, enRoute.length - 1, 0)
  return ranks
}

/** A rectangle on screen, in the map's pixels: a control a badge must not land under. */
export interface ScreenBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** Where badges may stand: the controls over the map, and the map's width (WEB-190). */
export interface BadgeRoom {
  obstacles: readonly ScreenBox[]
  /** The map's width: a badge moved aside stays within it when one side allows. */
  width: number
}

const NO_ROOM: BadgeRoom = { obstacles: [], width: Infinity }

/** Whether a badge box (`width` × `height`, centred on its point) meets a control's box. */
function underControl(
  point: { x: number; y: number },
  box: ScreenBox,
  width: number,
  height: number
) {
  return (
    point.x + width / 2 > box.left &&
    point.x - width / 2 < box.right &&
    point.y + height / 2 > box.top &&
    point.y - height / 2 < box.bottom
  )
}

/**
 * How far to move each badge, in screen pixels, so that none lies on another (ledgers WEB-128,
 * WEB-131). Badges whose boxes (`width` × `height`, centred on their point) touch — a loop's start
 * and finish, or points that close up when zooming out — slide **sideways**, at their own height,
 * by the least that clears them, in the route's order: the first of them stays on its point, the
 * next goes to the side it already stands on, right on a tie (the start left of the finish of a
 * loop). No shared row: on a long north-south route, zoomed out, each badge touches the next, and
 * one row would carry them all off the map, far from their points; this way they fall on either
 * side of the track. A badge alone stays put, and nothing lands on it.
 *
 * The map's controls (`room.obstacles`) are in the way too (WEB-190): a badge under the zoom column
 * slides out from under it, as it would from another badge, to the side that keeps it within the
 * map's width when only one does. When neither does (a phone, the unfolded credit across the map), it
 * goes above instead, never out of sight (WEB-309).
 */
export function spreadBadges(
  points: readonly { x: number; y: number }[],
  width: number,
  height: number,
  room: BadgeRoom = NO_ROOM
): { dx: number; dy: number }[] {
  // Projected points are fractional: without this margin, a badge placed exactly `width` away could
  // still touch by a rounding error, and `clear` would land on the same spot for ever.
  const touches = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.abs(a.x - b.x) < width - 1e-6 && Math.abs(a.y - b.y) < height
  const blocked = (p: { x: number; y: number }) =>
    room.obstacles.find((box) => underControl(p, box, width - 1e-6, height))
  const placed = points.filter(
    (p, i) => !blocked(p) && !points.some((q, j) => j !== i && touches(p, q))
  )
  const clear = (point: { x: number; y: number }, side: 1 | -1) => {
    let dx = 0
    for (;;) {
      const at = { x: point.x + dx, y: point.y }
      const hit = placed.find((other) => touches(at, other))
      if (hit) {
        dx = hit.x + side * width - point.x
        continue
      }
      const box = blocked(at)
      if (!box) return dx
      dx = (side > 0 ? box.right + width / 2 : box.left - width / 2) - point.x
    }
  }
  /** How far up a point of the map has to go to be clear, if it can be without leaving the map. */
  const raise = (point: { x: number; y: number }) => {
    if (point.x < 0 || point.x > room.width) return undefined
    for (let y = point.y; y >= height / 2;) {
      const at = { x: point.x, y }
      const hit = placed.find((other) => touches(at, other))
      const box = hit ? undefined : blocked(at)
      if (!hit && !box) return y - point.y
      // One pixel more than needed: a rounding error must not land on the same spot for ever
      y = (hit ? hit.y - height : box!.top - height / 2) - 1
    }
    return undefined
  }
  // Without a map to measure, every place is inside
  const inside = (x: number) =>
    !Number.isFinite(room.width) || (x - width / 2 >= 0 && x + width / 2 <= room.width)
  return points.map((point) => {
    if (placed.includes(point)) return { dx: 0, dy: 0 }
    const right = clear(point, 1)
    const left = clear(point, -1)
    const rightIn = inside(point.x + right)
    const leftIn = inside(point.x + left)
    // Neither side keeps it on the map: above, rather than out of sight
    const up = !rightIn && !leftIn ? raise(point) : undefined
    if (up !== undefined) {
      placed.push({ x: point.x, y: point.y + up })
      return { dx: 0, dy: up }
    }
    const dx =
      rightIn !== leftIn ? (leftIn ? left : right) : Math.abs(left) < Math.abs(right) ? left : right
    placed.push({ x: point.x + dx, y: point.y })
    return { dx, dy: 0 }
  })
}

/**
 * Which badges the map has room for at this zoom, and where (ledger WEB-142): null for a badge left
 * out, else its shift in pixels. A point of rank null is always kept, moved apart from the others
 * of its kind and from the map's controls by `spreadBadges`; the others are tried by rank then in
 * order, each kept only when no kept badge stands within `clearWidth` × `clearHeight` of it and no
 * control covers it (WEB-190), and never moved.
 */
export function layoutBadges(
  points: readonly { x: number; y: number; rank: number | null }[],
  width: number,
  height: number,
  clearWidth: number,
  clearHeight: number,
  room: BadgeRoom = NO_ROOM
): ({ dx: number; dy: number } | null)[] {
  const result = points.map((): { dx: number; dy: number } | null => null)
  const indexes = points.map((_, i) => i)
  const required = indexes.filter((i) => points[i].rank === null)
  const spread = spreadBadges(
    required.map((i) => points[i]),
    width,
    height,
    room
  )
  const kept = required.map((i, k) => {
    result[i] = spread[k]
    return { x: points[i].x + spread[k].dx, y: points[i].y + spread[k].dy }
  })
  const candidates = indexes
    .filter((i) => points[i].rank !== null)
    .sort((a, b) => (points[a].rank as number) - (points[b].rank as number))
  for (const i of candidates) {
    const { x, y } = points[i]
    if (kept.some((o) => Math.abs(o.x - x) < clearWidth && Math.abs(o.y - y) < clearHeight))
      continue
    if (room.obstacles.some((box) => underControl({ x, y }, box, width, height))) continue
    result[i] = { dx: 0, dy: 0 }
    kept.push({ x, y })
  }
  return result
}

/**
 * The rotation of the map's wind arrow, degrees clockwise from north up: where the wind blows
 * *towards* (`direction` is where it comes from, plus 180). Absolute on a map facing north — the
 * relative arrow, the rider's frame, stays in the timeline (plan §4).
 */
export function mapWindRotation(direction: number, bearing = 0): number {
  // The marker stays upright while the map turns: the arrow takes the bearing off
  const angle = (direction + 180 - bearing) % 360
  return Math.round(angle < 0 ? angle + 360 : angle) % 360
}

/** The legend's order: « Dos · Travers · Face ». */
export const WIND_SHARE_ORDER: RelativeWind[] = [
  RelativeWind.TAIL,
  RelativeWind.CROSS,
  RelativeWind.HEAD,
]

/**
 * How much of the leg is ridden with, across and against the wind, metres, in legend order — the
 * server's totals, those of the exposure bar under the forecast. A kind never met is left out.
 */
export function windShares(
  leg: Pick<WeatherLegDto, 'windExposure'>
): { relativeWind: RelativeWind; length: number }[] {
  const lengths: Record<RelativeWind, number> = {
    [RelativeWind.TAIL]: leg.windExposure.tail,
    [RelativeWind.CROSS]: leg.windExposure.cross,
    [RelativeWind.HEAD]: leg.windExposure.head,
  }
  return WIND_SHARE_ORDER.filter((kind) => lengths[kind] > 0).map((relativeWind) => ({
    relativeWind,
    length: lengths[relativeWind],
  }))
}

/**
 * Whether a leg can colour its route by the wind: a forecast (OK or STALE) with at least one
 * checkpoint that carries its weather. NOT_YET_AVAILABLE, NO_LOCATION, OUT_OF_RANGE and
 * UNAVAILABLE offer nothing. A finished or cancelled ride is the page's call.
 */
export function hasWindForecast(leg: WeatherLegDto | undefined): leg is WeatherLegDto {
  return !!leg && hasForecast(leg.status) && leg.checkpoints.some((c) => !!c.weather)
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c])
}

/**
 * The forecast's credit as MapLibre's attribution control takes it — HTML, which it sets as is:
 * the name escaped, the link kept only for an http(s) URL.
 */
export function attributionHtml(attribution: WeatherAttributionDto): string {
  const name = escapeHtml(attribution.name)
  return /^https?:\/\//i.test(attribution.url)
    ? `<a href="${escapeHtml(attribution.url)}" target="_blank" rel="noopener noreferrer">${name}</a>`
    : name
}
