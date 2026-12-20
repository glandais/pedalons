import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { CALLBACK_HEADERS, callbackPage, pickLanguage, type SignInOutcome } from './callbackPage.js'

export interface Loopback {
  redirectUri: string
  /** Resolves with the query of the first GET /callback; rejects on timeout. */
  result: Promise<URLSearchParams>
  /** Answers the browser, which waits since /callback, and resolves once the page has left. */
  respond(outcome: SignInOutcome): Promise<void>
  close(): void
}

/** One-shot listener on 127.0.0.1, random port, path /callback only. */
export async function startLoopback(timeoutMs = 5 * 60_000): Promise<Loopback> {
  let settle!: { resolve: (p: URLSearchParams) => void; reject: (e: Error) => void }
  const result = new Promise<URLSearchParams>((resolve, reject) => (settle = { resolve, reject }))
  // The rejection is observed by the caller; this keeps an unobserved one from crashing the process.
  result.catch(() => {})
  // Held until the outcome is known, so that the page never announces a sign-in that then fails.
  const waiting = new Map<ServerResponse, string | undefined>()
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
    clearTimeout(timer)
    waiting.set(res, req.headers['accept-language'])
    res.once('close', () => waiting.delete(res))
    settle.resolve(url.searchParams)
  })
  const respond = async (outcome: SignInOutcome) => {
    await Promise.all(
      [...waiting].map(
        ([res, acceptLanguage]) =>
          new Promise<void>((resolve) => {
            res.once('close', resolve)
            res.writeHead(200, { ...CALLBACK_HEADERS, Connection: 'close' })
            res.end(callbackPage(outcome, pickLanguage(acceptLanguage)), () => resolve())
          })
      )
    )
  }
  const timer = setTimeout(() => {
    settle.reject(new Error('Timed out waiting for the browser sign-in'))
    close()
  }, timeoutMs)
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  return { redirectUri: `http://127.0.0.1:${port}/callback`, result, respond, close }
}
