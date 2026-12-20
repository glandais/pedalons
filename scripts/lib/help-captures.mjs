// What scripts/help-captures.mjs decides, apart from what it runs, so that it can be tested without
// a phone nor the e2e stack (frontend/scripts/helpCaptures.test.mjs, docs/LEDGER_*.md WEB-293).

import path from 'node:path'

export const LANGUAGES = ['fr', 'en']
export const SURFACES = ['site', 'app']

// ------------------------------------------------------------------------------- the Android device

/** Where the Android SDK is, by the same rule as mobile/tool/e2e_env.sh. */
export function androidSdk({ env, platform, home }) {
  if (env.ANDROID_HOME) return env.ANDROID_HOME
  return path.join(home, platform === 'darwin' ? 'Library/Android/sdk' : 'Android/Sdk')
}

const isEmulator = (serial) => serial.startsWith('emulator-')

/**
 * The serial of the device the app is captured on: the only phone plugged in, or, with `--emulator`
 * only, the only emulator up. It draws every picture a little differently, hence never by accident:
 * a `requested` serial (RECETTE_DEVICE) that contradicts the option is refused too.
 */
export function chooseDevice({ requested, emulator, listDevices }) {
  if (requested) {
    if (isEmulator(requested) && !emulator) {
      throw new Error(`RECETTE_DEVICE is an emulator (${requested}) — ask for it with --emulator`)
    }
    if (!isEmulator(requested) && emulator) {
      throw new Error(`--emulator, but RECETTE_DEVICE is ${requested} — unset one of the two`)
    }
    return requested
  }
  const serials = listDevices()
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter(([serial, state]) => state?.trim() === 'device' && isEmulator(serial) === emulator)
    .map(([serial]) => serial)
  if (serials.length !== 1) {
    throw new Error(
      emulator
        ? `${serials.length} Android emulator(s) up — start one, or set RECETTE_DEVICE`
        : `${serials.length} Android phone(s) plugged in — plug one in, or set RECETTE_DEVICE`
    )
  }
  return serials[0]
}

// ---------------------------------------------------------------------------------- the passes

/**
 * The page a picture's stem (`join-ride-group`) belongs to, or `undefined`. A page id may begin
 * another one (`join` and `join-ride`): the longest it starts with, followed by `-`.
 */
export function pageOf(stem, pageIds) {
  return pageIds
    .filter((page) => stem.startsWith(`${page}-`))
    .sort((a, b) => b.length - a.length)[0]
}

/**
 * The pages captured by a run, per surface, with the pictures it `missing`: every picture of the
 * page, published or new, is expected in every language. A run of one language, or one that stopped
 * half way, must not settle pictures nobody looked at.
 */
export function capturedPages({ captured, published, pageIds }) {
  const runs = new Map()
  for (const name of captured) {
    const [stem, surface] = name.split('.')
    const page = pageOf(stem, pageIds)
    if (page) runs.set(`${page}.${surface}`, { page, surface, stems: new Set() })
  }
  for (const name of [...published, ...captured]) {
    const [stem, surface] = name.split('.')
    runs.get(`${pageOf(stem, pageIds)}.${surface}`)?.stems.add(stem)
  }
  const taken = new Set(captured)
  return [...runs.values()].map(({ page, surface, stems }) => ({
    page,
    surface,
    missing: [...stems]
      .sort()
      .flatMap((stem) => LANGUAGES.map((language) => `${stem}.${surface}.${language}`))
      .filter((name) => !taken.has(name)),
  }))
}

/** passes.json: `{ "<page>": { "site": "<instant>", "app": "<instant>" } }`. Throws on anything else. */
export function parsePasses(text) {
  const passes = JSON.parse(text)
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  if (!isObject(passes) || !Object.values(passes).every(isObject)) {
    throw new Error('not an object of pages')
  }
  return passes
}

/**
 * The passes once `runs` are noted at `instant`, sorted, without the pages that no longer exist. An
 * instant and not a day: a second run on the same day would leave nothing to commit.
 */
export function notePasses(passes, runs, { instant, pageIds }) {
  const noted = {}
  for (const page of [...pageIds].sort()) {
    const entry = {}
    for (const surface of SURFACES) {
      const ran = runs.some((run) => run.page === page && run.surface === surface)
      const value = ran ? instant : passes[page]?.[surface]
      if (value) entry[surface] = value
    }
    if (Object.keys(entry).length > 0) noted[page] = entry
  }
  return noted
}

/** Now, in UTC, to the second. */
export function passInstant(date = new Date()) {
  return `${date.toISOString().slice(0, 19)}Z`
}

// ----------------------------------------------------------------------------------- the history

const lines = (text) => text.split('\n').filter(Boolean)

/**
 * The commits that changed a scenario and that no capture run of its page, on its surface, has seen:
 * `{ commits, lastPass }`. A run is a commit that carries one of the page's pictures (`build` keeps
 * the ones that look the same) or that moves the page's own entry of passes.json forward, for a run
 * none of whose pictures changed. A run of another page, or of the other surface, proves nothing.
 *
 * Ancestry decides, not dates, which a rebase or a merge sets wrong. A merge is never a run: it only
 * brings together what its branches did.
 */
export function scenarioChangesAfter(git, { scenario, pictures, page, surface, passesFile }) {
  const withPictures = lines(
    git('log', '--full-history', '--no-merges', '--format=%H', 'HEAD', '--', ...pictures)
  )
  // Pictures never committed: nothing to compare the scenario's history with.
  if (withPictures.length === 0) return { commits: [], lastPass: null }
  const unseen = (passes) =>
    lines(git('log', '--format=%H', 'HEAD', ...passes.map((pass) => `^${pass}`), '--', scenario))

  let passes = withPictures
  let commits = unseen(passes)
  if (commits.length > 0) {
    passes = [
      ...withPictures,
      ...notedPasses(git, { page, surface, passesFile, after: withPictures }),
    ]
    commits = unseen(passes)
  }
  return {
    commits,
    lastPass: commits.length > 0 ? git('log', '--no-walk', '-1', '--format=%cI', ...passes) : null,
  }
}

/** The commits whose entry for this page and surface is later than in each of their parents. */
function notedPasses(git, { page, surface, passesFile, after }) {
  const entryAt = (commit) => {
    try {
      const entry = parsePasses(git('show', `${commit}:${passesFile}`))[page]?.[surface]
      return typeof entry === 'string' ? entry : ''
    } catch {
      // No such file yet, or one that cannot be read: no pass.
      return ''
    }
  }
  const history = ['HEAD', ...after.map((commit) => `^${commit}`), '--', passesFile]
  return lines(git('log', '--full-history', '--format=%H %P', ...history))
    .map((line) => line.split(' '))
    .filter(([commit, ...parents]) => {
      const entry = entryAt(commit)
      return entry !== '' && parents.every((parent) => entry > entryAt(parent))
    })
    .map(([commit]) => commit)
}

// ------------------------------------------------------------------------------ the pixel comparison

/** Two channels further apart than this are two colours, not two antialiasings of one. */
export const PIXEL_GAP = 48
/**
 * The side, in pixels, of the tiles a picture is compared by (the pictures are drawn at twice). They
 * overlap by half, so that a letter never falls between two of them.
 */
export const TILE = 32
/**
 * A tile with more differing pixels than this has changed: « Sign In » for « Sign in » is about 8
 * (black on white) to 10 (white on the brand blue), a changed word 100 or more. The same screen
 * drawn again on the same machine differs by none.
 */
export const TILE_LIMIT = 6

/**
 * The picture's worst zone: `{ worst, at }`, the number of differing pixels of the worst tile and
 * its position, or `null` when the sizes differ. A share of the whole picture let a changed letter
 * through. `a` and `b` are raw RGB, three bytes a pixel.
 */
export function worstTile(a, b, { tile = TILE, gap = PIXEL_GAP } = {}) {
  if (a.width !== b.width || a.height !== b.height) return null
  const { width, height } = a
  // Counted by half tile, then summed two by two in both directions.
  const step = tile / 2
  const columns = Math.ceil(width / step)
  const rows = Math.ceil(height / step)
  const counts = new Uint32Array(columns * rows)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3
      const away = Math.max(
        Math.abs(a.data[i] - b.data[i]),
        Math.abs(a.data[i + 1] - b.data[i + 1]),
        Math.abs(a.data[i + 2] - b.data[i + 2])
      )
      if (away > gap) counts[Math.floor(y / step) * columns + Math.floor(x / step)]++
    }
  }
  const count = (row, column) =>
    row < rows && column < columns ? counts[row * columns + column] : 0
  let worst = 0
  let at = { x: 0, y: 0 }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const sum =
        count(row, column) +
        count(row, column + 1) +
        count(row + 1, column) +
        count(row + 1, column + 1)
      if (sum > worst) {
        worst = sum
        at = { x: column * step, y: row * step }
      }
    }
  }
  return { worst, at }
}

// ------------------------------------------------------------------------------------- the rings

/** The ring's look, in the page's own pixels: stroke `width`, preferred `gap` to the control. */
export const RING = { width: 2.5, gap: 3, radius: 9 }
/** Under this gap, in pixels, a ring would hide its control's border: it goes inside instead. */
export const MIN_GAP = 1

/**
 * The rings to draw, `{ x, y, width, height }` each, in the order given. A ring stays outside its
 * control, `gap` away. Where two controls are too close for two rings of that gap, both gaps shrink
 * just enough to clear each other; controls that touch, or nearly (the rows of a menu), get their ring
 * inside. Never out of the `crop`.
 */
export function ringBoxes(rings, crop, { width = RING.width, gap = RING.gap } = {}) {
  const gaps = rings.map(() => gap)
  const apart = (a, b) =>
    Math.max(
      0,
      Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width)),
      Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height))
    )
  const inside = new Set()
  for (let i = 0; i < rings.length; i++) {
    for (let j = i + 1; j < rings.length; j++) {
      const room = apart(rings[i], rings[j])
      if (gaps[i] + gaps[j] + width <= room) continue
      const shared = (room - width) / 2
      if (shared < MIN_GAP) {
        inside.add(i)
        inside.add(j)
      } else {
        gaps[i] = Math.min(gaps[i], shared)
        gaps[j] = Math.min(gaps[j], shared)
      }
    }
  }
  return rings.map(({ x, y, width: w, height: h }, i) => {
    const by = inside.has(i) ? -width : gaps[i]
    const left = Math.max(x - by, crop.x + width)
    const top = Math.max(y - by, crop.y + width)
    const right = Math.min(x + w + by, crop.x + crop.width - width)
    const bottom = Math.min(y + h + by, crop.y + crop.height - width)
    return { x: left, y: top, width: right - left, height: bottom - top }
  })
}
