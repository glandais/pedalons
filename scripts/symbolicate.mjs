#!/usr/bin/env node
// Makes the minified stack of a web crash readable (docs/LEDGER_*.md ISSUE-1).
//
//   node scripts/symbolicate.mjs 27                       # an issue of glandais/pedalons-feedback
//   node scripts/symbolicate.mjs --commit 635f259 < pile  # a stack pasted on stdin
//
// The .map files of a build leave production with the next deployment, so the client bundle is
// rebuilt from the commit the issue names (about 20 s, then cached under the system's temporary
// directory). Vite puts a hash of the content in each chunk's name: a chunk found under the very
// name the stack gives is the one that crashed, and a frame whose chunk is not found is left as it
// was, never guessed. No .env takes part: the only variable that changes the bundle is
// FRONTEND_PREFETCH_AUDIT, read from the environment here (off by default, as in production).

import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { SourceMap } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { parseStack, resolvePosition, shortPath, stackOf, versionOf } from './lib/symbolicate.mjs'

const REPO = path.resolve(import.meta.dirname, '..')
const ISSUES = 'glandais/pedalons-feedback'
const CACHE = path.join(os.tmpdir(), 'pedalons-symbolicate')

function fail(message) {
  console.error(`symbolicate : ${message}`)
  process.exit(1)
}

function readInput(args) {
  if (args.length === 2 && args[0] === '--commit') {
    return { version: args[1], stack: fs.readFileSync(0, 'utf8') }
  }
  if (args.length !== 1 || !/^\d+$/.test(args[0])) {
    fail('usage : symbolicate.mjs <n° d’issue> | --commit <sha> < pile')
  }
  const body = execFileSync(
    'gh',
    ['issue', 'view', args[0], '-R', ISSUES, '--json', 'body', '--jq', '.body'],
    { encoding: 'utf8' }
  )
  return { version: versionOf(body), stack: stackOf(body) }
}

/** The full hash. The version comes from a client: only a commit of develop's history is built. */
function resolveCommit(version) {
  if (!/^[0-9a-f]{7,40}$/.test(version ?? '')) fail('aucun commit lisible dans « Version »')
  const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { encoding: 'utf8' })
  const parsed = git('rev-parse', '--verify', '--quiet', `${version}^{commit}`)
  if (parsed.status !== 0) fail(`commit ${version} absent de ce dépôt (git fetch ?)`)
  const sha = parsed.stdout.trim()
  if (git('merge-base', '--is-ancestor', sha, 'origin/develop').status !== 0) {
    fail(`${version} n’est pas dans l’historique d’origin/develop`)
  }
  return sha
}

/** The frontend directory of that commit, its client bundle built with source maps. */
function build(sha) {
  const audit = process.env.FRONTEND_PREFETCH_AUDIT === 'true'
  const target = path.join(CACHE, audit ? `${sha}-audit` : sha)
  const frontend = path.join(target, 'frontend')
  if (fs.existsSync(path.join(target, 'ok'))) return frontend

  console.error(`Reconstruction du frontend à ${sha.slice(0, 7)}…`)
  fs.rmSync(target, { recursive: true, force: true })
  fs.mkdirSync(target, { recursive: true })
  const tar = path.join(target, 'src.tar')
  // A build that works is silent: its warnings would bury the stack.
  const run = (command, args, cwd) => {
    const { status, stdout, stderr } = spawnSync(command, args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: {
        ...process.env,
        VITE_BUILD_SOURCEMAP: 'true',
        FRONTEND_PREFETCH_AUDIT: String(audit),
      },
    })
    if (status !== 0) {
      console.error(stdout, stderr)
      fail(`échec de « ${command} ${args.join(' ')} » dans ${cwd}`)
    }
  }
  run('git', ['archive', '-o', tar, sha, 'frontend', 'privacy'], REPO)
  run('tar', ['-xf', tar, '-C', target], target)
  fs.rmSync(tar)
  run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], frontend)
  run('pnpm', ['copy-legal'], frontend)
  run('pnpm', ['exec', 'vite', 'build', '--outDir', 'dist/client'], frontend)
  fs.writeFileSync(path.join(target, 'ok'), '')
  return frontend
}

const maps = new Map()
function mapFor(file) {
  if (!maps.has(file)) {
    const mapFile = `${file}.map`
    maps.set(
      file,
      fs.existsSync(mapFile)
        ? {
            map: new SourceMap(JSON.parse(fs.readFileSync(mapFile, 'utf8'))),
            resolve: (source) => path.resolve(path.dirname(file), source),
          }
        : null
    )
  }
  return maps.get(file)
}

const { version, stack } = readInput(process.argv.slice(2))
const frames = parseStack(stack)
if (!frames.some((frame) => frame.chunk)) fail('aucune trame /assets/*.js dans cette pile')

const frontend = build(resolveCommit(version))
const missing = new Set()
for (const { text, chunk, line, column } of frames) {
  const file = chunk && path.join(frontend, 'dist/client/assets', chunk)
  if (!file) {
    console.log(text)
    continue
  }
  if (!fs.existsSync(file)) {
    missing.add(chunk)
    console.log(text)
    continue
  }
  const at = resolvePosition(file, line, column, mapFor)
  if (!at) {
    console.log(text)
    continue
  }
  console.log(`    at ${shortPath(at.file, frontend)}:${at.line}:${at.column}`)
  if (at.code) console.log(`         ${at.code.slice(0, 140)}`)
}

if (missing.size) {
  console.error(
    `\nChunks absents de la reconstruction, trames laissées telles quelles : ${[...missing].join(', ')}.` +
      '\nLa pile vient d’un autre build, ou d’un build avec FRONTEND_PREFETCH_AUDIT=true.'
  )
  process.exitCode = 2
}
