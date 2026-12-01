// Helpers shared by the colour generators (generate-brand-colors.mjs, generate-map-colors.mjs).

import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const dartModels = path.join(repoRoot, 'mobile', 'lib', 'api', 'generated', 'models')

export const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()

/** API value → Dart identifier, read from the Freezed enum so naming quirks never matter. */
export function dartEnumIdentifiers(enumName) {
  const file = path.join(dartModels, `${snake(enumName)}.dart`)
  let source
  try {
    source = readFileSync(file, 'utf8')
  } catch {
    throw new Error(
      `${path.relative(repoRoot, file)} is missing: generate the mobile client first ` +
        '(regenerate.sh and check.sh do it before pnpm check — docs/LEDGER_*.md BRAND-5)'
    )
  }
  const ids = new Map()
  for (const m of source.matchAll(/@JsonValue\('([^']+)'\)\s*\n\s*(\w+)\(/g)) ids.set(m[1], m[2])
  if (ids.size === 0) throw new Error(`${file}: no @JsonValue found`)
  return ids
}

export function writeIfChanged(target, content) {
  let prev = null
  try {
    prev = readFileSync(target, 'utf8')
  } catch {}
  if (prev === content) return false
  writeFileSync(target, content)
  return true
}
