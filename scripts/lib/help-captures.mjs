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
