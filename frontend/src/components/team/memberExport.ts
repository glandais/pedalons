import { formatInTimeZone } from 'date-fns-tz'
import type { TFunction } from 'i18next'
import { getMembers } from '@/api/endpoints/team-members/team-members'
import { MemberSortBy, SortDirection, type MemberDto } from '@/api/dto'
import { toCsv } from '@/lib/csv'

/**
 * The member list as a file, built in the browser from `GET /members` (docs/LEDGER_*.md API-342):
 * display name, role and join date — what that endpoint already shows an administrator.
 */

/** The largest page the API serves (`BaseRepository.MAX_PAGE_SIZE`). */
export const EXPORT_PAGE_SIZE = 200

/** The first reading, then two more. */
const ATTEMPTS = 3

/**
 * Every page, one after the other, oldest membership first so that someone joining meanwhile lands
 * at the end. Null when the list moved under the reading (the total changed, or the memberships
 * read are not as many as it says). Kept out of the React Query cache.
 */
async function readRoster(teamSlug: string, signal: AbortSignal): Promise<MemberDto[] | null> {
  const byId = new Map<string, MemberDto>()
  let total: number | undefined
  for (let page = 0; ; page++) {
    const response = await getMembers(
      teamSlug,
      {
        page,
        size: EXPORT_PAGE_SIZE,
        sortBy: MemberSortBy.JOINED_AT,
        sortDir: SortDirection.ASC,
      },
      // The button says the failure itself, once.
      { skipErrorToast: true },
      signal
    )
    total ??= response.total
    if (response.total !== total) return null
    if (response.members.length === 0) break
    for (const member of response.members) byId.set(member.id, member)
  }
  return byId.size === total ? [...byId.values()] : null
}

const sameMemberships = (a: MemberDto[], b: MemberDto[]) =>
  a.length === b.length && a.every((member, i) => member.id === b[i].id)

/**
 * The whole team, or a failure: never a partial list. Past one page, a departure and an arrival
 * between two requests leave the total and the count right while someone is skipped, so the pages
 * are read a second time and must give the same memberships.
 */
export async function fetchAllMembers(teamSlug: string, signal: AbortSignal) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const members = await readRoster(teamSlug, signal)
    if (!members) continue
    if (members.length <= EXPORT_PAGE_SIZE) return members
    const again = await readRoster(teamSlug, signal)
    if (again && sameMemberships(members, again)) return again
  }
  throw new Error('The member list kept changing while it was read')
}

const day = (instant: string | Date, timezone: string) =>
  formatInTimeZone(instant, timezone, 'yyyy-MM-dd')

/** The file's content: rows by name, roles in `language`, join dates in the team's zone. */
export function membersCsv(
  members: MemberDto[],
  { t, language, timezone }: { t: TFunction; language: string; timezone: string }
): string {
  const collator = new Intl.Collator(language)
  const rows = [...members]
    .sort((a, b) => collator.compare(a.user.displayName, b.user.displayName))
    .map((member) => [
      member.user.displayName,
      member.role ? t(`roles.${member.role}`) : '',
      member.joinedAt ? day(member.joinedAt, timezone) : '',
    ])
  const header = [
    t('teams.members.export.name'),
    t('teams.members.export.role'),
    t('teams.members.export.joinedAt'),
  ]
  // A French Excel puts a comma-separated file into one column.
  return toCsv([header, ...rows], language.startsWith('fr') ? ';' : ',')
}

export function memberExportFileName(
  teamSlug: string,
  now: Date,
  language: string,
  timezone: string
): string {
  const prefix = language.startsWith('fr') ? 'membres' : 'members'
  return `${prefix}-${teamSlug}-${day(now, timezone)}.csv`
}
