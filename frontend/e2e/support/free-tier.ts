import type { TeamDetailDto } from '../../src/api/dto'
import { withApi, type AuthResponse } from './api'
import { addMember, newTeam, newUser, type NewTeamOptions } from './data'

/**
 * Helpers of free-tier-limits.e2e.ts (docs/LEDGER_*.md WEB-228): a team brought to its member cap
 * of the Essential plan without 25 sign-ups through the screens.
 */

/** The Essential plan's member cap (`pedalons.limits.free.member-limit`). */
export const FREE_MEMBER_LIMIT = 25

/** Runs `task` for 1…count, `width` at a time — sign-ups go through the mailbox, one by one is slow. */
async function inBatches(count: number, width: number, task: (n: number) => Promise<void>) {
  for (let from = 1; from <= count; from += width) {
    const batch: Promise<void>[] = []
    for (let n = from; n < from + width && n <= count; n++) batch.push(task(n))
    await Promise.all(batch)
  }
}

/**
 * A team on the Essential plan holding `members` active members, its owner included: the others
 * are real accounts, added by the platform admin (who is exempt from the cap, so this never
 * depends on the rule under test).
 */
export async function teamWithMembers(
  owner: AuthResponse,
  name: string,
  members: number,
  overrides: NewTeamOptions = {}
): Promise<TeamDetailDto> {
  const team = await newTeam(owner, name, overrides)
  await inBatches(members - 1, 4, async (n) => {
    await addMember(team.slug, await newUser(`Membre ${n}`))
  })
  return team
}

/** What the API answers to `POST path` as `by`: the status and the error code, never throwing. */
export async function refusal(by: AuthResponse, path: string, data?: unknown) {
  return withApi(by, async (api) => {
    const response = await api.post(path, { data })
    const body = (await response.json().catch(() => ({}))) as {
      code?: string
      errorDetails?: Record<string, unknown>
    }
    return { status: response.status(), code: body.code, details: body.errorDetails }
  })
}
