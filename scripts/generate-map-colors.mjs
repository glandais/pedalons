#!/usr/bin/env node
// Generator for the map trace palette (docs/BRANDING.md, ledger BRAND-12).
// Source: contracts/map-colors.yaml (checked on the basemaps by scripts/check-map-colors.mjs)
// Outputs:
//   frontend/src/lib/mapColors.generated.ts
//   mobile/lib/core/theme/map_colors.generated.dart
//   contracts/static-map-colors.generated.ts (trace colours and strokes only, no import): the copy for
//   the static-map repository, where it is src/mapColors.generated.ts (docs/LEDGER_*.md OPS-77)
//
// Only colours and stroke geometry are shared. How a trace is drawn (layers, casing, dashes) stays
// in each client: TraceLayers.tsx on the web, PdlMapController on the mobile, src/trace.ts of
// github.com/glandais/static-map on the thumbnails.

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { dartEnumIdentifiers, writeIfChanged } from './lib/codegen.mjs'
import { loadMapPalette, repoRoot, resolveColor } from './lib/map-palette.mjs'

const outputs = {
  openapi: path.join(repoRoot, 'contracts', 'openapi.json'),
  ts: path.join(repoRoot, 'frontend', 'src', 'lib', 'mapColors.generated.ts'),
  dart: path.join(repoRoot, 'mobile', 'lib', 'core', 'theme', 'map_colors.generated.dart'),
  staticMap: path.join(repoRoot, 'contracts', 'static-map-colors.generated.ts'),
}

const TONES = ['light', 'dark']
const ROLES = [
  'track',
  'trackMass',
  'trackHover',
  'trackMuted',
  'trackChanged',
  'trackGhost',
  'matchOneWay',
  'start',
  'end',
  'cursor',
  'climb',
  'climbSelected',
]
// Roles the thumbnails never draw: left out of their copy (docs/LEDGER_*.md WEB-350).
const NOT_ON_THUMBNAILS = ['matchOneWay']
const THUMBNAIL_ROLES = ROLES.filter((role) => !NOT_ON_THUMBNAILS.includes(role))
const STROKES = [
  'track',
  'trackSelected',
  'trackMuted',
  'trackGhost',
  'trackChanged',
  'trackMini',
  'climb',
  'climbSelected',
]
const HEX = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const TOKEN = /^[a-z]+\.\d$/
// API enums whose values each tone colours, with the unknown value's stand-in on the mobile.
const ALIGNED = {
  surface: ['TrackSurface', 'UNKNOWN'],
  // No stand-in: a level this release does not know is the asphalt's own colour (`surface.PAVED`)
  traffic: ['TrackTraffic'],
  wind: ['RelativeWind', 'CROSS'],
}

const fail = (message) => {
  throw new Error(`contracts/map-colors.yaml: ${message}`)
}

/** A colour of the YAML, as `#rrggbb` or `#rrggbbaa` (lower case). */
function color(value, where) {
  if (typeof value !== 'string' || !(HEX.test(value) || TOKEN.test(value)))
    fail(`${where} : « ${value} » n'est ni #rrggbb, ni #rrggbbaa, ni famille.nuance`)
  try {
    return resolveColor(value).toLowerCase()
  } catch {
    return fail(`${where} : couleur inconnue « ${value} »`)
  }
}

function load() {
  const { palette } = loadMapPalette()
  const schemas = JSON.parse(readFileSync(outputs.openapi, 'utf8')).components.schemas

  for (const name of TONES) if (!palette.tones?.[name]) fail(`ton ${name} absent`)
  for (const name of Object.keys(palette.tones))
    if (!TONES.includes(name)) fail(`ton inconnu ${name} (attendu : ${TONES.join(', ')})`)

  const tones = {}
  for (const name of TONES) {
    const t = palette.tones[name]
    const roles = {}
    for (const role of ROLES) roles[role] = color(t.roles?.[role], `${name}.roles.${role}`)
    for (const role of Object.keys(t.roles))
      if (!ROLES.includes(role)) fail(`${name}.roles.${role} : rôle inconnu`)

    const multiTrack = (t.sets?.multiTrack ?? []).map((v, i) =>
      color(v, `${name}.sets.multiTrack[${i}]`)
    )
    if (multiTrack.length === 0) fail(`${name}.sets.multiTrack : vide`)

    const aligned = {}
    for (const [set, [enumName]] of Object.entries(ALIGNED)) {
      const values = schemas[enumName]?.enum
      if (!values) fail(`${enumName} absent de contracts/openapi.json`)
      const given = t.sets?.[set] ?? {}
      for (const key of Object.keys(given))
        if (!values.includes(key)) fail(`${name}.sets.${set}.${key} : absent de ${enumName}`)
      aligned[set] = values.map((v) => {
        if (!(v in given)) fail(`${name}.sets.${set}.${v} : manque (${enumName} le définit)`)
        return [v, color(given[v], `${name}.sets.${set}.${v}`)]
      })
    }

    const stops = t.slope?.stops ?? []
    if (stops.length === 0 || stops[0].grade !== 0)
      fail(`${name}.slope.stops : doit commencer à la pente 0`)
    stops.forEach((s, i) => {
      if (i > 0 && !(s.grade > stops[i - 1].grade))
        fail(`${name}.slope.stops[${i}] : pente ${s.grade} non croissante`)
    })

    const heat = t.heat?.stops ?? []
    if (heat.length < 2 || heat[0].rides !== 1)
      fail(`${name}.heat.stops : doit commencer à 1 sortie et compter au moins deux paliers`)
    heat.forEach((s, i) => {
      if (i > 0 && !(s.rides > heat[i - 1].rides))
        fail(`${name}.heat.stops[${i}] : ${s.rides} sorties, non croissant`)
    })

    tones[name] = {
      casing: color(t.casing, `${name}.casing`),
      arrow: {
        fill: color(t.arrow?.fill, `${name}.arrow.fill`),
        rim: color(t.arrow?.rim, `${name}.arrow.rim`),
      },
      roles,
      multiTrack,
      surface: aligned.surface,
      traffic: aligned.traffic,
      wind: aligned.wind,
      slope: {
        neutral: color(t.slope?.neutral, `${name}.slope.neutral`),
        stops: stops.map((s, i) => ({
          grade: s.grade,
          color: color(s.color, `${name}.slope.stops[${i}]`),
        })),
      },
      heat: heat.map((s, i) => ({
        rides: s.rides,
        color: color(s.color, `${name}.heat.stops[${i}]`),
      })),
    }
  }

  const [a, b] = TONES.map((n) => tones[n])
  if (a.multiTrack.length !== b.multiTrack.length)
    fail(
      `sets.multiTrack : ${a.multiTrack.length} couleurs en light, ${b.multiTrack.length} en dark`
    )
  // The width is drawn from the same stops whatever the basemap.
  if (a.heat.map((s) => s.rides).join() !== b.heat.map((s) => s.rides).join())
    fail('heat.stops : mêmes nombres de sorties dans les deux tons')
  if (a.arrow.fill !== b.arrow.fill || a.arrow.rim !== b.arrow.rim)
    fail('arrow : identique dans les deux tons (une seule image de chevron au web)')

  const surfaces = schemas.TrackSurface.enum
  const dashedSurfaces = palette.dashedSurfaces
  if (!Array.isArray(dashedSurfaces)) fail('dashedSurfaces : une liste de TrackSurface attendue')
  for (const v of dashedSurfaces)
    if (!surfaces.includes(v)) fail(`dashedSurfaces : ${v} absent de TrackSurface`)
  const surfaceDash = palette.surfaceDash
  if (!Array.isArray(surfaceDash) || surfaceDash.length !== 2 || !surfaceDash.every((n) => n > 0))
    fail('surfaceDash : deux nombres positifs attendus')

  const stroke = {}
  for (const key of Object.keys(palette.stroke ?? {}))
    if (!STROKES.includes(key) && key !== 'trackMass' && key !== 'trackHeat')
      fail(`stroke.${key} : clé inconnue`)
  for (const key of STROKES) {
    const s = palette.stroke?.[key]
    if (!s) fail(`stroke.${key} : manque`)
    if (typeof s.width !== 'number') fail(`stroke.${key}.width : un nombre attendu`)
    if (s.opacity !== 1) fail(`stroke.${key}.opacity : 1 attendu`)
    if (typeof s.casing !== 'number') fail(`stroke.${key}.casing : un nombre attendu`)
    if (
      s.dash &&
      !(
        Array.isArray(s.dash) &&
        s.dash.length === 2 &&
        s.dash.every((n) => typeof n === 'number' && n > 0)
      )
    )
      fail(`stroke.${key}.dash : deux nombres positifs attendus`)
    stroke[key] = { width: s.width, casing: s.casing, dash: s.dash }
  }
  const m = palette.stroke?.trackMass
  if (!m || !Array.isArray(m.width) || m.width.length === 0)
    fail('stroke.trackMass.width : une liste [zoom, largeur] attendue')
  if (m.opacity !== 1) fail('stroke.trackMass.opacity : 1 attendu')
  if (typeof m.casing !== 'number') fail('stroke.trackMass.casing : un nombre attendu')
  m.width.forEach((p, i) => {
    if (!(Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number')))
      fail(`stroke.trackMass.width[${i}] : [zoom, largeur] attendu`)
  })
  const mass = { stops: m.width, casing: m.casing }

  const h = palette.stroke?.trackHeat
  if (!h || !Array.isArray(h.width) || h.width.length === 0)
    fail('stroke.trackHeat.width : une liste [zoom, largeur min, largeur max] attendue')
  if (h.opacity !== 1) fail('stroke.trackHeat.opacity : 1 attendu')
  if (typeof h.casing !== 'number') fail('stroke.trackHeat.casing : un nombre attendu')
  h.width.forEach((p, i) => {
    if (!(Array.isArray(p) && p.length === 3 && p.every((n) => typeof n === 'number')))
      fail(`stroke.trackHeat.width[${i}] : [zoom, largeur min, largeur max] attendu`)
  })
  const heatStroke = { stops: h.width, casing: h.casing }

  const dartIds = {}
  for (const [enumName] of Object.values(ALIGNED)) dartIds[enumName] = dartEnumIdentifiers(enumName)

  return { tones, stroke, mass, heatStroke, dashedSurfaces, surfaceDash, dartIds }
}

const q = (s) => `'${s}'`
const pair = (p) => `[${p.join(', ')}]`

function generateTs({ tones, stroke, mass, heatStroke, dashedSurfaces, surfaceDash }) {
  const out = [
    '// GENERATED by scripts/generate-map-colors.mjs — edit contracts/map-colors.yaml instead.',
    '// The trace palette of the maps, one per basemap tone (not per theme). Every colour is a resolved',
    '// hex: MapLibre and the canvas do not read a CSS variable.',
    '',
    "import type { RelativeWind, TrackSurface, TrackTraffic } from '@/api/dto'",
    '',
    "export type MapTone = 'light' | 'dark'",
    '',
    'export interface MapTonePalette {',
    '  casing: string',
    '  arrow: { fill: string; rim: string }',
    `  roles: Record<${ROLES.map(q).join(' | ')}, string>`,
    '  multiTrack: readonly string[]',
    '  surface: Record<TrackSurface, string>',
    '  /** The asphalt by the traffic to expect, in place of `surface.PAVED` where it is known. */',
    '  traffic: Record<TrackTraffic, string>',
    '  wind: Record<RelativeWind, string>',
    '  slope: { neutral: string; stops: readonly { grade: number; color: string }[] }',
    '  /** The heat map of a team: the colour of a route ridden that many times, the last stop for more. */',
    '  heat: readonly { rides: number; color: string }[]',
    '}',
    '',
    'export const MAP_PALETTE = {',
  ]
  for (const name of TONES) {
    const t = tones[name]
    out.push(`  ${name}: {`)
    out.push(`    casing: ${q(t.casing)},`)
    out.push(`    arrow: { fill: ${q(t.arrow.fill)}, rim: ${q(t.arrow.rim)} },`)
    out.push('    roles: {')
    for (const role of ROLES) out.push(`      ${role}: ${q(t.roles[role])},`)
    out.push('    },')
    out.push(`    multiTrack: [${t.multiTrack.map(q).join(', ')}],`)
    for (const set of ['surface', 'traffic', 'wind']) {
      out.push(`    ${set}: {`)
      for (const [k, v] of t[set]) out.push(`      ${k}: ${q(v)},`)
      out.push('    },')
    }
    out.push('    slope: {')
    out.push(`      neutral: ${q(t.slope.neutral)},`)
    out.push('      stops: [')
    for (const s of t.slope.stops) out.push(`        { grade: ${s.grade}, color: ${q(s.color)} },`)
    out.push('      ],')
    out.push('    },')
    out.push('    heat: [')
    for (const s of t.heat) out.push(`      { rides: ${s.rides}, color: ${q(s.color)} },`)
    out.push('    ],')
    out.push('  },')
  }
  out.push('} as const satisfies Record<MapTone, MapTonePalette>')
  out.push('')
  out.push('/** The surfaces drawn dashed: what is not asphalt, and the unknown. */')
  out.push(
    `export const DASHED_SURFACES: readonly TrackSurface[] = [${dashedSurfaces.map(q).join(', ')}]`
  )
  out.push('/** Their dash, tighter than `trackMuted`’s. */')
  out.push(`export const SURFACE_DASH = ${pair(surfaceDash)} as const`)
  out.push('')
  out.push('/** Geometry of a trace, in CSS px: the casing overflows `casing` on each side. */')
  out.push(
    'export interface MapStroke { width: number; casing: number; opacity: 1; dash?: readonly [number, number] }'
  )
  out.push('')
  out.push('export const MAP_STROKE = {')
  for (const key of STROKES) {
    const s = stroke[key]
    const dash = s.dash ? `, dash: ${pair(s.dash)}` : ''
    out.push(`  ${key}: { width: ${s.width}, casing: ${s.casing}, opacity: 1${dash} },`)
  }
  out.push('} as const satisfies Record<string, MapStroke>')
  out.push('')
  out.push('/** Zoom → width, for an `interpolate` expression (the map of every route). */')
  out.push('export const MAP_STROKE_MASS = {')
  out.push(`  stops: [${mass.stops.map(pair).join(', ')}],`)
  out.push(`  casing: ${mass.casing},`)
  out.push('  opacity: 1,')
  out.push('} as const')
  out.push('')
  out.push(
    '/** Zoom → width at the first and at the last stop of `heat` (the heat map of a team). */'
  )
  out.push('export const MAP_STROKE_HEAT = {')
  out.push(`  stops: [${heatStroke.stops.map(pair).join(', ')}],`)
  out.push(`  casing: ${heatStroke.casing},`)
  out.push('  opacity: 1,')
  out.push('} as const')
  out.push('')
  return out.join('\n')
}

/** The thumbnail service's copy: standalone (no `@/api/dto`), trace colours and strokes only. */
function generateStaticMapTs({ tones, stroke }) {
  const out = [
    '// GENERATED by scripts/generate-map-colors.mjs — edit contracts/map-colors.yaml instead.',
    '// The trace palette of the thumbnails, one per basemap tone. Every colour is a resolved hex.',
    '',
    "export type MapTone = 'light' | 'dark'",
    '',
    'export interface MapTonePalette {',
    '  casing: string',
    `  roles: Record<${THUMBNAIL_ROLES.map(q).join(' | ')}, string>`,
    '  multiTrack: readonly string[]',
    '}',
    '',
    'export const MAP_PALETTE = {',
  ]
  for (const name of TONES) {
    const t = tones[name]
    out.push(`  ${name}: {`)
    out.push(`    casing: ${q(t.casing)},`)
    out.push('    roles: {')
    for (const role of THUMBNAIL_ROLES) out.push(`      ${role}: ${q(t.roles[role])},`)
    out.push('    },')
    out.push(`    multiTrack: [${t.multiTrack.map(q).join(', ')}],`)
    out.push('  },')
  }
  out.push('} as const satisfies Record<MapTone, MapTonePalette>')
  out.push('')
  out.push('/** Geometry of a trace, in CSS px: the casing overflows `casing` on each side. */')
  out.push(
    'export interface MapStroke { width: number; casing: number; dash?: readonly [number, number] }'
  )
  out.push('')
  out.push('export const MAP_STROKE = {')
  for (const key of STROKES) {
    const s = stroke[key]
    const dash = s.dash ? `, dash: ${pair(s.dash)}` : ''
    out.push(`  ${key}: { width: ${s.width}, casing: ${s.casing}${dash} },`)
  }
  out.push('} as const satisfies Record<string, MapStroke>')
  out.push('')
  return out.join('\n')
}

const dartColor = (hex) => {
  const h = hex.slice(1).toUpperCase()
  return `Color(0x${h.length === 8 ? h.slice(6) + h.slice(0, 6) : 'FF' + h})`
}
const num = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`)

function generateDart({
  tones,
  stroke,
  mass,
  heatStroke,
  dashedSurfaces,
  surfaceDash,
  dartIds,
}) {
  const out = [
    '// GENERATED by scripts/generate-map-colors.mjs — edit contracts/map-colors.yaml instead.',
    '// ignore_for_file: type=lint',
    '',
    '// La palette des tracés de carte, une par ton de fond (pas par thème).',
    "import 'package:flutter/foundation.dart';",
    "import 'package:flutter/painting.dart';",
    '',
    "import '../../api/generated/models/relative_wind.dart';",
    "import '../../api/generated/models/track_surface.dart';",
    "import '../../api/generated/models/track_traffic.dart';",
    '',
    '/// Le ton du fond de carte : un fond sombre ou un satellite est `dark`.',
    'enum MapTone { light, dark }',
    '',
    '@immutable',
    'class MapPalette {',
    '  const MapPalette._({',
    '    required this.casing,',
    '    required this.arrowFill,',
    '    required this.arrowRim,',
    ...ROLES.map((r) => `    required this.${r},`),
    '    required this.multiTrack,',
    '    required this.slopeNeutral,',
    '    required this.slopeStops,',
    '    required this.heatStops,',
    '    required Map<TrackSurface, Color> surfaces,',
    '    required Map<TrackTraffic, Color> traffics,',
    '    required Map<RelativeWind, Color> winds,',
    '  }) : _surfaces = surfaces,',
    '       _traffics = traffics,',
    '       _winds = winds;',
    '',
  ]
  for (const name of TONES) {
    const t = tones[name]
    out.push(`  static const MapPalette ${name} = MapPalette._(`)
    out.push(`    casing: ${dartColor(t.casing)},`)
    out.push(`    arrowFill: ${dartColor(t.arrow.fill)},`)
    out.push(`    arrowRim: ${dartColor(t.arrow.rim)},`)
    for (const r of ROLES) out.push(`    ${r}: ${dartColor(t.roles[r])},`)
    out.push('    multiTrack: <Color>[')
    for (const c of t.multiTrack) out.push(`      ${dartColor(c)},`)
    out.push('    ],')
    out.push(`    slopeNeutral: ${dartColor(t.slope.neutral)},`)
    out.push('    slopeStops: <(double, Color)>[')
    for (const s of t.slope.stops) out.push(`      (${num(s.grade)}, ${dartColor(s.color)}),`)
    out.push('    ],')
    out.push('    heatStops: <(int, Color)>[')
    for (const s of t.heat) out.push(`      (${s.rides}, ${dartColor(s.color)}),`)
    out.push('    ],')
    for (const [set, field, enumName] of [
      ['surface', 'surfaces', 'TrackSurface'],
      ['traffic', 'traffics', 'TrackTraffic'],
      ['wind', 'winds', 'RelativeWind'],
    ]) {
      out.push(`    ${field}: <${enumName}, Color>{`)
      for (const [k, v] of t[set]) {
        const id = dartIds[enumName].get(k)
        if (!id)
          throw new Error(`${enumName}.${k}: not in the generated Dart enum — run build_runner`)
        out.push(`      ${enumName}.${id}: ${dartColor(v)},`)
      }
      out.push('    },')
    }
    out.push('  );')
    out.push('')
  }
  out.push('  static MapPalette of(MapTone tone) => tone == MapTone.dark ? dark : light;')
  out.push('')
  out.push('  final Color casing;')
  out.push('  final Color arrowFill;')
  out.push('  final Color arrowRim;')
  for (const r of ROLES) out.push(`  final Color ${r};`)
  out.push('')
  out.push('  /// Une couleur par parcours ; au-delà, on reboucle, un tour sur deux en tireté.')
  out.push('  final List<Color> multiTrack;')
  out.push('  final Color slopeNeutral;')
  out.push('')
  out.push('  /// Les paliers de pente, du plus bas au plus haut (en %).')
  out.push('  final List<(double grade, Color color)> slopeStops;')
  out.push('')
  out.push(
    '  /// La chaleur : la couleur d’un parcours roulé tant de fois, le dernier palier au-delà.'
  )
  out.push('  final List<(int rides, Color color)> heatStops;')
  out.push('  final Map<TrackSurface, Color> _surfaces;')
  out.push('  final Map<TrackTraffic, Color> _traffics;')
  out.push('  final Map<RelativeWind, Color> _winds;')
  out.push('')
  out.push('  /// Une valeur inconnue du contrat se lit comme `UNKNOWN`.')
  const lookup = (head, field, enumName, key) => {
    const body = `${field}[${head[1]}] ?? ${field}[${enumName}.${key}]!;`
    const one = `  Color ${head[0]} => ${body}`
    if (one.length <= 80) out.push(one)
    else {
      out.push(`  Color ${head[0]} =>`)
      out.push(`      ${body}`)
    }
  }
  lookup(
    ['surface(TrackSurface s)', 's'],
    '_surfaces',
    'TrackSurface',
    dartIds.TrackSurface.get(ALIGNED.surface[1])
  )
  out.push('')
  out.push('  /// L’asphalte selon le trafic à attendre ; une valeur inconnue du contrat garde celle de l’asphalte.')
  out.push('  Color traffic(TrackTraffic t) =>')
  out.push(`      _traffics[t] ?? _surfaces[TrackSurface.${dartIds.TrackSurface.get('PAVED')}]!;`)
  out.push('')
  out.push('  /// Les revêtements en tireté : ce qui n’est pas de l’asphalte, et l’inconnu.')
  out.push('  static const Set<TrackSurface> dashedSurfaces = <TrackSurface>{')
  for (const v of dashedSurfaces) out.push(`    TrackSurface.${dartIds.TrackSurface.get(v)},`)
  out.push('  };')
  out.push('')
  out.push('  /// Une valeur inconnue du contrat se lit comme `CROSS`.')
  lookup(
    ['wind(RelativeWind w)', 'w'],
    '_winds',
    'RelativeWind',
    dartIds.RelativeWind.get(ALIGNED.wind[1])
  )
  out.push('}')
  out.push('')
  out.push('@immutable')
  out.push('class MapStrokeSpec {')
  out.push('  const MapStrokeSpec({required this.width, required this.casing, this.dash});')
  out.push('')
  out.push('  final double width;')
  out.push('')
  out.push('  /// Le liseré déborde de cette largeur de chaque côté.')
  out.push('  final double casing;')
  out.push('')
  out.push('  /// (trait, vide) en multiples de la largeur ; null = plein.')
  out.push('  final (double, double)? dash;')
  out.push('}')
  out.push('')
  out.push('abstract final class MapStroke {')
  out.push('  /// Le tireté des revêtements hors asphalte (`MapPalette.dashedSurfaces`).')
  out.push(
    `  static const (double, double) surfaceDash = (${num(surfaceDash[0])}, ${num(surfaceDash[1])});`
  )
  out.push('')
  for (const key of STROKES) {
    const s = stroke[key]
    const dash = s.dash ? `, dash: (${num(s.dash[0])}, ${num(s.dash[1])})` : ''
    const one = `  static const MapStrokeSpec ${key} = MapStrokeSpec(width: ${num(s.width)}, casing: ${num(s.casing)}${dash});`
    if (one.length <= 80) out.push(one)
    else {
      out.push(`  static const MapStrokeSpec ${key} = MapStrokeSpec(`)
      out.push(`    width: ${num(s.width)},`)
      out.push(`    casing: ${num(s.casing)},`)
      if (s.dash) out.push(`    dash: (${num(s.dash[0])}, ${num(s.dash[1])}),`)
      out.push('  );')
    }
  }
  out.push('')
  out.push('  /// Zoom → largeur, pour la carte de tous les parcours.')
  out.push('  static const List<(double zoom, double width)> massStops = <(double, double)>[')
  for (const [z, w] of mass.stops) out.push(`    (${num(z)}, ${num(w)}),`)
  out.push('  ];')
  out.push(`  static const double massCasing = ${num(mass.casing)};`)
  out.push('')
  out.push('  /// Zoom → largeur au premier et au dernier palier de `heatStops`.')
  out.push('  static const List<(double zoom, double min, double max)> heatStops =')
  out.push('      <(double, double, double)>[')
  for (const [z, min, max] of heatStroke.stops)
    out.push(`        (${num(z)}, ${num(min)}, ${num(max)}),`)
  out.push('      ];')
  out.push(`  static const double heatCasing = ${num(heatStroke.casing)};`)
  out.push('}')
  out.push('')
  return out.join('\n')
}

function main() {
  const model = load()
  const results = [
    [outputs.ts, generateTs(model)],
    [outputs.dart, generateDart(model)],
    [outputs.staticMap, generateStaticMapTs(model)],
  ]
  for (const [target, content] of results) {
    const didWrite = writeIfChanged(target, content)
    const rel = path.relative(repoRoot, target)
    console.log(`${didWrite ? 'wrote ' : 'skip  '} ${rel}${didWrite ? '' : ' (unchanged)'}`)
  }
}

main()
