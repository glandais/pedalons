import { createServer, type Server } from 'node:http'
import { toNodeHandler } from '@modelcontextprotocol/node'
import type { ServeConfig } from '../config.js'
import type { Logger } from '../log.js'
import { loadPedalonsSkills } from '../skills.js'
import { createApp, type App } from './app.js'
import { TokenVerifier } from './verifier.js'

export interface Serving {
  server: Server
  app: App
  port: number
  close: () => Promise<void>
}

/** Mounts the fetch application on node:http. Port 0 picks a free one (tests). */
export async function startServer(config: ServeConfig, log: Logger): Promise<Serving> {
  const verifier = new TokenVerifier({
    issuer: config.url,
    resource: config.resource,
    fetch: config.fetch,
  })
  // Fail soft: the metadata is read again at the first request when the instance was not up yet.
  await verifier
    .init()
    .catch((error: Error) => log.error('discovery-failed', { message: error.message }))
  const app = createApp(config, log, verifier, undefined, await loadPedalonsSkills())
  const handler = toNodeHandler(
    { fetch: (request) => app.fetch(request) },
    {
      maxRequestBodySize: config.maxBodyBytes,
      onerror: (error) => log.error('adapter-error', { message: error.message.slice(0, 200) }),
    }
  )
  const server = createServer((req, res) => {
    void handler(req, res)
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(config.port, config.host, resolve)
  })
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : config.port
  return {
    server,
    app,
    port,
    close: async () => {
      const closed = new Promise<void>((resolve) => server.close(() => resolve()))
      // A listen stream never ends by itself: it would hold the process until SIGKILL.
      app.endStreams()
      await closed
      await app.close()
    },
  }
}
