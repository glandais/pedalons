import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FakePedalons } from './fake/pedalons.js'
import { tempDir } from './fake/helpers.js'

// Runs the built binary (`pnpm build` first; CI builds before testing), against a fake Pedalons on a real socket.
const bin = fileURLToPath(new URL('../dist/cli.js', import.meta.url))

describe.skipIf(!existsSync(bin))('dist/cli.js', () => {
  let http: Server
  let fake: FakePedalons
  let url: string
  let configDir: string

  beforeAll(async () => {
    http = createServer((req, res) => {
      void (async () => {
        const body =
          req.method === 'POST'
            ? await new Promise<string>((r) => {
                let b = ''
                req.on('data', (c) => (b += c))
                req.on('end', () => r(b))
              })
            : undefined
        const response = await fake.fetch(`${url}${req.url}`, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body,
          redirect: 'manual',
        })
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(Buffer.from(await response.arrayBuffer()))
      })()
    })
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`
    fake = new FakePedalons(url)
    configDir = await tempDir()
  })
  afterAll(() => void http.close())

  const env = () => ({
    PATH: process.env.PATH ?? '',
    PEDALONS_URL: url,
    PEDALONS_MCP_CONFIG_DIR: configDir,
    PEDALONS_MCP_NO_KEYRING: '1',
    PEDALONS_MCP_NO_BROWSER: '1',
  })

  it('signs in with the printed URL, then serves the tools over stdio', async () => {
    const child = spawn('node', [bin, 'login'], { env: env() })
    let stderr = ''
    const exit = new Promise<number | null>((resolve) => child.on('close', resolve))
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
      const match = /open (http\S+)/.exec(stderr)
      if (match && !stderr.includes('followed')) {
        stderr += 'followed'
        void (async () => {
          const redirect = await fetch(match[1]!, { redirect: 'manual' })
          await fetch(redirect.headers.get('location')!)
        })()
      }
    })
    expect(await exit).toBe(0)
    expect(stderr).toContain('Signed in')

    const client = new Client(
      { name: 'dry-run', version: '1' },
      { versionNegotiation: { mode: 'auto' } }
    )
    await client.connect(new StdioClientTransport({ command: 'node', args: [bin], env: env() }))
    expect((await client.listTools()).tools).toHaveLength(18)
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'dimanche' },
    })
    expect(result.isError).toBeFalsy()
    await client.close()

    const status = spawn('node', [bin, 'status'], { env: env() })
    let out = ''
    status.stderr.on('data', (c: Buffer) => (out += c.toString()))
    await new Promise((resolve) => status.on('close', resolve))
    expect(out).toContain('Person: Léa Test')
    expect(out).not.toMatch(/rt-|at-/)
  })
})
