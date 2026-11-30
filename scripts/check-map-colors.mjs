#!/usr/bin/env node
// Checks that the map trace palette (contracts/map-colors.yaml) stays legible on every basemap
// (contracts/map-basemap-samples.yaml): each colour against the basemap areas and line features it
// is drawn over, against its own casing, and against the other colours shown on the same map.
//
//   node scripts/check-map-colors.mjs            # report, exit 1 on an error
//   node scripts/check-map-colors.mjs --verbose  # also print every measure
//
// Distances are CIEDE2000 (ΔE00: ~2 just noticeable, ~10 clearly different, ~20+ distinct hues at a
// glance); contrast is the WCAG ratio. Colour-vision deficiency is simulated with Machado et al.
// (2009), severity 1.0, for protanopia and deuteranopia.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { contrast, dE, dEcvd } from './lib/color-math.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')
const frontendReq = createRequire(path.join(repoRoot, 'frontend', 'package.json'))
const YAML = frontendReq('yaml')
const { DEFAULT_THEME } = frontendReq('@mantine/core')
const verbose = process.argv.includes('--verbose')

const palette = YAML.parse(
  readFileSync(path.join(repoRoot, 'contracts', 'map-colors.yaml'), 'utf8')
)
const brand = YAML.parse(
  readFileSync(path.join(repoRoot, 'contracts', 'brand-colors.yaml'), 'utf8')
)
const samples = YAML.parse(
  readFileSync(path.join(repoRoot, 'contracts', 'map-basemap-samples.yaml'), 'utf8')
)

// ---------------------------------------------------------------------------------------------
// Checks

const T = palette.thresholds
const errors = []
const warnings = []
const lines = []
const fmt = (n) => n.toFixed(1)

/** `#rrggbb`, or `family.shade` resolved on the Mantine palettes the web theme uses. */
function resolve(value) {
  if (value.startsWith('#')) return value
  const [family, shade] = value.split('.')
  const hex = DEFAULT_THEME.colors[family]?.[Number(shade)]
  if (!hex) throw new Error(`unknown colour token: ${value}`)
  return hex
}

/** Every colour a tone defines, flattened to `role` / `set.key` → hex. */
function colorsOf(tone) {
  const out = {}
  for (const [role, value] of Object.entries(tone.roles)) out[role] = resolve(value)
  for (const [set, values] of Object.entries(tone.sets)) {
    if (Array.isArray(values)) values.forEach((v, i) => (out[`${set}.${i}`] = resolve(v)))
    else for (const [k, v] of Object.entries(values)) out[`${set}.${k}`] = resolve(v)
  }
  for (const stop of tone.slope.stops) out[`slope.${stop.grade}%`] = resolve(stop.color)
  out['slope.neutral'] = resolve(tone.slope.neutral)
  return out
}

// 0. The aligned sets use the badge families of brand-colors.yaml, value for value.
for (const [toneName, tone] of Object.entries(palette.tones)) {
  for (const [set, enumName] of Object.entries(palette.aligned)) {
    const families = brand.enums[enumName]?.values
    if (!families) {
      errors.push(`aligned.${set} : énumération ${enumName} absente de brand-colors.yaml`)
      continue
    }
    const values = tone.sets[set] ?? {}
    for (const key of new Set([...Object.keys(families), ...Object.keys(values)])) {
      const value = values[key]
      if (value === undefined)
        errors.push(`${toneName} ${set}.${key} : manque (${enumName} le définit)`)
      else if (!(key in families)) errors.push(`${toneName} ${set}.${key} : absent de ${enumName}`)
      else if (value.startsWith('#'))
        errors.push(`${toneName} ${set}.${key} : écrire famille.nuance, pas ${value}`)
      else if (value.split('.')[0] !== families[key])
        errors.push(
          `${toneName} ${set}.${key} : famille ${value.split('.')[0]}, ${enumName} dit ${families[key]}`
        )
    }
  }
}

/** Colours drawn as trace lines (they get the casing); the others are markers or chrome. */
const isLine = (key) => !palette.notLines.includes(key.split('.')[0])

for (const [toneName, tone] of Object.entries(palette.tones)) {
  const colors = colorsOf(tone)
  const casing = tone.casing
  lines.push(`\n== ${toneName} — casing ${casing} — fonds : ${tone.basemaps.join(', ')}`)

  for (const [key, hex] of Object.entries(colors)) {
    if (!isLine(key)) continue
    // 1. The fill must stand out of its own casing, or the casing is all one sees.
    const cr = contrast(hex, casing)
    if (cr < T.casingContrast)
      errors.push(
        `${toneName} ${key} ${hex} : contraste ${fmt(cr)}:1 avec le liseré ${casing} (< ${T.casingContrast})`
      )

    for (const basemapName of tone.basemaps) {
      const basemap = samples.basemaps[basemapName]
      if (!basemap) {
        errors.push(`${toneName} : fond inconnu ${basemapName}`)
        continue
      }
      // 2. Areas: share of the map where neither the fill nor its casing tells from the ground.
      for (const [state, areas] of Object.entries(basemap.areas)) {
        let confused = 0
        let total = 0
        let fillOnly = 0
        for (const [area, pct] of Object.entries(areas)) {
          total += pct
          const fill = dE(hex, area)
          const ring = dE(casing, area)
          if (fill < T.areaFill) fillOnly += pct
          if (Math.max(fill, ring) < T.areaVisible) confused += pct
        }
        const share = (100 * confused) / total
        const fillShare = (100 * fillOnly) / total
        if (share > T.areaConfusedMax)
          errors.push(
            `${toneName} ${key} ${hex} sur ${basemapName}/${state} : ${fmt(share)} % de la carte où le tracé ne se détache pas`
          )
        else if (fillShare > T.areaFillWarn)
          warnings.push(
            `${toneName} ${key} ${hex} sur ${basemapName}/${state} : sans liseré, se fond dans ${fmt(fillShare)} % de la carte`
          )
        if (verbose)
          lines.push(
            `  ${key.padEnd(22)} ${hex} ${basemapName}/${state}: confus ${fmt(share)} %, sans liseré ${fmt(fillShare)} %`
          )
      }
      // 3. Line features: a trace running along a road or a path of the same colour.
      for (const [feature, label] of Object.entries(basemap.features ?? {})) {
        const d = dE(hex, feature)
        if (d < T.featureMin)
          warnings.push(
            `${toneName} ${key} ${hex} ≈ ${label} ${feature} de ${basemapName} (ΔE ${fmt(d)})`
          )
      }
    }
  }

  // 4. Colours shown together on one map must tell apart, also with a colour-vision deficiency.
  for (const group of palette.together) {
    const keys = group.members
      .flatMap((m) => Object.keys(colors).filter((k) => k === m || k.startsWith(`${m}.`)))
      // A ramp compares its stops with their neighbours; its neutral colour is not one of them.
      .filter((k) => !(group.ordered && k.endsWith('.neutral')))
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++) {
        const [a, b] = [colors[keys[i]], colors[keys[j]]]
        if (group.ordered && Math.abs(i - j) > 1) continue // a ramp: neighbours only
        const d = dE(a, b)
        const cvd = Math.min(dEcvd(a, b, 'protan'), dEcvd(a, b, 'deutan'))
        const min = group.minDeltaE ?? T.together
        const minCvd = group.minDeltaECvd ?? T.togetherCvd
        if (d < min)
          errors.push(
            `${toneName} [${group.name}] ${keys[i]} ${a} ≈ ${keys[j]} ${b} (ΔE ${fmt(d)} < ${min})`
          )
        else if (cvd < minCvd)
          warnings.push(
            `${toneName} [${group.name}] ${keys[i]} ${a} ≈ ${keys[j]} ${b} pour un daltonien (ΔE ${fmt(cvd)} < ${minCvd})`
          )
        if (verbose)
          lines.push(
            `  [${group.name}] ${keys[i]} / ${keys[j]} : ΔE ${fmt(d)}, daltonien ${fmt(cvd)}`
          )
      }
  }
}

// Every basemap the samples know must be covered by exactly one tone.
const covered = Object.values(palette.tones).flatMap((t) => t.basemaps)
for (const name of Object.keys(samples.basemaps)) {
  const n = covered.filter((b) => b === name).length
  if (n !== 1) errors.push(`le fond ${name} est rattaché à ${n} tons (1 attendu)`)
}

if (verbose) console.log(lines.join('\n'))
for (const w of warnings) console.log(`avertissement : ${w}`)
for (const e of errors) console.log(`ERREUR : ${e}`)
console.log(`\n${errors.length} erreur(s), ${warnings.length} avertissement(s)`)
process.exit(errors.length ? 1 : 0)
