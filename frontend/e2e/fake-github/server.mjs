// A GitHub issues API for the e2e stack (docs/LEDGER_*.md ISSUE-5), service `fake-github` of
// docker-compose.e2e.yml. The backend's feedback worker publishes here instead of api.github.com,
// and the tests read what it published through GET /_fake/issues — the way they read mail through
// mailpit. No dependency, everything in memory: `scripts/e2e.sh reset` recreates the container.
//
// Serves the four calls of GitHubRestClient and refuses (401) any request without the stack's
// placeholder token or without a User-Agent, as GitHub does: what the tests see is what the backend
// really sent. The token is no secret: it is written in docker-compose.e2e.yml and only this
// server ever receives it.

import { createServer } from 'node:http'

const TOKEN = process.env.FAKE_GITHUB_TOKEN ?? 'fake-e2e-github-token'
const PORT = Number(process.env.PORT ?? 8080)

/** @type {Map<string, {number: number, title: string, body: string, labels: string[], state: string, closed_at: string | null, comments: string[], repository: string, created_at: string}>} */
const issues = new Map()
let nextNumber = 1

const ISSUES = /^\/repos\/([^/]+)\/([^/]+)\/issues(?:\/(\d+))?$/
const COMMENTS = /^\/repos\/([^/]+)\/([^/]+)\/issues\/(\d+)\/comments$/

function send(response, status, body) {
  const json = JSON.stringify(body)
  response.writeHead(status, {
    'Content-Type': 'application/vnd.github+json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
  })
  response.end(json)
}

async function readJson(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

const key = (repository, number) => `${repository}#${number}`

const view = (issue) => ({
  number: issue.number,
  title: issue.title,
  state: issue.state,
  closed_at: issue.closed_at,
  labels: issue.labels.map((name) => ({ name })),
})

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://fake-github')
    const path = url.pathname

    if (path === '/_fake/health') return send(response, 200, { ok: true })
    // For the tests: every issue received, oldest first, with its comments.
    if (path === '/_fake/issues' && request.method === 'GET') {
      return send(response, 200, [...issues.values()])
    }

    if (request.headers.authorization !== `Bearer ${TOKEN}` || !request.headers['user-agent']) {
      return send(response, 401, { message: 'Bad credentials' })
    }

    const comments = COMMENTS.exec(path)
    if (comments && request.method === 'POST') {
      const issue = issues.get(key(`${comments[1]}/${comments[2]}`, Number(comments[3])))
      if (!issue) return send(response, 404, { message: 'Not Found' })
      const body = await readJson(request)
      issue.comments.push(String(body.body ?? ''))
      return send(response, 201, { id: issue.comments.length, body: body.body })
    }

    const match = ISSUES.exec(path)
    if (!match) return send(response, 404, { message: 'Not Found' })
    const repository = `${match[1]}/${match[2]}`

    if (!match[3]) {
      if (request.method !== 'POST') return send(response, 404, { message: 'Not Found' })
      const body = await readJson(request)
      if (typeof body.title !== 'string' || body.title.length === 0) {
        return send(response, 422, { message: 'Validation Failed' })
      }
      const issue = {
        number: nextNumber++,
        repository,
        title: body.title,
        body: String(body.body ?? ''),
        labels: Array.isArray(body.labels) ? body.labels.map(String) : [],
        state: 'open',
        closed_at: null,
        comments: [],
        created_at: new Date().toISOString(),
      }
      issues.set(key(repository, issue.number), issue)
      return send(response, 201, view(issue))
    }

    const issue = issues.get(key(repository, Number(match[3])))
    if (!issue) return send(response, 404, { message: 'Not Found' })
    if (request.method === 'PATCH') {
      const body = await readJson(request)
      if (body.state === 'open' || body.state === 'closed') {
        issue.state = body.state
        issue.closed_at = body.state === 'closed' ? new Date().toISOString() : null
      }
    } else if (request.method !== 'GET') {
      return send(response, 404, { message: 'Not Found' })
    }
    return send(response, 200, view(issue))
  } catch (error) {
    return send(response, 400, { message: `Problems parsing JSON: ${error}` })
  }
})

server.listen(PORT, () => console.log(`fake-github listening on ${PORT}`))
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () => server.close(() => process.exit(0)))
