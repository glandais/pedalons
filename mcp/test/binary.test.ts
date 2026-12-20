import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { FakePedalons } from './fake/pedalons.js'
import { tempDir } from './fake/helpers.js'
import { RESOURCE, makeKey, mint } from './fake/keys.js'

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
    expect((await client.listTools()).tools).toHaveLength(TOOLS.length)
    const result = await client.callTool({
      name: 'get_ride',
      arguments: { teamSlug: 't', rideSlug: 'dimanche' },
    })
    expect(result.isError).toBeFalsy()
    const stdioSkills = new SkillsClient(client)
    expect(stdioSkills.supported).toBe(true)
    expect((await stdioSkills.list()).skills).toHaveLength(6)
    await client.close()

    const status = spawn('node', [bin, 'status'], { env: env() })
    let out = ''
    status.stderr.on('data', (c: Buffer) => (out += c.toString()))
    await new Promise((resolve) => status.on('close', resolve))
    expect(out).toContain('Person: Léa Test')
    expect(out).not.toMatch(/rt-|at-/)
  })

  it('serves the stateless HTTP endpoint: 401, then the tools with a token for the resource', async () => {
    const key = await makeKey('k1')
    fake.extraRoutes.set('GET /api/oauth/jwks', () => Response.json({ keys: [key.jwk] }))
    const token = await mint({ key, issuer: url })
    fake.trust(token)
    const child = spawn('node', [bin, 'serve'], {
      env: { ...env(), PEDALONS_MCP_RESOURCE: RESOURCE, PORT: '0', HOST: '127.0.0.1' },
    })
    try {
      const port = await new Promise<number>((resolve, reject) => {
        let out = ''
        child.stdout.on('data', (chunk: Buffer) => {
          out += chunk.toString()
          const match = /"event":"listening","port":(\d+)/.exec(out)
          if (match) resolve(Number(match[1]))
        })
        child.on('close', () => reject(new Error(`serve exited early: ${out}`)))
      })
      const target = `http://127.0.0.1:${port}/mcp`
      const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      }
      const refused = await fetch(target, { method: 'POST', headers, body })
      expect(refused.status).toBe(401)
      expect(refused.headers.get('www-authenticate')).toContain('resource_metadata=')

      const client = new Client(
        { name: 'dry-run', version: '1' },
        { versionNegotiation: { mode: 'auto' } }
      )
      await client.connect(
        new StreamableHTTPClientTransport(new URL(target), {
          requestInit: { headers: { Authorization: `Bearer ${token}` } },
        })
      )
      expect((await client.listTools()).tools).toHaveLength(TOOLS.length)
      expect(TOOLS).toHaveLength(41)
      const result = await client.callTool({
        name: 'get_ride',
        arguments: { teamSlug: 't', rideSlug: 'dimanche' },
      })
      expect(result.isError).toBeFalsy()
      const httpSkills = new SkillsClient(client)
      expect((await httpSkills.list()).skills.map((s) => s.frontmatter.name)).toContain(
        'ma-semaine'
      )
      await client.close()

      const closed = new Promise<number | null>((resolve) => child.on('close', resolve))
      child.kill('SIGTERM')
      expect(await closed).toBe(0)
    } finally {
      child.kill('SIGKILL')
    }
  })
})
