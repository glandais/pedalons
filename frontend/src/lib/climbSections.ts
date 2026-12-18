// The detail of a climb (docs/plans/archive/2026-12-16-detail-des-montees.md §3, ledger WEB-339): the sections
// its profile is cut into, the steep stretches inside them, and the part of a track a climb covers.
// The same algorithm, with the same test cases, runs in the app (`climb_sections.dart`).
//
// Distances are metres in the M frame (`point[3]`) of the track that carries the climb, the frame of
// `ClimbDto.startDistance` / `endDistance`; `ClimbRef.offset` turns them into the route's km, to be
// written only (ledger MOB-265). `ClimbPartDto` distances are absolute. Grades are in %.
import type { ClimbDto, TrackDto } from '@/api/dto'
import { chainedDistances } from './weatherOnRoute'

/** A section is never shorter than this, nor than a twentieth of the climb. */
export const SECTION_MIN_FLOOR = 200
/** A section is never longer than this, nor than 2.5 times the minimum. */
export const SECTION_MAX_FLOOR = 500
export const SECTION_MAX_FACTOR = 2.5
/** A stretch is steep when it is this much steeper than its section… */
export const RAMP_EXCESS = 3
/** …and at least this steep, % */
export const RAMP_FLOOR = 6
/** …over at least this length, m. */
export const RAMP_LENGTH = 100
/** At most this many stretches are told. */
export const RAMP_COUNT = 3

export interface ClimbSection {
  from: number
  to: number
  /** Average gradient, %, unrounded. */
  grade: number
}

export interface SteepRamp {
  start: number
  end: number
  maxGrade: number
  /** Where the steepest segment lies (its midpoint). */
  at: number
}

const length = (s: { from: number; to: number }) => s.to - s.from

function merge(a: ClimbSection, b: ClimbSection): ClimbSection {
  const la = length(a)
  const lb = length(b)
  return { from: a.from, to: b.to, grade: (a.grade * la + b.grade * lb) / (la + lb) }
}

/** The grade as written: the nearest integer, halves up; never « -0 ». */
export function roundGrade(grade: number): number {
  return Math.round(grade) || 0
}

/**
 * The sections a climb's profile is cut into (plan §3.1): its parts, merged into stretches of 200 to
 * 500 m (more on a long climb) because the engine's grades on the noisy elevation model are not
 * to be believed at 100 m.
 */
export function climbSections(
  climb: Pick<ClimbDto, 'startDistance' | 'endDistance' | 'averageGradient' | 'parts'>
): ClimbSection[] {
  const S = climb.startDistance
  const E = climb.endDistance
  const min = Math.max(SECTION_MIN_FLOOR, (E - S) / 20)
  const max = Math.max(SECTION_MAX_FLOOR, SECTION_MAX_FACTOR * min)

  const parts: ClimbSection[] = (climb.parts ?? [])
    .map((p) => ({
      from: Math.max(p.startDistance, S),
      to: Math.min(p.endDistance, E),
      grade: p.grade,
    }))
    .filter((p) => length(p) > 0)
    .sort((a, b) => a.from - b.from)
  if (parts.length === 0) return [{ from: S, to: E, grade: climb.averageGradient }]

  const sections: ClimbSection[] = []
  let cur = parts[0]
  for (const p of parts.slice(1)) {
    if (length(cur) < min && length(cur) + length(p) <= max) cur = merge(cur, p)
    else {
      sections.push(cur)
      cur = p
    }
  }
  sections.push(cur)

  for (;;) {
    if (sections.length < 2) break
    const i = sections.findIndex((s) => length(s) < min)
    if (i < 0) break
    let j: number
    if (i === 0) j = 1
    else if (i === sections.length - 1) j = i - 1
    else {
      const before = Math.abs(sections[i - 1].grade - sections[i].grade)
      const after = Math.abs(sections[i + 1].grade - sections[i].grade)
      j = after < before ? i + 1 : i - 1
    }
    const lo = Math.min(i, j)
    sections.splice(lo, 2, merge(sections[lo], sections[lo + 1]))
  }
  return sections
}

/**
 * The stretches of at least 100 m clearly steeper than their section (plan §3.2), read on the
 * smoothed grade the map and the profile draw: `d` the distances of the climb's track, `gPct` the grade
 * of the segment each point starts, %, undefined where unknown. The three most marked, in order.
 */
export function steepRamps(
  d: readonly number[],
  gPct: readonly (number | undefined)[],
  sections: readonly ClimbSection[],
  S: number,
  E: number
): SteepRamp[] {
  interface Run extends SteepRamp {
    excess: number
  }
  const runs: Run[] = []
  const state: { run: Run | null } = { run: null }
  const close = () => {
    if (state.run) runs.push(state.run)
    state.run = null
  }
  for (let i = 0; i < d.length - 1; i++) {
    const a = Math.max(d[i], S)
    const b = Math.min(d[i + 1], E)
    if (b <= a) {
      close()
      continue
    }
    const m = (a + b) / 2
    const k =
      sections.find((s) => s.from <= m && m < s.to) ??
      (sections.length > 0 && m === sections[sections.length - 1].to
        ? sections[sections.length - 1]
        : undefined)
    const g = gPct[i]
    if (!k || g === undefined || !(g >= k.grade + RAMP_EXCESS && g >= RAMP_FLOOR)) {
      close()
      continue
    }
    const excess = g - k.grade
    const open = state.run
    if (open) {
      open.end = b
      if (g > open.maxGrade) {
        open.maxGrade = g
        open.at = m
      }
      open.excess = Math.max(open.excess, excess)
    } else {
      state.run = { start: a, end: b, maxGrade: g, at: m, excess }
    }
  }
  close()
  return runs
    .filter((r) => r.end - r.start >= RAMP_LENGTH)
    .map((r, i) => ({ r, i }))
    .sort((x, y) => y.r.excess - x.r.excess || x.r.start - y.r.start || x.i - y.i)
    .slice(0, RAMP_COUNT)
    .map(({ r }) => r)
    .sort((a, b) => a.start - b.start)
    .map(({ start, end, maxGrade, at }) => ({ start, end, maxGrade, at }))
}

export interface ClimbRef {
  /** 1-based, in the order of the tracks' climbs: the number the list shows and the URL carries. */
  number: number
  trackIndex: number
  climb: ClimbDto
  /**
   * What turns a distance of the climb's track into the route's, as the API counts it: the tracks
   * end to end, the gap between them counting for nothing. For labels only: sections, steep
   * stretches, surface and zoom read the track's own frame (ledger MOB-265).
   */
  offset: number
}

export function climbRefs(tracks: readonly TrackDto[] | undefined): ClimbRef[] {
  const refs: ClimbRef[] = []
  if (!tracks?.some((track) => track.climbs?.length)) return refs
  const chained = chainedDistances([...tracks])
  tracks.forEach((track, trackIndex) => {
    const offset = (chained[trackIndex][0] ?? 0) - (track.line.coordinates[0]?.[3] ?? 0)
    for (const climb of track.climbs ?? []) {
      refs.push({ number: refs.length + 1, trackIndex, climb, offset })
    }
  })
  return refs
}

export interface ClimbPoint {
  /** Metres, in the track's M frame. */
  d: number
  /** Altitude, m; undefined where unknown. */
  z: number | undefined
  lon: number
  lat: number
}

function toPoint(c: number[]): ClimbPoint {
  return { d: c[3], z: Number.isFinite(c[2]) ? c[2] : undefined, lon: c[0], lat: c[1] }
}

function lerp(a: ClimbPoint, b: ClimbPoint, m: number): ClimbPoint {
  const span = b.d - a.d
  const f = span > 0 ? Math.min(1, Math.max(0, (m - a.d) / span)) : 0
  return {
    d: m,
    z: a.z !== undefined && b.z !== undefined ? a.z + (b.z - a.z) * f : undefined,
    lon: a.lon + (b.lon - a.lon) * f,
    lat: a.lat + (b.lat - a.lat) * f,
  }
}

/** The first index whose distance (M, column 3) is at least `m`; the length when none is. */
function lowerBound(coords: readonly number[][], m: number): number {
  let lo = 0
  let hi = coords.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (coords[mid][3] < m) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * The points of a track within [S, E], the two ends interpolated on the segment that holds them.
 * Only the points inside are converted: the track is searched, not mapped (a route has thousands).
 */
export function climbPoints(track: Pick<TrackDto, 'line'>, S: number, E: number): ClimbPoint[] {
  const coords = track.line.coordinates
  if (coords.length === 0 || E <= S) return []
  const at = (m: number): ClimbPoint => {
    const next = lowerBound(coords, m)
    if (next >= coords.length) return { ...toPoint(coords[coords.length - 1]), d: m }
    if (next === 0 || coords[next][3] === m) return { ...toPoint(coords[next]), d: m }
    return lerp(toPoint(coords[next - 1]), toPoint(coords[next]), m)
  }
  const result: ClimbPoint[] = [at(S)]
  for (let i = lowerBound(coords, S); i < coords.length && coords[i][3] < E; i++) {
    if (coords[i][3] > S) result.push(toPoint(coords[i]))
  }
  result.push(at(E))
  return result
}

/** The altitude at `m` between the points; undefined without one. */
export function elevationAt(points: readonly ClimbPoint[], m: number): number | undefined {
  return interpolated(points, m)?.z
}

/** The position at `m` (the summit at E) as [lon, lat]; undefined without points. */
export function pointAt(points: readonly ClimbPoint[], m: number): [number, number] | undefined {
  const p = interpolated(points, m)
  return p && [p.lon, p.lat]
}

function interpolated(points: readonly ClimbPoint[], m: number): ClimbPoint | undefined {
  if (points.length === 0) return undefined
  const next = points.findIndex((p) => p.d >= m)
  if (next < 0) return points[points.length - 1]
  if (next === 0 || points[next].d === m) return points[next]
  return lerp(points[next - 1], points[next], m)
}

/** The stretch of a route (m) the map and the profile zoom on, e.g. an open climb's. */
export interface ClimbFocus {
  min: number
  max: number
  trackIndex?: number
}

/** The least margin (m) the zoom on a climb leaves on each side. */
export const CLIMB_FOCUS_MIN_MARGIN = 300

/**
 * The zoom on a climb: a margin of 5 % of the climb around it (at least a few hundred metres, so a
 * short one is not on the edge), kept inside the route.
 */
export function climbFocusRange(ref: ClimbRef, routeDistance: number): ClimbFocus {
  const { startDistance: S, endDistance: E } = ref.climb
  const margin = Math.max(CLIMB_FOCUS_MIN_MARGIN, 0.05 * (E - S))
  return {
    min: Math.max(0, S - margin),
    max: Math.min(routeDistance, E + margin),
    trackIndex: ref.trackIndex,
  }
}
