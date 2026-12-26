// The measuring half of ../route-tile-plan-bench.sh, which starts it (docs/LEDGER_*.md API-309).
//
//   node measure.mjs synthetic|copy <work directory> <label>=<database>…
//
// Each case is one statement of RouteRepository (mvtTile or bounds), transcribed by hand from the
// HQL, for one caller and one tile. It is played by psql under three plan_cache_mode: auto, which is
// what the backend gets today; force_custom_plan, set for one transaction as heatTile() does, its
// begin, set and commit counted; force_generic_plan. The decision rule was written before any figure
// (docs/research/2026-12-26-mesure-tuile-ordinaire-plan-generique.md).

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'

const MODES = ['auto', 'custom', 'generic']
const ROUNDS = Number(process.env.PLAN_BENCH_ROUNDS ?? 3)
const WARM_UP = 12
const RUNS = 10
const NOISE = 0.2
/** Under it a gap between two rounds is the clock's, not the plan's. */
const NOISE_FLOOR_MS = 2
/** Above it a tile takes over a second: only the team's own is measured, not those of all teams. */
const HEAVY_TRACKS = 20_000
/** PostgreSQL's default jit_above_cost: a plan estimated above it is compiled where JIT exists. */
const JIT_ABOVE_COST = 100_000

const [mode, work, ...targets] = process.argv.slice(2)
const copy = mode === 'copy'

// ==================== psql ====================

function psql(database, script) {
  const run = spawnSync('psql', ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-d', database], {
    input: script,
    encoding: 'utf8',
    maxBuffer: 1 << 30,
  })
  if (run.status !== 0) {
    // A copy's error may quote a value of the database: keep its first line's kind only.
    throw new Error(copy ? 'psql failed' : `psql failed: ${run.stderr || run.error}`)
  }
  return run.stdout
}

const rows = (database, sql) =>
  psql(database, `${sql};`)
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('|'))
const row = (database, sql) => rows(database, sql)[0] ?? []

// ==================== The statements ====================

/** The where clause of TeamEntityRepository.getPedalonsQuery(list = true) and andSpecific(). */
function where({ user, team }, param) {
  const publicEntity = [
    // Scoped to one team, an unlisted team's public routes are listed; across teams, they are not.
    team ? "t.visibility <> 'TEAM'" : "t.visibility = 'PUBLIC'",
    "te.visibility = 'PUBLIC'",
    "te.status in ('PUBLISHED', 'CANCELLED')",
  ].join(' and ')
  const clauses = user
    ? [
        `((${publicEntity})
     or (ut.id is not null and te.status in ('PUBLISHED', 'CANCELLED'))
     or (ut.id is not null and te.entity_type = 7 and te.created_by_id = ${param('bigint', user)})
     or (ut.role = 'ORGANIZER' and te.entity_type <> 4 and te.entity_type <> 7)
     or (ut.role = 'ADMIN' and te.entity_type <> 7))`,
        "(te.moderation_hidden_at is null or ut.role in ('ORGANIZER', 'ADMIN'))",
        `te.id not in (select r.target_id from content_reports r
       where r.reporter_id = ${param('bigint', user)})`,
        `((te.entity_type <> 3 and te.entity_type <> 7) or te.created_by_id not in
       (select b.blocked_id from user_blocks b where b.blocker_id = ${param('bigint', user)}))`,
      ]
    : [publicEntity, 'te.entity_type <> 7', 'te.moderation_hidden_at is null']
  clauses.push(
    'te.deleted = false',
    `t.domain_id = ${param('bigint', DOMAIN.id)}`,
    't.deleted = false',
    '(te.entity_type <> 5 or (t.enable_trips = true and t.enable_routes = true))',
    '(te.entity_type <> 7 or t.enable_ads = true)',
    '(te.entity_type <> 3 or t.enable_posts = true)',
    '(te.entity_type <> 1 or (t.enable_rides = true and t.enable_routes = true))'
  )
  if (team) clauses.push(`te.team_id in (${param('bigint', team)})`)
  clauses.push('t.enable_routes = true')
  return clauses
}

/** Set once per database: every statement filters on it. */
const DOMAIN = { id: null }

/**
 * A prepared statement and the call that plays it. Each value takes a parameter of its own each time
 * it is used, as Hibernate binds them; none is ever a literal, which would hide the generic plan.
 */
function statement(select, caller, tile) {
  const types = []
  const values = []
  const param = (type, value) => {
    types.push(type)
    values.push(type === 'bigint' || type === 'integer' ? value : `'${value}'`)
    return `$${types.length}`
  }
  const projection = select(param, tile)
  const join = caller.user
    ? `left join user_teams ut on ut.team_id = te.team_id and ut.user_id = ${param('bigint', caller.user)}`
    : ''
  const clauses = where(caller, param)
  if (tile) clauses.push(`st_intersects(gt.geometry, ${param('geometry', envelope(tile))}) = true`)
  const body = `select ${projection}
  from gpx_tracks gt join team_entities te on te.id = gt.route_id
  join teams t on t.id = te.team_id ${join}
 where ${clauses.join('\n   and ')}`
  return {
    prepare: `prepare q (${types.join(', ')}) as\n${body};\n`,
    execute: `execute q (${values.join(', ')})`,
  }
}

/** PedalonsFunctionContributor's ROUTE_MVT_PATTERN. */
function tileProjection(param, { z, x, y }) {
  const zoom = () => param('integer', z)
  return `st_asmvt(cast(row(st_asmvtgeom(st_simplify(st_transform(gt.geometry, 3857),
    40075016.6855785 / (power(2, ${zoom()}) * 4096), true),
    st_tileenvelope(${zoom()}, ${param('integer', x)}, ${param('integer', y)}), 4096, 64, true),
    te.slug, te.name, t.slug, te.distance, te.elevation_gain) as route_mvt_row), 'routes')`
}
const boundsProjection = () =>
  `min(st_xmin(gt.geometry)), min(st_ymin(gt.geometry)), max(st_xmax(gt.geometry)),
  max(st_ymax(gt.geometry))`
const countProjection = () => 'count(*)'

// ==================== Tiles ====================

const tileAt = (z, lon, lat) => {
  const rad = (lat * Math.PI) / 180
  const n = 2 ** z
  return {
    z,
    x: Math.floor(((lon + 180) / 360) * n),
    y: Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n),
  }
}

/** TileUtils.tileEnvelope4326. */
function envelope({ z, x, y }) {
  const n = 2 ** z
  const lon = (i) => (i / n) * 360 - 180
  const lat = (i) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * i) / n))) * 180) / Math.PI
  const [w, e, north, s] = [lon(x), lon(x + 1), lat(y), lat(y + 1)]
  return `SRID=4326;POLYGON((${w} ${s},${e} ${s},${e} ${north},${w} ${north},${w} ${s}))`
}

const count = (database, caller, tile) => {
  const s = statement(countProjection, caller, tile)
  return Number(psql(database, `${s.prepare}${s.execute};`).trim())
}

/** East of the start, from zoom 13 down to smaller tiles, the first that few tracks of the team cross. */
function borderTile(database, caller, lon, lat) {
  let fallback = null
  for (const z of [13, 14, 15]) {
    const start = tileAt(z, lon, lat)
    for (let step = 1; step <= 30 * 2 ** (z - 13); step++) {
      const tile = { ...start, x: start.x + step }
      const n = count(database, caller, tile)
      if (n >= 5 && n < 50) return tile
      if (n > 0 && n < 50) fallback ??= tile
    }
  }
  return fallback
}

// ==================== Cases ====================

function casesOf(database, tracks) {
  const teams = rows(
    database,
    `select te.team_id, count(*), t.domain_id
       from gpx_tracks gt join team_entities te on te.id = gt.route_id join teams t on t.id = te.team_id
      where not te.deleted and not t.deleted and t.enable_routes
        and exists (select 1 from user_teams ut where ut.team_id = t.id and ut.role = 'MEMBER')
      group by te.team_id, t.domain_id order by 2 desc, 1`
  ).map(([id, n, domain]) => ({ id, n: Number(n), domain }))
  const big = teams[0]
  DOMAIN.id = big.domain
  const local = teams.filter((t) => t.domain === big.domain)
  const middle = local.find((t) => t !== big && t.n < 500 && t.n >= 50)
  const memberOf = (team) =>
    row(
      database,
      `select user_id from user_teams where team_id = ${team.id} and role = 'MEMBER' order by user_id limit 1`
    )[0]
  /** The team's most frequent start, on a grid of 0.01°; on a tie, the closest to the middle. */
  const startOf = (team) =>
    row(
      database,
      `with s as (select st_x(st_startpoint(gt.geometry)) lon, st_y(st_startpoint(gt.geometry)) lat
                    from gpx_tracks gt join team_entities te on te.id = gt.route_id
                   where te.team_id = ${team.id} and not te.deleted),
            m as (select avg(lon) lon, avg(lat) lat from s)
       select round(s.lon::numeric, 2), round(s.lat::numeric, 2) from s, m
        group by 1, 2, m.lon, m.lat
        order by count(*) desc, (round(s.lon::numeric, 2)::float8 - m.lon) ^ 2
          + (round(s.lat::numeric, 2)::float8 - m.lat) ^ 2 limit 1`
    ).map(Number)
  /** How many tracks, whoever's, share the team's tile: the generic plan reads them all. */
  const crowd = (team) =>
    Number(
      row(
        database,
        `select count(*) from gpx_tracks
          where geometry && '${envelope(tileAt(8, ...startOf(team)))}'::geometry`
      )[0]
    )
  // Of the small teams, the one living among the most tracks of the others: the generic plan's worst.
  const small = local
    .filter((t) => t !== big && t.n >= 5 && t.n < 50)
    .map((t) => ({ ...t, crowd: crowd(t) }))
    .sort((a, b) => b.crowd - a.crowd)[0]

  const callers = [
    { name: 'équipe, membre', user: memberOf(big), team: big.id },
    { name: 'toutes, membre', user: memberOf(big) },
    { name: 'toutes, anonyme' },
  ]
  const [lon, lat] = startOf(big)
  const border = borderTile(database, callers[0], lon, lat)
  const tiles = [6, 8, 11, 13].map((z) => ({ name: `z${z}`, ...tileAt(z, lon, lat) }))
  if (border) tiles.push({ name: `bordure z${border.z}`, ...border })
  // The open Atlantic.
  tiles.push({ name: 'vide z11', ...tileAt(11, -30, 45) })

  const cases = []
  const add = (query, caller, tile, projection, volume) => {
    const tracks = count(database, caller, tile)
    cases.push({
      query,
      caller: caller.name,
      tile: tile?.name ?? '',
      tracks,
      volume: volume ?? tracks,
      ...statement(projection, caller, tile),
    })
  }
  for (const caller of tracks > HEAVY_TRACKS ? callers.slice(0, 1) : callers) {
    for (const tile of tiles) add('mvtTile', caller, tile, tileProjection)
  }
  // Teams the generic plan mistakes for average ones, at the zoom a team's map opens on.
  for (const [name, team] of [
    ['équipe moyenne, membre', middle],
    ['petite équipe, membre', small],
  ]) {
    if (!team) continue
    const caller = { name, user: memberOf(team), team: team.id }
    const [tlon, tlat] = startOf(team)
    add('mvtTile', caller, { name: 'z8', ...tileAt(8, tlon, tlat) }, tileProjection)
    if (team === small) add('bounds', caller, null, boundsProjection)
  }
  add('bounds', callers[0], null, boundsProjection)
  add('bounds', callers[1], null, boundsProjection)
  return { cases, teams: local }
}

// ==================== Measuring ====================

/** One execution as the backend would issue it under the mode; `what` is the statement itself. */
const played = (m, what) =>
  m === 'custom'
    ? `begin;\nset local plan_cache_mode = force_custom_plan;\n${what};\ncommit;\n`
    : `${what};\n`
const session = (c, m) =>
  (m === 'generic' ? 'set plan_cache_mode = force_generic_plan;\n' : '') + c.prepare

/** A new connection: the warm-up, then RUNS timed executions. In ms, as psql clocks them. */
function round(database, c, m) {
  const statements = m === 'custom' ? 4 : 1
  const out = psql(
    database,
    session(c, m) +
      '\\o /dev/null\n' +
      played(m, c.execute).repeat(WARM_UP) +
      '\\timing on\n' +
      played(m, c.execute).repeat(RUNS) +
      '\\timing off\n\\o\n' +
      "select 'plans', generic_plans, custom_plans from pg_prepared_statements where name = 'q';\n"
  )
  const clock = [...out.matchAll(/^Time: ([\d.]+) ms/gm)].map((t) => Number(t[1]))
  if (clock.length !== RUNS * statements) throw new Error(`${clock.length} timings`)
  const times = []
  for (let i = 0; i < clock.length; i += statements) {
    times.push(clock.slice(i, i + statements).reduce((a, b) => a + b, 0))
  }
  const [, generic, custom] = out.match(/^plans\|(\d+)\|(\d+)$/m)
  return { times, generic: Number(generic), custom: Number(custom) }
}

const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * q
  const low = Math.floor(at)
  return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low)
}

function measureCase(database, c) {
  const rounds = { auto: [], custom: [], generic: [] }
  for (let r = 0; r < ROUNDS; r++) {
    // Another mode opens each round: a drift of the machine weighs on the three alike.
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[(r + i) % MODES.length]
      rounds[m].push(round(database, c, m))
    }
  }
  const result = {}
  for (const m of MODES) {
    const medians = rounds[m].map((r) => quantile(r.times, 0.5))
    const all = rounds[m].flatMap((r) => r.times)
    const spread = Math.max(...medians) - Math.min(...medians)
    result[m] = {
      median: quantile(all, 0.5),
      p90: quantile(all, 0.9),
      medians,
      noisy: spread > NOISE_FLOOR_MS && spread / Math.min(...medians) > NOISE,
      // What the timed executions ran on: 12 of warm-up are enough for auto to have settled.
      settled: rounds[m].every((r) => r.generic >= RUNS)
        ? 'générique'
        : rounds[m].every((r) => r.generic === 0)
          ? 'valeurs'
          : 'mixte',
    }
  }
  return result
}

/** The settled plan of each mode, apart from the timings, which the instrumentation would skew. */
function planOf(database, c, m) {
  const explain = (options) => `explain (analyze, buffers${options}) ${c.execute}`
  const out = psql(
    database,
    `${session(c, m)}\\o /dev/null\n${played(m, c.execute).repeat(WARM_UP)}\\o\n` +
      played(m, explain(', format json')) +
      (copy ? '' : "\\echo '--- text ---'\n" + played(m, explain('')))
  )
  const [json, text] = out.split('--- text ---\n')
  const [{ Plan: root, 'Planning Time': planning, 'Execution Time': execution }] = JSON.parse(json)
  const nodes = []
  const walk = (node) => {
    nodes.push(node)
    node.Plans?.forEach(walk)
  }
  walk(root)
  const scan = (relation) => {
    const direct = nodes.find((n) => n['Relation Name'] === relation)
    const index =
      direct?.['Index Name'] ?? direct?.Plans?.map((n) => n['Index Name']).find(Boolean) ?? null
    return {
      node: direct?.['Node Type'],
      index,
      estimated: direct?.['Plan Rows'],
      actual: direct?.['Actual Rows'],
      loops: direct?.['Actual Loops'],
    }
  }
  const joined = root.Plans?.[0]
  return {
    text,
    cost: root['Total Cost'],
    planning,
    execution,
    tracks: scan('gpx_tracks'),
    entities: scan('team_entities'),
    estimated: joined?.['Plan Rows'],
    actual: joined?.['Actual Rows'],
    joins: nodes.map((n) => n['Node Type']).filter((t) => /Join|Nested/.test(t)),
  }
}

// ==================== The same answer ====================

/** The features of a vector tile, whatever the order the plan aggregated them in. */
function canonical(hex) {
  const bytes = Buffer.from(hex.replace(/^\\x/, ''), 'hex')
  const fields = (buffer) => {
    const found = []
    let at = 0
    const varint = () => {
      let value = 0
      let shift = 1
      for (;;) {
        const byte = buffer[at++]
        value += (byte & 127) * shift
        if (byte < 128) return value
        shift *= 128
      }
    }
    while (at < buffer.length) {
      const tag = varint()
      if (tag % 8 === 0) found.push([tag >> 3, varint()])
      else {
        const length = tag % 8 === 2 ? varint() : tag % 8 === 1 ? 8 : 4
        found.push([tag >> 3, buffer.subarray(at, at + length)])
        at += length
      }
    }
    return found
  }
  const packed = (buffer) => {
    const values = []
    let value = 0
    let shift = 1
    for (const byte of buffer) {
      value += (byte & 127) * shift
      shift *= 128
      if (byte < 128) {
        values.push(value)
        value = 0
        shift = 1
      }
    }
    return values
  }
  const features = []
  for (const [, layer] of fields(bytes)) {
    const parts = fields(layer)
    const keys = parts.filter(([n]) => n === 3).map(([, b]) => b.toString())
    const values = parts.filter(([n]) => n === 4).map(([, b]) => b.toString('hex'))
    for (const [, feature] of parts.filter(([n]) => n === 2)) {
      const own = fields(feature)
      const tags = packed(own.find(([n]) => n === 2)?.[1] ?? [])
      const properties = []
      for (let i = 0; i < tags.length; i += 2) properties.push(`${keys[tags[i]]}=${values[tags[i + 1]]}`)
      const geometry = own.find(([n]) => n === 4)?.[1].toString('hex')
      features.push(`${properties.sort().join(',')}:${geometry}`)
    }
  }
  return { features: features.length, digest: digest(features.sort().join('\n')) }
}
const digest = (text) => createHash('sha256').update(text).digest('hex')

function checkSameAnswer(database, c) {
  const answers = MODES.map((m) => {
    const out = psql(
      database,
      `${session(c, m)}\\o /dev/null\n${played(m, c.execute).repeat(WARM_UP)}\\o\n${played(m, c.execute)}`
    ).trim()
    return c.query === 'mvtTile' ? canonical(out) : { features: null, digest: digest(out) }
  })
  if (new Set(answers.map((a) => a.digest)).size !== 1) {
    throw new Error(`the modes disagree: ${c.query}, ${c.caller}, ${c.tile}`)
  }
  return answers[0].features
}

// ==================== The rule ====================

const loadOf = (c) => (c.volume >= 500 ? 'chargée' : c.volume >= 50 ? 'moyenne' : 'peu chargée')

/** What the rule says of one line: does auto lose clearly, and does the setting cost too much? */
function judge(c) {
  const { auto, custom } = c.ms
  const lost = auto.median - custom.median
  const ratio = custom.median / auto.median - 1
  const allowed = {
    chargée: ratio <= 0.1,
    moyenne: -lost <= Math.max(5, 0.1 * auto.median),
    'peu chargée': -lost <= 5,
  }[loadOf(c)]
  return {
    noisy: auto.noisy || custom.noisy,
    gain: loadOf(c) === 'chargée' && lost >= 20 && lost / custom.median >= 0.15,
    harm: !allowed,
  }
}

function verdict(sets, query) {
  const winning = []
  const harmed = []
  for (const { label, cases } of sets) {
    const own = cases.filter((c) => c.query === query)
    const loaded = own.filter((c) => loadOf(c) === 'chargée')
    const gains = loaded.filter((c) => judge(c).gain && !judge(c).noisy)
    if (loaded.length > 0 && gains.length >= loaded.length / 2) winning.push(label)
    for (const c of own) if (judge(c).harm) harmed.push(`${label}, ${c.caller}, ${c.tile || 'bounds'}`)
  }
  const gain = copy ? winning.length > 0 : winning.length >= 2 && winning.includes('realiste')
  return { yes: gain && harmed.length === 0, winning, harmed }
}

// ==================== Report ====================

const ms = (v) => (v < 10 ? v.toFixed(1) : String(Math.round(v))).replace('.', ',')
const int = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ')
const describe = (scan) =>
  !scan.node ? '—' : scan.index ? `\`${scan.index}\`` : scan.node === 'Seq Scan' ? 'parcours séquentiel' : scan.node

function report(sets, header) {
  const lines = [...header]
  for (const { label, cases, teams, tracks } of sets) {
    lines.push('', `## Jeu « ${label} »`, '')
    lines.push(
      `${int(tracks)} traces ; équipes : ${teams
        .slice(0, 4)
        .map((t) => int(t.n))
        .join(', ')}${teams.length > 4 ? ` et ${teams.length - 4} autres` : ''} parcours.`
    )
    lines.push(
      '',
      '| Requête | Appelant | Tuile | Traces | `auto` | 90e c. | Valeurs | 90e c. | Générique | Plan pris par `auto` | Écart |',
      '|---|---|---|---|---|---|---|---|---|---|---|'
    )
    for (const c of cases) {
      const j = judge(c)
      const gap = c.ms.auto.median / c.ms.custom.median - 1
      const marks = [j.gain && 'gain net', j.harm && '**perte**', j.noisy && 'bruitée'].filter(Boolean)
      lines.push(
        `| ${[
          `\`${c.query}\``,
          c.caller,
          c.tile || '—',
          int(c.tracks),
          ms(c.ms.auto.median),
          ms(c.ms.auto.p90),
          ms(c.ms.custom.median),
          ms(c.ms.custom.p90),
          ms(c.ms.generic.median) + (c.ms.generic.noisy ? ' (bruité)' : ''),
          c.ms.auto.settled,
          `${gap >= 0 ? '+' : '−'}${Math.abs(Math.round(gap * 100))} %${marks.length ? `, ${marks.join(', ')}` : ''}`,
        ].join(' | ')} |`
      )
    }
    lines.push(
      '',
      '| Requête | Appelant | Tuile | Mode | Accès aux traces | Accès aux parcours | Lignes estimées / réelles | Coût estimé | Planification | Exécution |',
      '|---|---|---|---|---|---|---|---|---|---|'
    )
    for (const c of cases) {
      for (const m of ['custom', 'generic']) {
        const p = c.plans[m]
        lines.push(
          `| ${[
            `\`${c.query}\``,
            c.caller,
            c.tile || '—',
            m === 'custom' ? 'valeurs' : 'générique',
            describe(p.tracks),
            describe(p.entities),
            `${int(p.estimated)} / ${int(p.actual)}`,
            int(p.cost) + (p.cost > JIT_ABOVE_COST ? ' (JIT)' : ''),
            ms(p.planning),
            ms(p.execution),
          ].join(' | ')} |`
        )
      }
    }
  }
  lines.push('', '## Critère', '')
  for (const query of ['mvtTile', 'bounds']) {
    const v = verdict(sets, query)
    lines.push(
      `- \`${query}\` : **${v.yes ? 'oui' : 'non'}**. Gain net sur : ${v.winning.join(', ') || 'aucun jeu'}. ` +
        `Pertes au-delà du seuil : ${v.harmed.join(' ; ') || 'aucune'}.`
    )
  }
  return lines.join('\n') + '\n'
}

const load = () => loadavg()[0].toFixed(1).replace('.', ',')
const progress = (text) => process.stderr.write(`${text}\n`)

const sets = []
let header
for (const target of targets) {
  const [label, database] = target.split('=')
  const [server, postgis, buffers, workMem, jit] = row(
    database,
    `select current_setting('server_version'), postgis_lib_version(), current_setting('shared_buffers'),
            current_setting('work_mem'), current_setting('jit') = 'on' and pg_jit_available()`
  )
  header ??= [
    `# Banc du plan générique (\`route-tile-plan-bench.sh ${mode}\`), ${new Date().toISOString().slice(0, 16)}Z`,
    '',
    `- PostgreSQL ${server}, PostGIS ${postgis}, shared_buffers ${buffers}, work_mem ${workMem}, JIT ${jit === 't' ? 'actif' : 'absent'}`,
    `- ${ROUNDS} tours entrelacés, une connexion neuve par tour et par mode, ${WARM_UP} exécutions de chauffe puis ${RUNS} mesurées ; médianes en ms`,
  ]
  const tracks = Number(row(database, 'select count(*) from gpx_tracks')[0])
  const { cases, teams } = casesOf(database, tracks)
  progress(`${label}: ${cases.length} cases, load ${load()}`)
  for (const c of cases) {
    c.features = checkSameAnswer(database, c)
    c.ms = measureCase(database, c)
    if (judge(c).noisy) {
      c.retried = true
      c.ms = measureCase(database, c)
    }
    c.plans = Object.fromEntries(MODES.map((m) => [m, planOf(database, c, m)]))
    progress(
      `  ${c.query}, ${c.caller}, ${c.tile || '-'}: ${c.tracks} tracks, ` +
        MODES.map((m) => `${m} ${c.ms[m].median.toFixed(1)}`).join(', ') +
        ` (${c.ms.auto.settled}${judge(c).noisy ? ', noisy' : ''}), load ${load()}`
    )
    if (!copy) {
      const dir = join(work, 'plans', label)
      mkdirSync(dir, { recursive: true })
      const name = `${c.query}-${c.caller}-${c.tile}`.replace(/[^\p{L}\d]+/gu, '-')
      writeFileSync(join(dir, `${name}.txt`), MODES.map((m) => `== ${m}\n${c.plans[m].text}`).join('\n'))
    }
  }
  sets.push({ label, teams, tracks, cases })
  // Written after each set: an interrupted run keeps what it measured.
  writeFileSync(join(work, `report-${mode}.md`), report(sets, header))
}
progress(`Written to ${join(work, `report-${mode}.md`)}`)
