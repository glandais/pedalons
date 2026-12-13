import type {
  RouteRetouchOfferDto,
  RouteRetouchResponse,
  RetouchedRouteDto,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline.ts'
import { demoTrack } from './tracks.ts'

/**
 * « Ajuster la distance » on the lake's loop (« Retoucher un parcours »): the stack's engine has no
 * graph. Its proposal is the demo club's own Forclaz loop, which leaves the lake's east shore for the
 * col and comes back to it: the same splice the engine makes, on roads the demo clubs ride. Node
 * reads this file as it is (answers.ts): type-only syntax.
 */

const ORIGINAL_M = 40_900
const TARGET_KM = 55

const metres = (a: number[], b: number[]) =>
  Math.hypot((b[0] - a[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180), (b[1] - a[1]) * 110_540)

/** Distance along `line` at each of its points, scaled to `total`. */
function along(line: number[][], total: number) {
  const out = [0]
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + metres(line[i - 1], line[i]))
  const scale = total / out[out.length - 1]
  return out.map((d) => d * scale)
}

export const retouchOffer = (): RouteRetouchOfferDto => ({
  available: true,
  operations: ['RESIZE', 'MOVE_END'],
  originalDistanceM: ORIGINAL_M,
  minDistanceKm: 20.5,
  maxDistanceKm: 61.3,
  minChangeKm: 2,
  maxChangeShare: 0.5,
  endSnapM: 300,
  proposalsMax: 3,
  rideType: 'ROAD',
})

export function retouchProposals(): RouteRetouchResponse {
  const lake = demoTrack('lac')
  const forclaz = demoTrack('forclaz')
  const near = (p: number[]) => lake.some((q) => metres(p, q) < 120)
  // The first and last points of the Forclaz loop away from the lake's.
  const startIndex = forclaz.findIndex((p, i) => i > 0 && !near(p))
  const endIndex = forclaz.length - 1 - [...forclaz].reverse().findIndex((p) => !near(p))
  const onLake = (p: number[]) =>
    lake.reduce((best, q, i) => (metres(p, q) < metres(p, lake[best]) ? i : best), 0)
  const lakeAlong = along(lake, ORIGINAL_M)
  const lons = forclaz.map(([lng]) => lng)
  const lats = forclaz.map(([, lat]) => lat)
  // The lake's loop runs the other way round: the replaced stretch is between the two ends.
  const [fromM, toM] = [
    lakeAlong[onLake(forclaz[startIndex - 1])],
    lakeAlong[onLake(forclaz[endIndex + 1])],
  ]
    .map(Math.round)
    .sort((a, b) => a - b)
  // The new stretch is what makes up the distance: the rest is the lake's, unchanged.
  const newM = 55_400 - (ORIGINAL_M - (toM - fromM))
  const candidate: RetouchedRouteDto = {
    polyline: encode2(forclaz),
    distanceM: 55_400,
    ascentM: 1070,
    descentM: 1070,
    kind: 'LENGTHEN',
    keptShare: Math.round((1 - (toM - fromM) / ORIGINAL_M) * 100) / 100,
    unmatchedM: 0,
    changed: {
      fromM,
      toM,
      newM,
      startIndex,
      endIndex,
      teamShare: 0.71,
      unpavedShare: 0,
      crossings: 0,
    },
    bounds: {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    },
  }
  return {
    operation: 'RESIZE',
    originalDistanceM: ORIGINAL_M,
    originalAscentM: 295,
    originalDescentM: 295,
    targetDistanceM: TARGET_KM * 1000,
    candidates: [candidate],
  }
}
