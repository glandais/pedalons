#!/usr/bin/env node
// The help centre's screenshots, from the demo clubs to the files the pages show
// (docs/LEDGER_*.md WEB-293). Everything about it is in frontend/e2e/help/README.md.
//
//   scripts/recette.sh up                        first: the e2e stack, on the code to capture
//   node scripts/help-captures.mjs               everything below, in order
//   node scripts/help-captures.mjs seed [--rebuild]      the demo clubs on the e2e stack
//   node scripts/help-captures.mjs site [page…]  the site's screens (Playwright)
//   node scripts/help-captures.mjs app  [page…]  the app's screens (Patrol, the Android phone)
//   node scripts/help-captures.mjs build         raw pictures -> frontend/src/pages/help/captures/
//   node scripts/help-captures.mjs check [page…] [--git]   which pictures are out of date (exit 1)
//
// `site`, `app` and `check` take help page ids (`join-ride`); `--lang fr` keeps one language.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request as httpRequest } from 'node:http'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const raw = path.join(root, '.e2e/help-captures')
const published = path.join(root, 'frontend/src/pages/help/captures')
const demoFile = path.join(root, '.e2e/demo.json')
const PACKAGE = 'fr.pedalons.mobile'
const APP_PORT = 8199
const STACK_PORT = 8190
const LANGUAGES = ['fr', 'en']
/** The ring around what a step names: brand orange (docs/BRANDING.md §3), clear of the control. */
const RING = { color: '#e8590c', width: 2.5, gap: 3, radius: 9 }
/** Fewer than one pixel in two thousand visibly different: the same picture, for `build` and `check`. */
const SAME_LOOK = 0.0005

const [command = 'all', ...rest] = process.argv.slice(2)
const langFlag = rest.indexOf('--lang')
const languages = langFlag < 0 ? LANGUAGES : [rest[langFlag + 1]]
if (languages.some((language) => !LANGUAGES.includes(language))) fail('--lang fr or --lang en')
const pages = rest.filter((arg, i) => !arg.startsWith('--') && (langFlag < 0 || i !== langFlag + 1))

const steps = { seed, site, app, build }
if (command !== 'all' && command !== 'check' && !steps[command]) {
  fail(`unknown command ${command} — seed, site, app, build, check, or nothing for the first four`)
}
try {
  // `check` is never part of `all`: it compares, `build` writes.
  const chosen =
    command === 'all' ? Object.values(steps) : command === 'check' ? [check] : [steps[command]]
  for (const step of chosen) await step()
} catch (error) {
  fail(error.message)
}

function fail(message) {
  console.error(`help-captures: ${message}`)
  process.exit(1)
}

/** Runs a command with its output on screen; its failure is ours. */
function run(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { stdio: 'inherit', ...options })
    child.on('error', reject)
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${file} ${args[0]} exited with ${code}`))
    )
  })
}

async function seed() {
  const args = ['mobile/screenshots/seed.py', '--target', 'e2e']
  if (rest.includes('--rebuild')) args.push('--rebuild')
  await run('python3', args, { cwd: root })
}

// ------------------------------------------------------------------------------------- the site

async function site() {
  const projects = languages.map((language) => `--project=${language}`)
  const files = pages.map((page) => `e2e/help/${page}.help.ts`)
  await run(
    'pnpm',
    ['exec', 'playwright', 'test', '-c', 'playwright.help.config.ts', ...projects, ...files],
    { cwd: path.join(root, 'frontend') }
  )
}

// -------------------------------------------------------------------------------------- the app

/**
 * The scenarios run inside the app (mobile/help_captures/, Patrol) and cannot see its maps nor the
 * system's own drawing: they ask this process for each picture, over `adb reverse`, with the crop
 * and the rings; `screencap` takes it from outside.
 */
async function app() {
  if (!existsSync(demoFile)) fail('no demo clubs yet — node scripts/help-captures.mjs seed')
  const sdk = process.env.ANDROID_HOME ?? path.join(homedir(), 'Library/Android/sdk')
  const bin = path.join(sdk, 'platform-tools/adb')
  const serial = process.env.RECETTE_DEVICE ?? onlyPhone(bin)
  const adb = (...args) =>
    execFileSync(bin, ['-s', serial, ...args], { maxBuffer: 64 * 1024 * 1024 })
  const shell = (...args) =>
    adb('shell', ...args)
      .toString()
      .trim()

  // Patrol reinstalls, then uninstalls the app: never over the one from the store.
  if (/installer=com\.android\.vending/.test(shell('pm', 'list', 'packages', '-i', PACKAGE))) {
    fail(`the store's app is on ${serial}: uninstall it first, its session would be lost`)
  }

  // Nothing of the phone's owner may show: no heads-up notification over the app; the status bar is
  // cropped out. Nothing may move for ever either: an empty state's icon floats, unless the phone
  // asks for no animations, which Flutter reads in `transition_animation_scale`. These settings are
  // given back at the end, interrupted or not.
  const settings = [
    ['heads_up_notifications_enabled', '0'],
    ['stay_on_while_plugged_in', '7'],
    ['transition_animation_scale', '0'],
  ].map(([key, value]) => ({ key, value, before: shell('settings', 'get', 'global', key) }))
  const restore = () => {
    for (const { key, before } of settings) {
      if (before === 'null') shell('settings', 'delete', 'global', key)
      else shell('settings', 'put', 'global', key, before)
    }
    adb('reverse', '--remove', `tcp:${APP_PORT}`)
  }

  // Loaded here: the other steps do without the demo tracks it reads.
  const { answersFor } = await import('../frontend/e2e/help/answers.ts')
  let answers = {}

  const server = createServer(async (request, response) => {
    try {
      if (!request.url.startsWith('/help-captures/')) return await relay(request, response, answers)
      let body = ''
      for await (const chunk of request) body += chunk
      if (request.url === '/help-captures/start') {
        const { page, language } = JSON.parse(body)
        answers = answersFor(page, language)
        response.setHeader('Content-Type', 'application/json')
        response.end(readFileSync(demoFile))
        return
      }
      const { id, language, ...shot } = JSON.parse(body)
      if (!/^[a-z0-9-]+$/.test(id) || !LANGUAGES.includes(language)) throw new Error(`bad id ${id}`)
      const file = path.join(raw, `${id}.app.${language}`)
      mkdirSync(raw, { recursive: true })
      writeFileSync(`${file}.png`, await stillScreen(() => adb('exec-out', 'screencap', '-p')))
      writeFileSync(`${file}.json`, JSON.stringify(shot))
      console.log(`help-captures: ${id}.app.${language}`)
      response.end()
    } catch (error) {
      console.error('help-captures:', error)
      response.writeHead(500).end(String(error))
    }
  })
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(APP_PORT, '127.0.0.1', resolve)
  )

  const interrupted = () => {
    restore()
    process.exit(130)
  }
  process.once('SIGINT', interrupted)
  process.once('SIGTERM', interrupted)
  try {
    for (const { key, value } of settings) shell('settings', 'put', 'global', key, value)
    shell('input', 'keyevent', 'KEYCODE_WAKEUP')
    adb('reverse', `tcp:${APP_PORT}`, `tcp:${APP_PORT}`)
    await run(
      'bash',
      [
        'e2e.sh',
        '-t',
        'help_captures/help_captures_test.dart',
        // Patrol writes the test's name in red over the app otherwise.
        '--no-label',
        // After e2e.sh's own: the last definition wins.
        `--dart-define=API_BASE_URL=http://localhost:${APP_PORT}`,
        `--dart-define=HELP_CAPTURES_LANGUAGES=${languages.join('+')}`,
        `--dart-define=HELP_CAPTURES_PAGES=${pages.join('+')}`,
      ],
      {
        cwd: path.join(root, 'mobile'),
        env: { ...process.env, E2E_PLATFORM: 'android', PATROL_DEVICE: serial },
      }
    )
  } finally {
    process.off('SIGINT', interrupted)
    process.off('SIGTERM', interrupted)
    // The app's change stream never ends by itself.
    server.close()
    server.closeAllConnections()
    restore()
  }
}

/**
 * The stack's API as the app sees it: every request goes through, and the few that answers.ts names
 * come back as production would answer them.
 */
async function relay(request, response, answers) {
  const answer = answers[`${request.method} ${request.url.split('?')[0]}`]
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  if (answer?.replace) {
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(answer.replace()))
    return
  }
  // `host` as the stack knows itself (the backend tells its site by it); no compressed answer to read.
  const headers = {
    ...request.headers,
    host: `localhost:${STACK_PORT}`,
    'accept-encoding': 'identity',
  }
  const upstream = await new Promise((resolve, reject) => {
    const sent = httpRequest(
      { host: '127.0.0.1', port: STACK_PORT, method: request.method, path: request.url, headers },
      resolve
    )
    sent.on('error', reject)
    sent.end(Buffer.concat(chunks))
  })
  if (!answer || upstream.statusCode !== 200) {
    response.on('close', () => upstream.destroy())
    response.writeHead(upstream.statusCode, upstream.headers)
    upstream.pipe(response)
    return
  }
  let body = ''
  for await (const chunk of upstream.setEncoding('utf8')) body += chunk
  const { 'content-length': _length, 'transfer-encoding': _encoding, ...kept } = upstream.headers
  response.writeHead(200, kept)
  response.end(JSON.stringify(answer.change(JSON.parse(body))))
}

/** Physical devices only, as scripts/recette.sh: never an emulator that happens to be up. */
function onlyPhone(bin) {
  const serials = execFileSync(bin, ['devices'])
    .toString()
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter(([serial, state]) => state?.trim() === 'device' && !serial.startsWith('emulator-'))
    .map(([serial]) => serial)
  if (serials.length !== 1) {
    fail(`${serials.length} Android phone(s) plugged in — plug one in, or set RECETTE_DEVICE`)
  }
  return serials[0]
}

/** The first picture identical to the one before it, taken a second apart. */
async function stillScreen(take) {
  let previous = take()
  for (let i = 0; i < 20; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const current = take()
    if (current.equals(previous)) return current
    previous = current
  }
  // The last two, to see what moves.
  const moving = path.join(root, '.e2e/help-captures-moving')
  mkdirSync(moving, { recursive: true })
  writeFileSync(path.join(moving, 'a.png'), previous)
  writeFileSync(path.join(moving, 'b.png'), take())
  throw new Error(`the screen never stands still: ${path.relative(root, moving)}`)
}

// ------------------------------------------------------------------------------------ the files

/**
 * Crops, rings and encodes every raw picture. A picture that did not really change keeps its file:
 * a new run would otherwise rewrite them all, each time, in the repository's history.
 */
async function build() {
  const sharp = loadSharp()
  const names = rawNames(raw)
  if (names.length === 0) fail('no raw picture — node scripts/help-captures.mjs site')
  mkdirSync(published, { recursive: true })
  const sizesFile = path.join(published, 'sizes.json')
  const sizes = existsSync(sizesFile) ? JSON.parse(readFileSync(sizesFile, 'utf8')) : {}

  let written = 0
  for (const name of names) {
    const { encoded, size } = await prepare(sharp, raw, name)
    const target = path.join(published, `${name}.webp`)
    if (existsSync(target) && (await sameLook(sharp, target, encoded))) continue
    writeFileSync(target, encoded)
    sizes[name] = size
    written++
    console.log(
      `help-captures: ${name}.webp  ${size.width} x ${size.height}, ${Math.round(encoded.length / 1024)} KB`
    )
  }
  for (const name of Object.keys(sizes)) {
    if (!existsSync(path.join(published, `${name}.webp`))) delete sizes[name]
  }
  const sorted = Object.fromEntries(Object.entries(sizes).sort(([a], [b]) => (a < b ? -1 : 1)))
  writeFileSync(sizesFile, `${JSON.stringify(sorted, null, 2)}\n`)
  rmSync(raw, { recursive: true })
  console.log(`help-captures: ${written} picture(s) written, ${names.length - written} unchanged`)
}

function loadSharp() {
  return createRequire(path.join(root, 'frontend/package.json'))('sharp')
}

/** The raw pictures of a directory, by name, each with its crop (`<name>.png` + `<name>.json`). */
function rawNames(dir) {
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.slice(0, -'.json'.length))
        .sort()
    : []
}

/**
 * A raw picture as the page shows it: cropped, ringed, at twice its size, in WebP. `build` and
 * `check` both go through it, so that they never disagree.
 */
async function prepare(sharp, dir, name) {
  const { scale, crop, rings } = JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8'))
  const source = sharp(path.join(dir, `${name}.png`))
  const { width, height } = await source.metadata()
  const left = Math.round(crop.x * scale)
  const top = Math.round(crop.y * scale)
  const area = {
    left,
    top,
    width: Math.min(width - left, Math.round(crop.width * scale)),
    height: Math.min(height - top, Math.round(crop.height * scale)),
  }
  const overlay = ringsIn(rings, crop).map(
    (ring) =>
      `<rect x="${ring.x * scale - left}" y="${ring.y * scale - top}"` +
      ` width="${ring.width * scale}" height="${ring.height * scale}"` +
      ` rx="${RING.radius * scale}" fill="none" stroke="${RING.color}" stroke-width="${RING.width * scale}"/>`
  )
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${area.width}" height="${area.height}">${overlay.join('')}</svg>`
  const cropped = await source.extract(area).removeAlpha().png().toBuffer()
  // Twice the size it is shown at is enough for any screen, the phone's 2.6 included.
  const picture = await sharp(cropped)
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer()
  const size = {
    width: Math.round(area.width / scale),
    height: Math.round(area.height / scale),
  }
  const encoded = await sharp(picture)
    .resize(size.width * 2, size.height * 2, { fit: 'fill' })
    .webp({ quality: 82, effort: 6 })
    .toBuffer()
  return { encoded, size }
}

// ------------------------------------------------------------------------------------ the check

/**
 * Which published pictures are out of date, without touching them (docs/LEDGER_*.md WEB-293). Two
 * signals: a scenario committed after its pictures (git alone: the app's too, with no phone), then,
 * unless `--git`, the site captured again aside and compared as `build` would. Exits 1 on anything
 * found, so that a screen that changed without its scenario failing is no longer missed.
 */
async function check() {
  const asked = pages.length > 0 ? pages : helpPages()
  const unknown = asked.filter((page) => !helpPages().includes(page))
  if (unknown.length > 0) fail(`no help page ${unknown.join(', ')}`)
  const found = []

  for (const page of asked) {
    for (const [surface, scenario] of [
      ['site', `frontend/e2e/help/${page}.help.ts`],
      ['app', `mobile/help_captures/${page.replaceAll('-', '_')}.dart`],
    ]) {
      if (!existsSync(path.join(root, scenario))) continue
      const pictures = publishedPictures(page, surface).map((name) =>
        path.relative(root, path.join(published, `${name}.webp`))
      )
      if (pictures.length === 0) continue
      const changed = git('status', '--porcelain', '--', scenario) !== ''
      const after = scenarioChangesAfter(scenario, pictures)
      if (changed || after.length > 0) {
        const when = changed
          ? 'modified in the working tree'
          : `${after.map((commit) => commit.slice(0, 9)).join(', ')} after ${day(lastCommit(...pictures))}`
        found.push(`${page}  ${surface}: scenario changed after its pictures (${when})`)
      }
    }
  }

  let failed = null
  let compared = 0
  if (!rest.includes('--git')) {
    const checkDir = path.join(root, '.e2e/help-captures-check')
    const checkRaw = path.join(checkDir, 'raw')
    rmSync(checkDir, { recursive: true, force: true })
    mkdirSync(checkRaw, { recursive: true })
    const projects = languages.map((language) => `--project=${language}`)
    const files = asked.map((page) => `e2e/help/${page}.help.ts`)
    try {
      await run(
        'pnpm',
        ['exec', 'playwright', 'test', '-c', 'playwright.help.config.ts', ...projects, ...files],
        {
          cwd: path.join(root, 'frontend'),
          env: { ...process.env, HELP_CAPTURES_RAW: checkRaw },
        }
      )
    } catch (error) {
      // What was captured before the failure is still compared below.
      failed = error.message
    }
    const sharp = loadSharp()
    for (const name of rawNames(checkRaw)) {
      const target = path.join(published, `${name}.webp`)
      const { encoded } = await prepare(sharp, checkRaw, name)
      if (!existsSync(target)) {
        compared++
        found.push(`${name}  no published file`)
        writeFileSync(path.join(checkDir, `${name}.png`), await sharp(encoded).png().toBuffer())
        continue
      }
      const share = await difference(sharp, target, encoded)
      if (share !== null && share < SAME_LOOK) continue
      compared++
      found.push(
        share === null
          ? `${name}  different size`
          : `${name}  different (${(share * 100).toFixed(1)} % of the pixels)`
      )
      writeFileSync(path.join(checkDir, `${name}.png`), await sideBySide(sharp, target, encoded))
    }
    // Pictures the page shows that this run did not take: their step was never reached.
    for (const page of asked) {
      for (const language of languages) {
        for (const name of publishedPictures(page, 'site').filter((n) =>
          n.endsWith(`.${language}`)
        )) {
          if (!existsSync(path.join(checkRaw, `${name}.json`)) && failed === null) {
            found.push(`${name}  no longer captured by its scenario`)
          }
        }
      }
    }
    rmSync(checkRaw, { recursive: true, force: true })
  }

  for (const line of found) console.log(`help-captures: ${line}`)
  if (failed) {
    console.log(
      `help-captures: a scenario failed (${failed}) — its screen changed, or the stack is not ready (seed?): see Playwright's report above`
    )
  }
  if (compared > 0) {
    console.log('help-captures: old | new, side by side, in .e2e/help-captures-check/')
  }
  if (found.length > 0 || failed) {
    console.log(
      'help-captures: out of date — `site <page…>` then `build`, look at the pictures, commit them'
    )
    process.exit(1)
  }
  console.log(`help-captures: ${asked.length} page(s) up to date`)
}

/** The help pages that have a scenario on the site, by id. */
function helpPages() {
  return readdirSync(path.join(root, 'frontend/e2e/help'))
    .filter((file) => file.endsWith('.help.ts'))
    .map((file) => file.slice(0, -'.help.ts'.length))
    .sort()
}

/**
 * The published pictures of a page on one surface, by name (`join-ride-group.site.fr`). A name is
 * `<page>-<picture>.<surface>.<lang>`, and a page id may begin another one (`join` and `join-ride`):
 * a picture belongs to the longest page id it starts with, followed by `-`.
 */
function publishedPictures(page, surface) {
  return readdirSync(published)
    .filter((file) => file.endsWith('.webp'))
    .map((file) => file.slice(0, -'.webp'.length))
    .filter((name) => {
      const [stem, pictureSurface] = name.split('.')
      return pictureSurface === surface && pageOf(stem) === page
    })
    .sort()
}

/** The page a picture's stem (`join-ride-group`) belongs to, or `undefined`. */
function pageOf(stem) {
  return helpContentPages()
    .filter((page) => stem.startsWith(`${page}-`))
    .sort((a, b) => b.length - a.length)[0]
}

/** Every help page, by id, from its Markdown (`<page>.<lang>.md`): with a scenario or not. */
function helpContentPages() {
  // Cached on the function: the commands run from top-level code, before a module `let` would be set.
  helpContentPages.cache ??= [
    ...new Set(
      readdirSync(path.join(root, 'frontend/src/pages/help/content'))
        .filter((file) => file.endsWith('.md'))
        .map((file) => file.split('.')[0])
    ),
  ]
  return helpContentPages.cache
}

function git(...args) {
  return execFileSync('git', args, { cwd: root }).toString().trim()
}

/** The commit date of the last commit touching these files, as an ISO string. */
function lastCommit(...files) {
  return git('log', '-1', '--format=%cI', '--', ...files)
}

/**
 * The commits that changed a scenario since its pictures last did, but carry none of them: a commit
 * that does was a capture run of this page, whose `build` kept the pictures that looked the same. A
 * capture commit of another page, or of the other surface, proves nothing about this one.
 */
function scenarioChangesAfter(scenario, pictures) {
  const since = git('log', '-1', '--format=%H', '--', ...pictures)
  // Pictures never committed: nothing to compare the scenario's history with.
  if (since === '') return []
  const own = new Set(pictures)
  return git('log', '--format=%H', `${since}..HEAD`, '--', scenario)
    .split('\n')
    .filter(Boolean)
    .filter(
      (commit) =>
        !git('diff-tree', '--no-commit-id', '--name-only', '-r', commit)
          .split('\n')
          .some((file) => own.has(file))
    )
}

function day(iso) {
  return iso.slice(0, 10)
}

/** The published picture and the new one, next to each other, on white. */
async function sideBySide(sharp, file, encoded) {
  const [a, b] = await Promise.all([sharp(file).png().toBuffer(), sharp(encoded).png().toBuffer()])
  const [ma, mb] = await Promise.all([sharp(a).metadata(), sharp(b).metadata()])
  const gap = 24
  return sharp({
    create: {
      width: ma.width + gap + mb.width,
      height: Math.max(ma.height, mb.height),
      channels: 3,
      background: '#ffffff',
    },
  })
    .composite([
      { input: a, left: 0, top: 0 },
      { input: b, left: ma.width + gap, top: 0 },
    ])
    .png()
    .toBuffer()
}

/**
 * The rings to draw: clear of their control, unless two would then cross (the rows of a menu) — they
 * are drawn inside it instead —, and never out of the picture.
 */
function ringsIn(rings, crop) {
  const grown = (by) =>
    rings.map(({ x, y, width, height }) => {
      const edge = RING.width
      const left = Math.max(x - by, crop.x + edge)
      const top = Math.max(y - by, crop.y + edge)
      const right = Math.min(x + width + by, crop.x + crop.width - edge)
      const bottom = Math.min(y + height + by, crop.y + crop.height - edge)
      return { x: left, y: top, width: right - left, height: bottom - top }
    })
  const outside = grown(RING.gap)
  const cross = outside.some((a, i) =>
    outside.some(
      (b, j) =>
        i < j &&
        a.x < b.x + b.width + RING.width &&
        b.x < a.x + a.width + RING.width &&
        a.y < b.y + b.height + RING.width &&
        b.y < a.y + a.height + RING.width
    )
  )
  return cross ? grown(-RING.width) : outside
}

/** Same size, and the same look. */
async function sameLook(sharp, file, encoded) {
  const share = await difference(sharp, file, encoded)
  return share !== null && share < SAME_LOOK
}

/** The share of pixels visibly different, or null when the sizes differ. */
async function difference(sharp, file, encoded) {
  const pixels = (input) => sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const [a, b] = await Promise.all([pixels(file), pixels(encoded)])
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return null
  let different = 0
  for (let i = 0; i < a.data.length; i += 3) {
    const gap = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2])
    )
    if (gap > 48) different++
  }
  return different / (a.info.width * a.info.height)
}
