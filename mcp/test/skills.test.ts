import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/client'
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { createServer } from '../src/server.js'
import { SKILLS_DIR, loadPedalonsSkills } from '../src/skills.js'

const NAMES = [
  'annoncer-une-sortie',
  'ma-semaine',
  'organiser-une-sortie',
  'preparer-un-voyage',
  'programme-de-sorties',
  'trouver-un-parcours',
]

const read = (name: string) => readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8')

describe('skills files', () => {
  it('ships the six skills, each a directory with a SKILL.md', () => {
    expect(readdirSync(SKILLS_DIR).sort()).toEqual(NAMES)
  })

  it('loads in strict mode (names, descriptions, front matter)', async () => {
    await expect(loadPedalonsSkills()).resolves.toBeDefined()
  })

  it('cites only tools that exist, and at least one per skill', () => {
    const tools = new Set(TOOLS.map((tool) => tool.name))
    const skillNames = new Set(NAMES)
    for (const name of NAMES) {
      const cited = [...read(name).matchAll(/`([a-z][a-z0-9_]+)`/g)].map((m) => m[1]!)
      // `status=DRAFT`-like spans do not match; a snake_case span is a tool name.
      const toolLike = cited.filter((c) => c.includes('_'))
      expect(toolLike.length, name).toBeGreaterThan(0)
      for (const c of toolLike) expect(tools.has(c), `${name}: ${c}`).toBe(true)
      // The kebab-case names of other skills must exist too.
      for (const m of read(name).matchAll(/skill `([a-z-]+)`/g)) {
        expect(skillNames.has(m[1]!), `${name} -> ${m[1]}`).toBe(true)
      }
    }
  })

  it('writes the announcement skill without median dot', () => {
    expect(read('annoncer-une-sortie')).toContain('Vous participez')
    // The announcement skill quotes the one forbidden form as a counter-example.
    const text = read('annoncer-une-sortie').replace('« inscrit·e·s »', '')
    for (const name of NAMES) {
      expect(name === 'annoncer-une-sortie' ? text : read(name)).not.toMatch(/\p{L}·\p{L}/u)
    }
  })
})

describe('skills served by the extension', () => {
  it('lists and gets them with sha256 digests that match the files', async () => {
    const skills = await loadPedalonsSkills()
    const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
    serveStdio(
      () =>
        createServer({
          skills,
          invoke: {
            baseUrl: 'http://127.0.0.1:1',
            tokens: { getAccessToken: async () => 'x', refreshAfterUnauthorized: async () => null },
            fetch: async () => new Response('{}'),
            maxResultChars: 1000,
            mode: 'stdio',
          },
        }),
      { transport: serverSide }
    )
    const client = new Client(
      { name: 'test', version: '1' },
      { versionNegotiation: { mode: 'auto' } }
    )
    await client.connect(clientSide)
    const skillsClient = new SkillsClient(client)
    expect(skillsClient.supported).toBe(true)
    const { skills: entries } = await skillsClient.list()
    expect(entries.map((e) => e.frontmatter.name).sort()).toEqual(NAMES)
    for (const entry of entries) {
      const name = entry.frontmatter.name
      const { skill } = await skillsClient.get(`skill://${name}/SKILL.md`)
      expect(skill.frontmatter.name).toBe(name)
      const file = await skillsClient.read(entry)
      const bytes = readFileSync(join(SKILLS_DIR, name, 'SKILL.md'))
      expect(Buffer.from(file.bytes).equals(bytes)).toBe(true)
      expect(file.verified).toBe(true)
      const digest = createHash('sha256').update(bytes).digest('hex')
      const listed = (entry.resources as { uri: string; digest: string; size: number }[]).find(
        (r) => r.uri.endsWith('/SKILL.md')
      )!
      expect(listed.digest.replace(/^sha256:/, '')).toBe(digest)
      expect(listed.size).toBe(bytes.length)
    }
    await client.close()
  })
})
