// Shared by scripts/check-map-colors.mjs and scripts/generate-map-colors.mjs: loads the map
// palette sources and resolves a colour the same way for the checker and the generator.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const libDir = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(libDir, '..', '..')
const frontendReq = createRequire(path.join(repoRoot, 'frontend', 'package.json'))
export const YAML = frontendReq('yaml')
const { DEFAULT_THEME } = frontendReq('@mantine/core')

const read = (file) => YAML.parse(readFileSync(path.join(repoRoot, 'contracts', file), 'utf8'))

/** The three YAML sources of the map palette. */
export function loadMapPalette() {
  return {
    palette: read('map-colors.yaml'),
    brand: read('brand-colors.yaml'),
    samples: read('map-basemap-samples.yaml'),
  }
}

/** `#rrggbb` (or `#rrggbbaa`) as is, or `family.shade` resolved on the Mantine palettes the web theme uses. */
export function resolveColor(value) {
  if (typeof value !== 'string') throw new Error(`unknown colour token: ${value}`)
  if (value.startsWith('#')) return value
  const [family, shade] = value.split('.')
  const hex = DEFAULT_THEME.colors[family]?.[Number(shade)]
  if (!hex) throw new Error(`unknown colour token: ${value}`)
  return hex
}

/** Every colour a tone defines, flattened to `role` / `set.key` → hex. */
export function colorsOf(tone) {
  const out = {}
  for (const [role, value] of Object.entries(tone.roles)) out[role] = resolveColor(value)
  for (const [set, values] of Object.entries(tone.sets)) {
    if (Array.isArray(values)) values.forEach((v, i) => (out[`${set}.${i}`] = resolveColor(v)))
    else for (const [k, v] of Object.entries(values)) out[`${set}.${k}`] = resolveColor(v)
  }
  for (const stop of tone.slope.stops) out[`slope.${stop.grade}%`] = resolveColor(stop.color)
  out['slope.neutral'] = resolveColor(tone.slope.neutral)
  for (const stop of tone.heat?.stops ?? []) out[`heat.${stop.rides}`] = resolveColor(stop.color)
  return out
}
