import type {
  RouteRetouchOfferDto,
  RouteRetouchResponse,
  RetouchedRouteDto,
} from '../../src/api/dto'
import { encode2 } from '../../src/lib/polyline.ts'
import { demoTrack, lengthM, metres, routeStats } from './tracks.ts'

/**
 * « Ajuster la distance » on the lake's loop (« Retoucher un parcours »): the stack's engine has no
 * graph. Its proposal is the lake's loop with the stretch the demo club's Forclaz loop makes instead
 * (the same splice the engine makes), on roads the demo clubs ride: the rest is the lake's own
 * points, in the lake's direction. Figures follow the routes as the stack stored them (`routeStats`),
 * and the geometry. Node reads this file as it is (answers.ts): type-only syntax.
 */

/** Distance along `line` at each of its points. */
function along(line: number[][]) {
  const out = [0]
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + metres(line[i - 1], line[i]))
  return out
}

function plan() {
  const lake = demoTrack('lac')
  const forclaz = demoTrack('forclaz')
  const lakeStats = routeStats('lac', { distanceM: Math.round(lengthM(lake)), ascentM: 295 })
  const forclazStats = routeStats('forclaz', {
    distanceM: Math.round(lengthM(forclaz)),
    ascentM: 1070,
  })
  const near = (p: number[]) => lake.some((q) => metres(p, q) < 120)
  // The first and last points of the Forclaz loop away from the lake's.
  const startIndex = forclaz.findIndex((p, i) => i > 0 && !near(p))
  const endIndex = forclaz.length - 1 - [...forclaz].reverse().findIndex((p) => !near(p))
  const onLake = (p: number[]) =>
    lake.reduce((best, q, i) => (metres(p, q) < metres(p, lake[best]) ? i : best), 0)
  const entry = onLake(forclaz[startIndex - 1])
  const exit = onLake(forclaz[endIndex + 1])
  // The two loops may run opposite ways: the new stretch is laid in the lake's direction.
  const away = forclaz.slice(startIndex, endIndex + 1)
  const [from, to, stretch] =
    entry <= exit ? [entry, exit, away] : [exit, entry, [...away].reverse()]
  const line = [...lake.slice(0, from + 1), ...stretch, ...lake.slice(to)]
  const scale = lakeStats.distanceM / lengthM(lake)
  const lakeAlong = along(lake)
  const fromM = Math.round(lakeAlong[from] * scale)
  const toM = Math.round(lakeAlong[to] * scale)
  const newM = Math.round(lengthM([lake[from], ...stretch, lake[to]]) * scale)
  const distanceM = lakeStats.distanceM - (toM - fromM) + newM
  const keptShare = 1 - (toM - fromM) / lakeStats.distanceM
  const ascentM = Math.round(
    lakeStats.ascentM * keptShare +
      forclazStats.ascentM * (lengthM([forclaz[startIndex - 1], ...away]) / lengthM(forclaz))
  )
  return {
    line,
    original: lakeStats,
    fromM,
    toM,
    newM,
    distanceM,
    ascentM,
    keptShare,
    startIndex: from + 1,
    endIndex: from + stretch.length,
  }
}

/** The distance the scenario asks for, in km: the proposal's own, rounded. */
export const retouchTargetKm = () => Math.round(plan().distanceM / 1000)

export const retouchOffer = (): RouteRetouchOfferDto => {
  const { original } = plan()
  return {
    available: true,
    operations: ['RESIZE', 'MOVE_END'],
    originalDistanceM: original.distanceM,
    minDistanceKm: Math.ceil(original.distanceM / 100 / 2) / 10,
    maxDistanceKm: Math.floor((original.distanceM / 100) * 1.5) / 10,
    minChangeKm: 2,
    maxChangeShare: 0.5,
    endSnapM: 300,
    proposalsMax: 3,
    rideType: 'ROAD',
  }
}

export function retouchProposals(): RouteRetouchResponse {
  const p = plan()
  const lons = p.line.map(([lng]) => lng)
  const lats = p.line.map(([, lat]) => lat)
  const candidate: RetouchedRouteDto = {
    polyline: encode2(p.line),
    fingerprint: encode2(p.line).slice(0, 16),
    distanceM: p.distanceM,
    ascentM: p.ascentM,
    descentM: p.ascentM,
    kind: 'LENGTHEN',
    keptShare: Math.round(p.keptShare * 100) / 100,
    unmatchedM: 0,
    changed: {
      fromM: p.fromM,
      toM: p.toM,
      newM: p.newM,
      startIndex: p.startIndex,
      endIndex: p.endIndex,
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
    originalDistanceM: p.original.distanceM,
    originalAscentM: p.original.ascentM,
    originalDescentM: p.original.ascentM,
    targetDistanceM: retouchTargetKm() * 1000,
    candidates: [candidate],
  }
}
