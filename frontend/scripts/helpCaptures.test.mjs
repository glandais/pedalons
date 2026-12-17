// @vitest-environment node
// scripts/help-captures.mjs without a phone nor the e2e stack (docs/LEDGER_*.md WEB-293): what it
// decides, then the script itself in throwaway repositories.
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'
import {
  androidSdk,
  capturedPages,
  chooseDevice,
  notePasses,
  pageOf,
  parsePasses,
  passInstant,
} from '../../scripts/lib/help-captures.mjs'

const frontend = path.resolve(import.meta.dirname, '..')
const scripts = path.resolve(frontend, '../scripts')

describe('androidSdk', () => {
  const home = '/home/lea'

  it('is ANDROID_HOME when it is set', () => {
    expect(androidSdk({ env: { ANDROID_HOME: '/sdk' }, platform: 'darwin', home })).toBe('/sdk')
  })

  it.each([{}, { ANDROID_HOME: '' }])('is the default of the system with %o', (env) => {
    expect(androidSdk({ env, platform: 'darwin', home })).toBe('/home/lea/Library/Android/sdk')
    expect(androidSdk({ env, platform: 'linux', home })).toBe('/home/lea/Android/Sdk')
  })
})

describe('chooseDevice', () => {
  const choose = (devices, { emulator = false, requested } = {}) =>
    chooseDevice({
      requested,
      emulator,
      listDevices: () => ['List of devices attached', ...devices, '', ''].join('\n'),
    })
  const phone = '2A111FDH200ABC\tdevice'
  const avd = 'emulator-5554\tdevice'

  it('takes the phone, never the emulator that happens to be up', () => {
    expect(choose([avd, phone])).toBe('2A111FDH200ABC')
    expect(() => choose([avd])).toThrow('0 Android phone(s)')
  })

  it('takes the emulator with --emulator, never the phone', () => {
    expect(choose([avd, phone], { emulator: true })).toBe('emulator-5554')
    expect(() => choose([phone], { emulator: true })).toThrow('0 Android emulator(s)')
  })

  it('does not choose between several, nor take one that is not ready', () => {
    expect(() => choose([phone, 'R5CT\tdevice'])).toThrow('2 Android phone(s)')
    expect(() => choose([avd, 'emulator-5556\tdevice'], { emulator: true })).toThrow(
      '2 Android emulator(s)'
    )
    expect(() => choose(['R5CT\tunauthorized'])).toThrow('0 Android phone(s)')
    expect(() => choose(['emulator-5554\toffline'], { emulator: true })).toThrow(
      '0 Android emulator(s)'
    )
  })

  it('takes RECETTE_DEVICE when it agrees with the option', () => {
    expect(choose([], { requested: 'R5CT' })).toBe('R5CT')
    expect(choose([], { requested: 'emulator-5556', emulator: true })).toBe('emulator-5556')
    expect(choose([phone], { requested: '' })).toBe('2A111FDH200ABC')
  })

  it('refuses RECETTE_DEVICE when it contradicts the option', () => {
    expect(() => choose([avd], { requested: 'emulator-5554' })).toThrow('--emulator')
    expect(() => choose([phone], { requested: 'R5CT', emulator: true })).toThrow('RECETTE_DEVICE')
  })
})

describe('passes', () => {
  const pageIds = ['join', 'join-ride']
  const both = (stem) => [`${stem}.fr`, `${stem}.en`]

  it('gives a picture to the longest page id', () => {
    expect(pageOf('join-ride-group', pageIds)).toBe('join-ride')
    expect(pageOf('join-team', pageIds)).toBe('join')
    expect(pageOf('other', pageIds)).toBeUndefined()
  })

  it('finds a page captured whole, on the surface of the run only', () => {
    const published = [
      ...both('join-ride-a.site'),
      ...both('join-ride-a.app'),
      ...both('join-a.site'),
    ]
    expect(capturedPages({ captured: both('join-ride-a.site'), published, pageIds })).toEqual([
      { page: 'join-ride', surface: 'site', missing: [] },
    ])
  })

  it('names what a partial run left out: a language, a picture', () => {
    const published = [...both('join-a.site'), ...both('join-b.site')]
    const missing = (captured) => capturedPages({ captured, published, pageIds })[0].missing
    expect(missing(['join-a.site.fr', 'join-b.site.fr'])).toEqual([
      'join-a.site.en',
      'join-b.site.en',
    ])
    expect(missing(both('join-a.site'))).toEqual(['join-b.site.fr', 'join-b.site.en'])
  })

  it('names the language a new page was not captured in', () => {
    expect(capturedPages({ captured: ['join-a.app.fr'], published: [], pageIds })).toEqual([
      { page: 'join', surface: 'app', missing: ['join-a.app.en'] },
    ])
  })

  it('notes the runs, keeps the others, drops the pages that are gone, sorted', () => {
    const before = { gone: { site: 'old' }, 'join-ride': { app: 'old', site: 'old' } }
    const runs = [
      { page: 'join-ride', surface: 'site' },
      { page: 'join', surface: 'app' },
    ]
    const noted = notePasses(before, runs, { instant: 'new', pageIds: ['join-ride', 'join'] })
    expect(JSON.stringify(noted)).toBe(
      '{"join":{"app":"new"},"join-ride":{"site":"new","app":"old"}}'
    )
  })

  it('tells two runs of the same day apart', () => {
    const morning = passInstant(new Date('2026-12-17T08:00:00.123Z'))
    expect(morning).toBe('2026-12-17T08:00:00Z')
    expect(passInstant(new Date('2026-12-17T08:00:01.123Z'))).not.toBe(morning)
  })

  it.each(['', '[]', 'null', '{"join": "2026-12-17"}', '<<<<<<< HEAD'])('refuses %j', (text) => {
    expect(() => parsePasses(text)).toThrow()
  })
})

// The script runs on import and finds its repository from its own place: it is copied, with its
// library, into a small repository that has two help pages, `join` and `join-ride`.
describe('build and check --git', () => {
  const made = []
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  const CAPTURES = 'frontend/src/pages/help/captures'
  const PASSES = `${CAPTURES}/passes.json`
  const SITE = 'frontend/e2e/help/join-ride.help.ts'
  const APP = 'mobile/help_captures/join_ride.dart'

  // The machine's own git settings (signature, hooks, LFS) and a calling hook's GIT_* stay out.
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  }

  async function repository() {
    const dir = mkdtempSync(path.join(tmpdir(), 'help-captures-'))
    made.push(dir)
    const git = (...args) => execFileSync('git', args, { cwd: dir, env, stdio: 'pipe' }).toString().trim()
    const write = (file, content) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
      writeFileSync(path.join(dir, file), content)
    }
    const read = (file) => readFileSync(path.join(dir, file), 'utf8')
    const commit = (message) => {
      git('add', '-A')
      git('commit', '-q', '-m', message)
    }
    const script = (...args) => scriptWith({}, ...args)
    const scriptWith = (extra, ...args) => {
      const { status, stdout, stderr } = spawnSync(
        process.execPath,
        ['scripts/help-captures.mjs', ...args],
        { cwd: dir, env: { ...env, ...extra } }
      )
      return { status, output: `${stdout}${stderr}` }
    }
    /** What `site` or `app` leaves for `build`: plain pictures of one colour. */
    const capture = async (names, background = '#336699') => {
      for (const name of names) {
        const png = await sharp({ create: { width: 40, height: 40, channels: 3, background } })
          .png()
          .toBuffer()
        write(`.e2e/help-captures/${name}.png`, png)
        const crop = { x: 0, y: 0, width: 20, height: 20 }
        write(`.e2e/help-captures/${name}.json`, JSON.stringify({ scale: 2, crop, rings: [] }))
      }
    }
    /** Sets one entry of passes.json, as a `build` at that instant would. */
    const note = (page, surface, instant) => {
      const passes = existsSync(path.join(dir, PASSES)) ? JSON.parse(read(PASSES)) : {}
      passes[page] = { ...passes[page], [surface]: instant }
      write(PASSES, `${JSON.stringify(passes, null, 2)}\n`)
    }

    cpSync(path.join(scripts, 'help-captures.mjs'), path.join(dir, 'scripts/help-captures.mjs'), {
      recursive: true,
    })
    cpSync(
      path.join(scripts, 'lib/help-captures.mjs'),
      path.join(dir, 'scripts/lib/help-captures.mjs'),
      { recursive: true }
    )
    write('.gitignore', 'node_modules\n.e2e\n')
    write('frontend/package.json', '{}')
    symlinkSync(path.join(frontend, 'node_modules'), path.join(dir, 'frontend/node_modules'))
    for (const page of ['join', 'join-ride']) {
      write(`frontend/src/pages/help/content/${page}.fr.md`, '')
      write(`frontend/e2e/help/${page}.help.ts`, '1')
    }
    write(APP, '1')
    git('init', '-q', '-b', 'main')
    await capture(['join-a.site', 'join-ride-a.site', 'join-ride-a.app'].flatMap(languages))
    expect(script('build')).toMatchObject({ status: 0 })
    // As before passes.json existed: the pictures alone are the first run.
    rmSync(path.join(dir, PASSES))
    commit('pictures')
    return { dir, git, write, read, commit, script, scriptWith, capture, note }
  }

  const languages = (name) => [`${name}.fr`, `${name}.en`]
  const upToDate = { status: 0, output: expect.stringContaining('2 page(s) up to date') }
  const outOfDate = (surface) => ({
    status: 1,
    output: expect.stringContaining(`join-ride  ${surface}: scenario changed`),
  })

  it(
    'settles a page captured again whose pictures did not change',
    { timeout: 60_000 },
    async () => {
      const { git, write, commit, script, capture } = await repository()
      expect(script('check', '--git')).toEqual(upToDate)
      write(SITE, '2')
      commit('scenario')
      expect(script('check', '--git')).toEqual(outOfDate('site'))

      await capture(languages('join-ride-a.site'))
      expect(script('build').output).toContain('0 picture(s) written, 2 unchanged')
      expect(git('status', '--porcelain', '-uall')).toBe(`?? ${PASSES}`)
      // Not committed yet, it settles nothing.
      expect(script('check', '--git')).toEqual(outOfDate('site'))
      commit('run')
      expect(script('check', '--git')).toEqual(upToDate)

      write(SITE, '3')
      expect(script('check', '--git').output).toContain('modified in the working tree')
      commit('scenario again')
      expect(script('check', '--git')).toEqual(outOfDate('site'))
    }
  )

  it('does not note a run of one language, and says so', { timeout: 60_000 }, async () => {
    const { read, script, capture } = await repository()
    await capture(['join-ride-a.site.fr'])
    expect(script('build').output).toContain('not noted, without join-ride-a.site.en')
    expect(read(PASSES)).toBe('{}\n')
  })

  it('writes nothing over a passes.json it cannot read', { timeout: 60_000 }, async () => {
    const { git, write, commit, script, capture } = await repository()
    write(PASSES, '<<<<<<< HEAD')
    commit('conflict')
    await capture(languages('join-ride-a.site'), '#cc0000')
    expect(script('build')).toMatchObject({
      status: 1,
      output: expect.stringContaining('passes.json cannot be read'),
    })
    expect(git('status', '--porcelain')).toBe('')
  })

  it('still counts a commit that carries a picture of the page', { timeout: 60_000 }, async () => {
    const { write, commit, script, capture } = await repository()
    write(SITE, '2')
    await capture(['join-ride-a.site.fr'], '#cc0000')
    expect(script('build').output).toContain('1 picture(s) written')
    commit('scenario and one picture')
    expect(script('check', '--git')).toEqual(upToDate)
  })

  it(
    'is not settled by another page, the other surface, nor an older instant',
    { timeout: 60_000 },
    async () => {
      const { write, commit, script, note } = await repository()
      note('join-ride', 'site', '2026-12-10T08:00:00Z')
      commit('run')
      write(SITE, '2')
      write(APP, '2')
      commit('scenarios')
      note('join', 'site', '2026-12-11T08:00:00Z')
      commit('run of another page')
      expect(script('check', '--git')).toEqual(outOfDate('site'))
      expect(script('check', '--git')).toEqual(outOfDate('app'))
      note('join-ride', 'app', '2026-12-11T09:00:00Z')
      commit('run of the app')
      expect(script('check', '--git')).toEqual(outOfDate('site'))
      expect(script('check', '--git').output).not.toContain('app:')
      note('join-ride', 'site', '2026-12-09T08:00:00Z')
      commit('revert')
      expect(script('check', '--git')).toEqual(outOfDate('site'))
    }
  )

  it('sees through a merge, which is no run of its own', { timeout: 60_000 }, async () => {
    const { git, write, commit, script, note } = await repository()
    note('join', 'site', '2026-12-10T08:00:00Z')
    note('join-ride', 'site', '2026-12-10T08:00:00Z')
    commit('first runs')
    git('checkout', '-q', '-b', 'runs')
    note('join-ride', 'site', '2026-12-11T08:00:00Z')
    commit('run that has not seen main')
    git('checkout', '-q', 'main')
    write(SITE, '2')
    note('join', 'site', '2026-12-12T08:00:00Z')
    commit('scenario')
    // Both sides changed passes.json: the merge is a version of its own, put together by hand.
    git('merge', '-q', '--no-commit', '-s', 'ours', 'runs')
    note('join-ride', 'site', '2026-12-11T08:00:00Z')
    commit('merge')
    expect(git('log', '-1', '--format=%P').split(' ')).toHaveLength(2)
    expect(script('check', '--git')).toEqual(outOfDate('site'))
    note('join-ride', 'site', '2026-12-13T08:00:00Z')
    commit('run after the merge')
    expect(script('check', '--git')).toEqual(upToDate)
  })

  it('keeps a run merged from its branch', { timeout: 60_000 }, async () => {
    const { git, write, commit, script, note } = await repository()
    git('checkout', '-q', '-b', 'runs')
    write(SITE, '2')
    commit('scenario')
    note('join-ride', 'site', '2026-12-11T08:00:00Z')
    commit('run')
    git('checkout', '-q', 'main')
    write('other', '')
    commit('other')
    git('merge', '-q', '--no-edit', 'runs')
    expect(script('check', '--git')).toEqual(upToDate)
  })

  it('refuses the emulator for the app unless asked for', { timeout: 60_000 }, async () => {
    const { dir, write, scriptWith } = await repository()
    write('.e2e/demo.json', '{}')
    // An adb that sees one emulator, where the store's app is: the script stops before it captures.
    const adb = 'sdk/platform-tools/adb'
    write(
      adb,
      `#!/bin/sh
if [ "$1" = devices ]; then printf 'List of devices attached\\nemulator-5554\\tdevice\\n\\n'
else echo 'package:fr.pedalons.mobile installer=com.android.vending'; fi
`
    )
    chmodSync(path.join(dir, adb), 0o755)
    const app = (RECETTE_DEVICE, ...args) =>
      scriptWith({ ANDROID_HOME: path.join(dir, 'sdk'), RECETTE_DEVICE }, 'app', ...args)

    expect(app('')).toEqual({
      status: 1,
      output: expect.stringContaining('0 Android phone(s) plugged in'),
    })
    expect(app('emulator-5554')).toEqual({
      status: 1,
      output: expect.stringContaining('ask for it with --emulator'),
    })
    const { output } = app('', '--emulator')
    expect(output).toContain('Never publish some pages from the phone')
    expect(output).toContain("the store's app is on emulator-5554")
  })
})
