import { readFileSync } from 'node:fs'

/** The tracks of the demo routes, as routed for the seed: `[lng, lat]` points by route key. */
export function demoTrack(key: string): number[][] {
  const file = new URL('../../../.e2e/demo-tracks.json', import.meta.url)
  const tracks = JSON.parse(readFileSync(file, 'utf8')) as Record<
    string,
    { lng: number; lat: number }[]
  >
  return tracks[key].map(({ lng, lat }) => [lng, lat])
}
