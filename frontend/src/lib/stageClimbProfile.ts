// The profile of a trip's stages end to end, with their climbs marked (ledger WEB-340, plan
// docs/plans/archive/2026-12-16-montees-sorties-voyages.md §2). Pure: the component only draws it.
import type { RouteDetailDto } from '@/api/dto'
import { sampleProfile } from '@/components/route/profileSampling'
import { climbRefs, type ClimbRef } from './climbSections'
import { chainedDistances } from './weatherOnRoute'

export interface StageProfileInput {
  id: string
  slug: string
  /** Undefined while its lot has not loaded, or for a stage without a route. */
  route?: Pick<RouteDetailDto, 'tracks'>
}

export interface ProfileStage {
  id: string
  slug: string
  /** Metres from the start of the first stage drawn. */
  from: number
  to: number
}

export interface ProfileClimb {
  stageId: string
  stageSlug: string
  ref: ClimbRef
  from: number
  to: number
}

export interface StageClimbProfile {
  length: number
  /** The stages drawn: route loaded, at least two points with an altitude. */
  stages: ProfileStage[]
  /** Thinned for drawing; `stage` is an index of `stages`. */
  points: { d: number; z: number; stage: number }[]
  climbs: ProfileClimb[]
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

export function stageClimbProfile(stages: readonly StageProfileInput[]): StageClimbProfile {
  const drawn: ProfileStage[] = []
  const xs: number[] = []
  const zs: number[] = []
  const owners: number[] = []
  const climbs: ProfileClimb[] = []
  let offset = 0

  for (const stage of stages) {
    const tracks = stage.route?.tracks
    if (!tracks?.length) continue
    const chained = chainedDistances(tracks)
    const length = Math.max(0, ...chained.map((d) => d[d.length - 1] ?? 0))
    if (length <= 0) continue
    const stageXs: number[] = []
    const stageZs: number[] = []
    tracks.forEach((track, t) => {
      track.line.coordinates.forEach((coord, i) => {
        const z = coord[2]
        if (typeof z === 'number' && Number.isFinite(z)) {
          stageXs.push(offset + chained[t][i])
          stageZs.push(z)
        }
      })
    })
    if (stageXs.length < 2) continue

    const index = drawn.length
    const from = offset
    const to = offset + length
    drawn.push({ id: stage.id, slug: stage.slug, from, to })
    for (let i = 0; i < stageXs.length; i++) {
      xs.push(stageXs[i])
      zs.push(stageZs[i])
      owners.push(index)
    }
    for (const ref of climbRefs(tracks)) {
      const track = tracks[ref.trackIndex]
      const first = track.line.coordinates[0]?.[3] ?? 0
      const base = from + (chained[ref.trackIndex][0] ?? 0)
      climbs.push({
        stageId: stage.id,
        stageSlug: stage.slug,
        ref,
        from: clamp(base + (ref.climb.startDistance - first), from, to),
        to: clamp(base + (ref.climb.endDistance - first), from, to),
      })
    }
    offset = to
  }

  const kept = sampleProfile(xs, zs, owners)
  return {
    length: offset,
    stages: drawn,
    points: kept.map((i) => ({ d: xs[i], z: zs[i], stage: owners[i] })),
    climbs,
  }
}

/** The trip's climbs, over every stage whose route is loaded (an altitude-less one included). */
export function tripClimbSummary(stages: readonly StageProfileInput[]): {
  climbs: number
  named: number
  gain: number
} {
  let climbs = 0
  let named = 0
  let gain = 0
  for (const stage of stages) {
    for (const { climb } of climbRefs(stage.route?.tracks)) {
      climbs += 1
      if (climb.name) named += 1
      gain += climb.elevationGain
    }
  }
  return { climbs, named, gain }
}
