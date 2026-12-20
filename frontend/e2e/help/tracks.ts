import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

/** The tracks of the demo routes, as routed for the seed: `[lng, lat]` points by route key. */
export function demoTrack(key: string): number[][] {
  const file = new URL('../../../.e2e/demo-tracks.json', import.meta.url)
  const tracks = JSON.parse(readFileSync(file, 'utf8')) as Record<
    string,
    { lng: number; lat: number }[]
  >
  return tracks[key].map(({ lng, lat }) => [lng, lat])
}

/** Metres between two `[lng, lat]` points. */
export const metres = (a: number[], b: number[]) =>
  Math.hypot((b[0] - a[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180), (b[1] - a[1]) * 110_540)

/** Length of a `[lng, lat]` line, in metres. */
export const lengthM = (line: number[][]) =>
  line.reduce((sum, point, i) => (i === 0 ? 0 : sum + metres(line[i - 1], point)), 0)

export interface RouteStats {
  distanceM: number
  ascentM: number
}

const STATS_FILE = new URL('../../../.e2e/help-route-stats.json', import.meta.url)

/**
 * A demo route's distance and climb as the stack stored them (the elevation is computed by the
 * backend, the seed's tracks carry none): left by a scenario that read the route (`recordRoute`),
 * for the answers that show the route's figures. `fallback` when none has run yet.
 */
export function routeStats(key: string, fallback: RouteStats): RouteStats {
  try {
    const all = JSON.parse(readFileSync(STATS_FILE, 'utf8')) as Record<string, RouteStats>
    return all[key] ?? fallback
  } catch {
    return fallback
  }
}

export function recordRoute(key: string, stats: RouteStats) {
  let all: Record<string, RouteStats> = {}
  try {
    all = JSON.parse(readFileSync(STATS_FILE, 'utf8')) as Record<string, RouteStats>
  } catch {
    // none yet
  }
  mkdirSync(new URL('.', STATS_FILE), { recursive: true })
  writeFileSync(STATS_FILE, JSON.stringify({ ...all, [key]: stats }))
}
