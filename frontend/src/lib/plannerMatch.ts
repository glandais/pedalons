// « Inverser le sens » and « Aller-retour » re-fitted on the road network (docs/LEDGER_*.md WEB-350,
// docs/plans/archive/2026-12-21-inverser-recalage.md lot 3): the trace the other way is asked of
// `POST /api/router/match`, which fits it on the graph of the Pédalons engine so that it can be
// ridden that way, and flags what it could not make legal. The geometry-only reversal of
// `lib/planner.ts` stays the fallback, whatever goes wrong.
//
// A straight line drawn on purpose is never sent: only the runs between the straight lines are, as
// at most eight lines. What the engine does not take (a run too short, too big, past the eight)
// stays as the reversed geometry. Every fitted line becomes an imported source exactly as a GPX
// file does (`sourceFromImport`), so what is saved, simplified and measured is what the planner
// already knows how to do with an import.
import { ErrorCode, RouterProfile } from '@/api/dto'
import type { RouteMatchFlagKind, RouteMatchResponse, RouteMatchTrack } from '@/api/dto'
import { apiErrorCode } from '@/lib/apiError'
import { distance } from '@/components/map/mapUtils'
import {
  createPoint,
  isPlannedEdge,
  joinWayBack,
  outAndBack,
  reverseRoute,
  reversedTrace,
  simplifySpans,
  sourceFromImport,
  type PlannerSource,
  type Route,
  type RoutePoint,
} from '@/lib/planner'
import { MAX_PLANNER_SOURCES } from '@/lib/plannerState'
import { decode2, encode2 } from '@/lib/polyline'

/** Lines in one request (`RouteMatchRequest.lines`). */
export const MATCH_MAX_LINES = 8
/** A run shorter than this is not worth a request: it stays as geometry. */
export const MATCH_MIN_RUN_METERS = 30
/** Characters of one encoded line (`RouteMatchRequest.lines` items). */
export const MATCH_MAX_LINE_CHARS = 60_000
/** An end of the result this near the control point it stands for is that control point. */
export const MATCH_KEEP_END_METERS = 5
/** A control point of a fitted run is carried onto the new track when it is this near it. */
export const MATCH_ANCHOR_METERS = 50
/** An end of a fitted line farther than this from the one asked for is a line fitted elsewhere. */
export const MATCH_MAX_END_GAP_METERS = 150

/** A maximal run of edges that are not straight lines, in the points of the reversed trace. */
export interface MatchRun {
  /** Index of its first point in the reversed points. */
  from: number
  /** Index of its last point. */
  to: number
  /** Length, in metres. */
  length: number
  /** The points of the run as an encoded polyline, what is sent. */
  line: string
}

/** A stretch of a fitted line the engine points at, with its own geometry (`RouteMatchFlag`). */
export interface MatchFlag {
  kind: RouteMatchFlagKind
  /** [lng, lat] of the stretch. */
  line: number[][]
  lengthM: number
  addedM?: number
}

/** What a gesture did on the network, for the view to tell. */
export interface MatchOutcome {
  /** What the engine flags, in the order of the trace. */
  flags: MatchFlag[]
  /** Runs re-fitted on the network. 0: the gesture is the geometry-only reversal. */
  fitted: number
  /** Runs kept as the reversed geometry, one-way streets unchecked (straight lines not counted). */
  kept: number
}

/** The profiles the engine fits lines for: the bicycle ones (`RouteMatchRequest.profile`). */
export function isMatchProfile(profile: RouterProfile): boolean {
  return (
    profile === RouterProfile.BIKE ||
    profile === RouterProfile.FASTBIKE ||
    profile === RouterProfile.GRAVEL ||
    profile === RouterProfile.MTB
  )
}

/** The runs of `reversed`, cut at every straight line (an edge whose arrival point is `direct`). */
export function matchRuns(reversed: readonly RoutePoint[]): MatchRun[] {
  const runs: MatchRun[] = []
  let from = -1
  let length = 0
  const close = (to: number) => {
    if (from < 0) return
    const line = encode2(reversed.slice(from, to + 1).map((p) => [p.lng, p.lat]))
    runs.push({ from, to, length, line })
    from = -1
    length = 0
  }
  for (let k = 1; k < reversed.length; k++) {
    if (reversed[k].direct) {
      close(k - 1)
      continue
    }
    if (from < 0) from = k - 1
    length += distance(reversed[k - 1].lng, reversed[k - 1].lat, reversed[k].lng, reversed[k].lat)
  }
  close(reversed.length - 1)
  return runs
}

/** The runs to send and the ones to keep as geometry. */
export interface MatchPlan {
  /** In the order of the trace; at most {@link MATCH_MAX_LINES}. */
  matched: MatchRun[]
  kept: MatchRun[]
}

/**
 * What is sent: the runs worth it (30 m at least, a line the request accepts), the longest eight at
 * most, and only as many as the saved state can hold sources (`room`: a stretch kept as geometry is
 * a source of its own, so one place is left for it as soon as there is one).
 */
export function planMatch(reversed: readonly RoutePoint[], room: number): MatchPlan {
  const runs = matchRuns(reversed)
  const eligible = runs
    .filter((r) => r.length >= MATCH_MIN_RUN_METERS && r.line.length <= MATCH_MAX_LINE_CHARS)
    .sort((a, b) => b.length - a.length)
  let cap = Math.max(0, Math.min(MATCH_MAX_LINES, room))
  if (Math.min(cap, eligible.length) < runs.length) {
    cap = Math.max(0, Math.min(MATCH_MAX_LINES, room - 1))
  }
  const matched = eligible.slice(0, cap).sort((a, b) => a.from - b.from)
  return { matched, kept: runs.filter((r) => !matched.includes(r)) }
}

/** A refusal the user must read, which the geometry must not hide: the plan's quota and the day's cap. */
export function isMatchRefusal(error: unknown): boolean {
  const code = apiErrorCode(error)
  return code === ErrorCode.PLANNER_QUOTA_REACHED || code === ErrorCode.ROUTING_DAILY_LIMIT_REACHED
}

/** Sends lines to `POST /api/router/match`; the planner supplies its profile, team and transport. */
export type MatchAsk = (lines: string[], signal: AbortSignal) => Promise<RouteMatchResponse>

/** What a gesture produced: the route, the sources to add to the editor's (in order) and what to tell. */
export interface MatchedRoute {
  route: Route
  /** To append to the editor's sources, the first at index `sourceId` (never part of the history). */
  sources: PlannerSource[]
  outcome: MatchOutcome
}

const plain = (p: RoutePoint): RoutePoint => {
  const q: RoutePoint = { ...p, manual: true, imported: false }
  delete q.sourceId
  delete q.sourceIdx
  delete q.importAscend
  return q
}

/**
 * The reversed trace with the fitted runs in place of the geometry of theirs. `reversed` and
 * `geometry` come from `reversedTrace`; `planned[k]` tells whether the edge arriving at its k-th
 * point was calculated by the planner (the quota rule: a fitted source that holds such a leg is
 * `generated`). Throws on a response that does not fit the request: the caller falls back.
 */
function applyMatch(input: {
  reversed: RoutePoint[]
  geometry: PlannerSource
  sourceId: number
  plan: MatchPlan
  tracks: RouteMatchTrack[]
  planned: boolean[]
  /** The first point stays where it is (the turning point of an out-and-back). */
  keepFirst: boolean
}): {
  points: RoutePoint[]
  sources: PlannerSource[]
  flags: MatchFlag[]
  /** Each fitted track, from its first to its last point: what is simplified. */
  spans: { start: RoutePoint; end: RoutePoint }[]
} {
  const { reversed, plan, tracks, planned, keepFirst } = input
  if (tracks.length !== plan.matched.length) throw new Error('match: one track per line expected')
  const needsGeometry = plan.kept.length > 0
  const firstMatchedId = input.sourceId + (needsGeometry ? 1 : 0)
  const inKept = new Array<boolean>(reversed.length).fill(false)
  for (const run of plan.kept) for (let k = run.from; k <= run.to; k++) inKept[k] = true
  const plannedIn = (from: number, to: number) => {
    for (let k = from + 1; k <= to; k++) if (planned[k]) return true
    return false
  }

  const matchedSources: PlannerSource[] = []
  const spans: { start: RoutePoint; end: RoutePoint }[] = []
  const flags: MatchFlag[] = []
  const byFrom = new Map(plan.matched.map((run, j) => [run.from, j]))
  const points: RoutePoint[] = []
  let k = 0
  while (k < reversed.length) {
    const j = byFrom.get(k)
    if (j === undefined) {
      points.push(inKept[k] ? reversed[k] : plain(reversed[k]))
      k++
      continue
    }
    const run = plan.matched[j]
    const track = tracks[j]
    const source = sourceFromImport(track.track)
    const last = source.coords.length - 1
    // The ends snap to the road, except where the control point is a few metres from it (no micro
    // edge) or must not move (the turning point). The elevation stays the engine's.
    const ends: [number, RoutePoint, boolean][] = [
      [0, reversed[run.from], run.from === 0 && keepFirst],
      [last, reversed[run.to], false],
    ]
    for (const [at, wanted, pinned] of ends) {
      const [lng, lat, ele] = source.coords[at]
      const gap = distance(lng, lat, wanted.lng, wanted.lat)
      if (gap > MATCH_MAX_END_GAP_METERS) throw new Error('match: a line fitted elsewhere')
      if (pinned || gap <= MATCH_KEEP_END_METERS) {
        source.coords[at] =
          ele === undefined ? [wanted.lng, wanted.lat] : [wanted.lng, wanted.lat, ele]
      }
    }
    if (plannedIn(run.from, run.to)) source.generated = true
    const id = firstMatchedId + j
    const own = source.coords.map((c, i) => {
      const p = createPoint(c[0], c[1], c[2], true)
      p.sourceId = id
      p.sourceIdx = i
      p.importAscend = source.cumul[i] * source.ascendScale
      return p
    })
    // The control points of the run that the new track passes near stay control points
    for (let m = run.from + 1; m < run.to; m++) {
      if (!reversed[m].manual) continue
      let best = -1
      let bestGap = MATCH_ANCHOR_METERS
      for (let i = 1; i < last; i++) {
        const gap = distance(own[i].lng, own[i].lat, reversed[m].lng, reversed[m].lat)
        if (gap <= bestGap) {
          best = i
          bestGap = gap
        }
      }
      if (best >= 0) own[best].manual = true
    }
    own[0].manual = true
    own[last].manual = true
    // The edge into a run that follows a straight line is that straight line
    own[0].direct = run.from > 0
    matchedSources.push(source)
    spans.push({ start: own[0], end: own[last] })
    for (const f of track.flags) {
      flags.push({
        kind: f.kind,
        line: decode2(f.line),
        lengthM: f.lengthM,
        ...(f.addedM !== undefined && { addedM: f.addedM }),
      })
    }
    points.push(...own)
    k = run.to + 1
  }

  const sources: PlannerSource[] = []
  if (needsGeometry) {
    const geometry = { ...input.geometry }
    delete geometry.generated
    if (plan.kept.some((run) => plannedIn(run.from, run.to))) geometry.generated = true
    sources.push(geometry)
  }
  sources.push(...matchedSources)
  return { points, sources, flags, spans }
}

/** Which gesture: the whole trace the other way, or the way back added after it. */
export type MatchGesture = 'reverse' | 'outAndBack'

/**
 * « Inverser le sens » and « Aller-retour » (WEB-350), fitted on the network when `ask` is given and
 * the engine answers, the reversed geometry otherwise. Of an out-and-back only the way back is
 * asked; the way out is never touched. Nothing is stored: the caller appends `sources` to its own
 * once the gesture went through. A failure falls back on the geometry, except a cancellation and the
 * refusals of {@link isMatchRefusal}, which are rethrown with the route left as it was.
 */
export async function reverseOnNetwork(
  gesture: MatchGesture,
  route: Route,
  sources: readonly PlannerSource[],
  sourceId: number,
  ask: MatchAsk | undefined,
  signal: AbortSignal
): Promise<MatchedRoute> {
  signal.throwIfAborted()
  const geometric = (kept: number): MatchedRoute => {
    const { route: next, source } =
      gesture === 'reverse'
        ? reverseRoute(route, sourceId, sources)
        : outAndBack(route, sourceId, sources)
    return { route: next, sources: [source], outcome: { flags: [], fitted: 0, kept } }
  }
  const { points: reversed, source: geometry } = reversedTrace(
    route.points,
    sourceId,
    gesture === 'outAndBack',
    sources
  )
  const runs = matchRuns(reversed)
  if (!ask) return geometric(runs.length)

  // The sources the way out keeps count against the 8 a state carries
  const referenced = gesture === 'outAndBack' ? referencedSources(route) : 0
  const plan = planMatch(reversed, MAX_PLANNER_SOURCES - referenced)
  if (plan.matched.length === 0) return geometric(runs.length)

  try {
    const response = await ask(
      plan.matched.map((run) => run.line),
      signal
    )
    signal.throwIfAborted()
    const n = route.points.length
    // The edge arriving at the k-th reversed point is the one that arrived at points[n - k]
    const planned = reversed.map((_, k) => k > 0 && isPlannedEdge(route.points, n - k, sources))
    const applied = applyMatch({
      reversed,
      geometry,
      sourceId,
      plan,
      tracks: response.tracks,
      planned,
      keepFirst: gesture === 'outAndBack',
    })
    const reversedRoute = simplifySpans(applied.points, applied.spans)
    const next = gesture === 'outAndBack' ? joinWayBack(route, reversedRoute.points) : reversedRoute
    return {
      route: next,
      sources: applied.sources,
      outcome: { flags: applied.flags, fitted: plan.matched.length, kept: plan.kept.length },
    }
  } catch (e) {
    if (signal.aborted || isMatchRefusal(e)) throw e
    return geometric(runs.length)
  }
}

/** The number of sources the points of a route come from. */
export function referencedSources(route: Route): number {
  return new Set(route.points.map((p) => p.sourceId).filter((id) => id !== undefined)).size
}
