// @vitest-environment node
import express from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountCspReportRoute, violationsOf } from './cspReport.js'

let server

/** A server with only the report route, and the lines it logged. */
async function start(options = {}) {
  const lines = []
  const app = express()
  const { flush } = mountCspReportRoute(app, { log: (line) => lines.push(line), ...options })
  app.use((_req, res) => res.status(404).end())
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve)
  })
  const url = `http://127.0.0.1:${server.address().port}/csp-report`
  const post = (body, type = 'application/csp-report', headers = {}) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': type, ...headers }, body })
  /** Posts the violations as the client at `address`, the way Caddy then Traefik forward it. */
  const postFrom = (address, violations, left = '') =>
    post(
      JSON.stringify(violations.map((body) => ({ type: 'csp-violation', body }))),
      'application/reports+json',
      { 'X-Forwarded-For': `${left}${address}, 10.0.0.1` }
    )
  return { lines, post, postFrom, flush, url }
}

/** The logged entries, without the prefix. */
const entries = (lines) => lines.map((line) => JSON.parse(line.slice('[csp-report] '.length)))

/** A violation no other index shares, as a forger would vary them. */
const forged = (index) => ({ effectiveDirective: 'script-src', lineNumber: index })
const real = { effectiveDirective: 'connect-src', blockedURL: 'https://tiles.example/1.png' }
const realLogged = { blockedURL: 'https://tiles.example/1.png', directive: 'connect-src' }

/** The window's timer, moved by hand; the sockets keep Node's own. */
const fakeWindowTimer = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

afterEach(async () => {
  vi.useRealTimers()
  if (server) await new Promise((resolve) => server.close(resolve))
  server = undefined
})

const legacyReport = {
  'csp-report': {
    'document-uri': 'https://www.pedalons.fr/connexion?next=/x&token=SECRET#frag',
    'blocked-uri': 'inline',
    'violated-directive': 'script-src-elem',
    'effective-directive': 'script-src-elem',
    'source-file': 'https://www.pedalons.fr/assets/index-abc.js?v=1',
    'line-number': 12,
    'column-number': 7,
    'status-code': 200,
    disposition: 'report',
    'script-sample': 'window.secret = 1',
  },
}

describe('POST /csp-report', () => {
  it('logs one compact line per report-uri violation, without query, fragment or sample', async () => {
    const { lines, post } = await start()
    const response = await post(JSON.stringify(legacyReport))
    expect(response.status).toBe(204)
    expect(lines).toHaveLength(1)
    expect(lines[0].startsWith('[csp-report] ')).toBe(true)
    expect(JSON.parse(lines[0].slice('[csp-report] '.length))).toEqual({
      documentURL: 'https://www.pedalons.fr/connexion',
      blockedURL: 'inline',
      directive: 'script-src-elem',
      disposition: 'report',
      sourceFile: 'https://www.pedalons.fr/assets/index-abc.js',
      line: 12,
      column: 7,
      status: 200,
    })
    expect(lines[0]).not.toContain('SECRET')
    expect(lines[0]).not.toContain('window.secret')
  })

  it('reads the Reporting API format, csp-violation entries only', async () => {
    const { lines, post } = await start()
    const body = [
      {
        type: 'csp-violation',
        body: {
          documentURL: 'https://www.pedalons.fr/',
          blockedURL: 'https://evil.example/x.js?a=1',
          effectiveDirective: 'script-src-elem',
          disposition: 'report',
        },
      },
      { type: 'deprecation', body: { message: 'x' } },
    ]
    expect((await post(JSON.stringify(body), 'application/reports+json')).status).toBe(204)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('"blockedURL":"https://evil.example/x.js"')
  })

  it('keeps a forged line break inside the one JSON line', async () => {
    const { lines, post } = await start()
    const report = {
      'csp-report': { 'violated-directive': 'x\n[csp-report] {"forged":true}\r\u001b[2J' },
    }
    await post(JSON.stringify(report))
    expect(lines).toHaveLength(1)
    expect(lines[0]).not.toMatch(/[\n\r\u001b]/)
  })

  it('refuses a body over the size cap without parsing it', async () => {
    const { lines, post } = await start({ limitBytes: 1024 })
    const big = JSON.stringify({ 'csp-report': { 'blocked-uri': 'x'.repeat(4096) } })
    expect((await post(big)).status).toBe(413)
    expect(lines).toHaveLength(0)
  })

  it('refuses a malformed body', async () => {
    const { lines, post } = await start()
    expect((await post('{"csp-report": ')).status).toBe(400)
    expect(lines).toHaveLength(0)
  })

  it('refuses a content type that is not a report', async () => {
    const { lines, post } = await start()
    expect((await post(JSON.stringify(legacyReport), 'text/plain')).status).toBe(415)
    expect(lines).toHaveLength(0)
  })

  it('ignores JSON that is not a report', async () => {
    const { lines, post } = await start()
    expect((await post('{"hello":"world"}', 'application/json')).status).toBe(204)
    expect((await post('null', 'application/json')).status).toBe(204)
    expect((await post('"text"', 'application/json')).status).toBe(204)
    expect(lines).toHaveLength(0)
  })

  it('caps the lines per window for every sender together, then says how many it dropped', async () => {
    const { lines, postFrom, flush } = await start({ maxLinesPerWindow: 3 })
    for (let i = 0; i < 3; i++) await postFrom(`203.0.113.${i}`, [forged(i)])
    expect(lines).toHaveLength(3)
    expect((await postFrom('203.0.113.3', [forged(3)])).status).toBe(429)
    expect((await postFrom('203.0.113.4', [forged(4)])).status).toBe(429)
    flush()
    expect(lines).toHaveLength(4)
    expect(lines[3]).toBe('[csp-report] {"dropped":2}')
    expect((await postFrom('203.0.113.3', [forged(3)])).status).toBe(204)
    expect(lines).toHaveLength(5)
  })

  it('stops one client flooding forged reports, and still logs the others', async () => {
    const { lines, postFrom, flush } = await start()
    const statuses = []
    for (let i = 0; i < 200; i++) {
      statuses.push((await postFrom('203.0.113.7', [forged(i)])).status)
    }
    expect(lines).toHaveLength(20)
    expect(statuses.filter((status) => status === 204)).toHaveLength(20)
    expect(statuses.slice(20).every((status) => status === 429)).toBe(true)

    expect((await postFrom('198.51.100.1', [real])).status).toBe(204)
    expect(entries(lines)[20]).toEqual(realLogged)
    flush()
    expect(entries(lines).slice(21)).toEqual([{ dropped: 180 }])
  })

  it('never writes more than the global cap, counts included, when many clients forge', async () => {
    const { lines, postFrom, flush } = await start()
    for (let i = 0; i < 12; i++) {
      // Ten different violations, each sent twice: twenty lines per client, 240 in all.
      const batch = Array.from({ length: 10 }, (_, n) => forged(i * 100 + n))
      await postFrom(`203.0.113.${i}`, batch)
      await postFrom(`203.0.113.${i}`, batch)
    }
    flush()
    const dropLines = entries(lines).filter((entry) => 'dropped' in entry)
    expect(dropLines).toHaveLength(1)
    expect(lines.length - dropLines.length).toBe(120)
    expect(entries(lines).filter((entry) => 'repeated' in entry)).toHaveLength(60)
  })

  it('counts a client once, whatever it writes on the left of X-Forwarded-For', async () => {
    const { lines, postFrom } = await start({ maxLinesPerClient: 3 })
    for (let i = 0; i < 10; i++) await postFrom('203.0.113.7', [forged(i)], `192.0.2.${i}, `)
    expect(lines).toHaveLength(3)
  })

  it('logs a repeated violation once, then its count and how many clients saw it', async () => {
    const { lines, postFrom, flush } = await start()
    for (let i = 0; i < 4; i++) await postFrom('203.0.113.7', [real])
    await postFrom('198.51.100.1', [real, real])
    expect(entries(lines)).toEqual([realLogged])
    flush()
    expect(entries(lines).slice(1)).toEqual([{ ...realLogged, repeated: 5, clients: 2 }])
    flush()
    expect(lines).toHaveLength(2)
  })

  it('charges a flood of duplicates two lines, so the client can still report the rest', async () => {
    const { lines, postFrom } = await start({ maxLinesPerClient: 3 })
    for (let i = 0; i < 50; i++) await postFrom('203.0.113.7', [real])
    expect((await postFrom('203.0.113.7', [forged(1)])).status).toBe(204)
    expect(lines).toHaveLength(2)
  })

  it('counts as dropped the repetition no line is left for', async () => {
    const { lines, postFrom, flush } = await start({ maxLinesPerWindow: 1 })
    await postFrom('203.0.113.7', [real, real])
    flush()
    expect(entries(lines)).toEqual([realLogged, { dropped: 1 }])
  })

  it('keeps apart violations that differ by one field', async () => {
    const { lines, postFrom, flush } = await start()
    await postFrom('203.0.113.7', [real, { ...real, documentURL: 'https://www.pedalons.fr/a' }])
    flush()
    expect(lines).toHaveLength(2)
  })

  it('counts at most a hundred clients per violation', async () => {
    const { lines, postFrom, flush } = await start()
    for (let i = 0; i < 105; i++) await postFrom(`203.0.113.${i}`, [real])
    flush()
    expect(entries(lines)[1]).toMatchObject({ repeated: 104, clients: 100 })
  })

  it('closes the window by itself, then gives the budgets back', async () => {
    fakeWindowTimer()
    const { lines, postFrom } = await start({ windowMs: 1000, maxLinesPerClient: 2 })
    await postFrom('203.0.113.7', [real, real])
    expect((await postFrom('203.0.113.7', [real])).status).toBe(429)
    vi.advanceTimersByTime(999)
    expect(lines).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(entries(lines).slice(1)).toEqual([
      { ...realLogged, repeated: 1, clients: 1 },
      { dropped: 1 },
    ])
    // At rest, nothing more is written.
    vi.advanceTimersByTime(5000)
    expect(lines).toHaveLength(3)

    expect((await postFrom('203.0.113.7', [real])).status).toBe(204)
    expect(entries(lines)[3]).toEqual(realLogged)
    vi.advanceTimersByTime(1000)
    expect(lines).toHaveLength(4)
  })

  it('never writes an address, nor the key it is counted under', async () => {
    const { lines, postFrom, flush } = await start({ maxLinesPerClient: 2 })
    for (const address of ['203.0.113.7', '2001:db8:1:2::7', 'unreadable']) {
      for (let i = 0; i < 3; i++) await postFrom(address, [real, forged(address.length)])
    }
    flush()
    expect(entries(lines).some((entry) => entry.repeated && entry.dropped === undefined)).toBe(true)
    expect(entries(lines).some((entry) => entry.dropped)).toBe(true)
    expect(lines.join('\n')).not.toMatch(/203\.0\.113|2001:db8|10\.0\.0\.1|127\.0\.0\.1|unknown/)
  })

  it('answers only POST', async () => {
    const { url } = await start()
    expect((await fetch(url)).status).toBe(404)
  })
})

describe('violationsOf', () => {
  it('reads at most 20 violations from one request', () => {
    const many = Array.from({ length: 50 }, () => ({ type: 'csp-violation', body: {} }))
    expect(violationsOf(many)).toHaveLength(20)
  })

  it('truncates long fields and drops non-integer numbers', () => {
    const [violation] = violationsOf({
      'csp-report': { 'violated-directive': 'a'.repeat(1000), 'line-number': 'NaN' },
    })
    expect(violation.directive.length).toBeLessThanOrEqual(257)
    expect(violation).not.toHaveProperty('line')
  })
})
