// POST /csp-report: where browsers send the violations of the site's CSP (docs/LEDGER_*.md SEC-31).
// Each report becomes one compact JSON line on stdout, which reaches Loki with the container's other
// logs ({service="frontend"} |= "[csp-report]").
//
// Anyone can post here, so the route must not become a way to flood or forge the log:
// - bodies over `limitBytes` are refused before being parsed, and only report content types are read;
// - each client has `maxLinesPerClient` lines per `windowMs`, so one sender cannot use up the log and
//   hide the real reports, and everyone together `maxLinesPerWindow`, whatever the sender — then one
//   line says how many were dropped;
// - a violation already logged in the window is counted, whoever sends it, and the window ends with one
//   line carrying the count: `repeated` occurrences after the first, from `clients` distinct clients;
// - a client is remembered only once it has cost a line, until the window closes: the memory is bounded
//   by `maxLinesPerWindow`, with no eviction to play with. Its address never reaches the log;
// - only known fields are logged, each a short string or an integer, URLs without their query or
//   fragment (a page URL can carry a token), and the line is JSON, so a newline cannot start a
//   forged one. No script sample is kept: the policy does not ask for one ('report-sample').

import express from 'express'
import { clientKey } from './clientAddress.js'
import { REPORT_PATH } from './csp.js'

const REPORT_TYPES = ['application/csp-report', 'application/reports+json', 'application/json']
const MAX_FIELD = 256
const MAX_REPORTS_PER_REQUEST = 20
/** Distinct clients remembered per violation: `"clients":100` reads « 100 or more ». */
const MAX_CLIENTS_COUNTED = 100

/** A URL without its query and fragment; keywords such as `inline` or `eval` stay as they are. */
function stripUrl(value) {
  if (typeof value !== 'string') return undefined
  let text = value
  try {
    const parsed = new URL(value)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      text = parsed.origin + parsed.pathname
    } else {
      text = parsed.protocol // data:, blob:… — the rest is content, not a location
    }
  } catch {
    text = value.split(/[?#]/)[0]
  }
  return shortText(text)
}

function shortText(value) {
  if (typeof value !== 'string') return undefined
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '')
  return clean.length > MAX_FIELD ? `${clean.slice(0, MAX_FIELD)}…` : clean
}

function integer(value) {
  const number = Number(value)
  return Number.isInteger(number) && number >= 0 && number < 1e9 ? number : undefined
}

/**
 * The violations of a report body, as the two formats send them: `report-uri`'s
 * `{"csp-report": {...}}` (kebab-case keys) and the Reporting API's array of
 * `{type: "csp-violation", body: {...}}` (camelCase keys). Anything else yields nothing.
 */
export function violationsOf(payload) {
  const raw = []
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      if (entry && entry.type === 'csp-violation' && entry.body && typeof entry.body === 'object')
        raw.push(entry.body)
    }
  } else if (payload && typeof payload === 'object' && payload['csp-report']) {
    if (typeof payload['csp-report'] === 'object') raw.push(payload['csp-report'])
  }
  return raw.slice(0, MAX_REPORTS_PER_REQUEST).map((body) => {
    const pick = (...keys) => keys.map((key) => body[key]).find((value) => value !== undefined)
    const violation = {
      documentURL: stripUrl(pick('documentURL', 'document-uri')),
      blockedURL: stripUrl(pick('blockedURL', 'blocked-uri')),
      directive: shortText(pick('effectiveDirective', 'effective-directive', 'violated-directive')),
      disposition: shortText(pick('disposition')),
      sourceFile: stripUrl(pick('sourceFile', 'source-file')),
      line: integer(pick('lineNumber', 'line-number')),
      column: integer(pick('columnNumber', 'column-number')),
      status: integer(pick('statusCode', 'status-code')),
    }
    for (const key of Object.keys(violation)) {
      if (violation[key] === undefined) delete violation[key]
    }
    return violation
  })
}

/**
 * Mounts POST /csp-report on `app`. `log` is there for the tests. Returns `flush()`, which closes the
 * window at once: for the process's exit, so the pending counts are not lost.
 */
export function mountCspReportRoute(
  app,
  {
    log = (line) => console.log(line),
    windowMs = 60_000,
    maxLinesPerWindow = 120,
    // One full request of a real browser passes whole.
    maxLinesPerClient = MAX_REPORTS_PER_REQUEST,
    limitBytes = 16 * 1024,
  } = {}
) {
  // The window opens with its first line and a timer closes it: a lone burst gets its counts without
  // waiting for another report, and no client outlives its window in memory.
  let timer = null
  let lines = 0
  let dropped = 0
  const linesByClient = new Map()
  const seen = new Map() // the JSON of a violation → its repetitions

  const write = (entry) => log(`[csp-report] ${JSON.stringify(entry)}`)

  const flush = () => {
    clearTimeout(timer)
    timer = null
    for (const { violation, repeated, clients } of seen.values()) {
      if (repeated > 0) write({ ...violation, repeated, clients: clients.size })
    }
    if (dropped > 0) write({ dropped })
    lines = 0
    dropped = 0
    linesByClient.clear()
    seen.clear()
  }

  const exhausted = (client) =>
    lines >= maxLinesPerWindow || (linesByClient.get(client) ?? 0) >= maxLinesPerClient

  /** Takes one line from both budgets, or counts a drop. */
  const takeLine = (client) => {
    if (exhausted(client)) {
      dropped += 1
      return false
    }
    lines += 1
    linesByClient.set(client, (linesByClient.get(client) ?? 0) + 1)
    timer ??= setTimeout(flush, windowMs).unref()
    return true
  }

  const record = (violation, client) => {
    const key = JSON.stringify(violation)
    const known = seen.get(key)
    if (!known) {
      if (!takeLine(client)) return
      seen.set(key, { violation, repeated: 0, clients: new Set([client]) })
      write(violation)
      return
    }
    // The first repetition pays for the count line, the next ones are free: the cap stays true.
    if (known.repeated === 0 && !takeLine(client)) return
    known.repeated += 1
    if (known.clients.size < MAX_CLIENTS_COUNTED) known.clients.add(client)
  }

  app.post(
    REPORT_PATH,
    (req, res, next) => {
      const client = clientKey(req)
      // Out of budget: refuse before reading anything.
      if (exhausted(client)) {
        dropped += 1
        res.status(429).set('Cache-Control', 'no-store').end()
        return
      }
      res.locals.cspReportClient = client
      next()
    },
    express.text({ type: REPORT_TYPES, limit: limitBytes }),
    (req, res) => {
      res.set('Cache-Control', 'no-store')
      if (typeof req.body !== 'string') {
        res.status(415).end()
        return
      }
      let payload
      try {
        payload = JSON.parse(req.body)
      } catch {
        res.status(400).end()
        return
      }
      for (const violation of violationsOf(payload)) record(violation, res.locals.cspReportClient)
      res.status(204).end()
    },
    // The body parser's refusals (413 too large, 400 bad encoding): a status, never a stack.
    (err, _req, res, _next) => {
      res
        .status(err?.status === 413 || err?.type === 'entity.too.large' ? 413 : 400)
        .set('Cache-Control', 'no-store')
        .end()
    }
  )

  return { flush }
}
