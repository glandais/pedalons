import { fileURLToPath } from 'node:url'
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node'

/** The skills shipped in the package (`skills/`, a sibling of `src/` and `dist/`). */
export const SKILLS_DIR = fileURLToPath(new URL('../skills', import.meta.url))

export type SkillCatalog = Awaited<ReturnType<typeof loadSkills>>

/**
 * Loaded once at startup and shared by every server instance (the HTTP factory runs per request).
 * `strict` turns the SDK's warnings into errors: a malformed skill stops the startup, and the tests.
 */
export function loadPedalonsSkills(root: string = SKILLS_DIR): Promise<SkillCatalog> {
  return loadSkills(root, { strict: true })
}
