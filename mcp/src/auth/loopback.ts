import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

export interface Loopback {
  redirectUri: string
  /** Resolves with the query of the one GET /callback; rejects on timeout or close. */
  result: Promise<URLSearchParams>
  close(): void
}

const PAGE = `<!doctype html><meta charset="utf-8"><title>Pedalons MCP</title>
<p>Pedalons MCP : vous pouvez fermer cet onglet.</p>
<p>Pedalons MCP: you can close this tab.</p>`

/** One-shot listener on 127.0.0.1, random port, path /callback only. */
export async function startLoopback(timeoutMs = 5 * 60_000): Promise<Loopback> {
  let settle!: { resolve: (p: URLSearchParams) => void; reject: (e: Error) => void }
  const result = new Promise<URLSearchParams>((resolve, reject) => (settle = { resolve, reject }))
  // The rejection is observed by the caller; this keeps an unobserved one from crashing the process.
  result.catch(() => {})
  let server: Server
  const close = () => {
    clearTimeout(timer)
    server.close()
    server.closeAllConnections()
  }
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (req.method !== 'GET' || url.pathname !== '/callback') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(PAGE)
    settle.resolve(url.searchParams)
    close()
  })
  const timer = setTimeout(() => {
    settle.reject(new Error('Timed out waiting for the browser sign-in'))
    close()
  }, timeoutMs)
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  return { redirectUri: `http://127.0.0.1:${port}/callback`, result, close }
}
