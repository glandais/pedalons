import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from 'i18next'
import type { MemberDto } from '@/api/dto'
import { frenchT } from '@/test/frenchT'

const api = vi.hoisted(() => ({ getMembers: vi.fn() }))
vi.mock('@/api/endpoints/team-members/team-members', () => ({ getMembers: api.getMembers }))

import { fetchAllMembers, memberExportFileName, membersCsv } from './memberExport'

const t = frenchT as unknown as TFunction

const member = (n: number, over: Record<string, unknown> = {}) =>
  ({
    id: `m${n}`,
    user: { id: `u${n}`, displayName: `Personne ${n}` },
    role: 'MEMBER',
    joinedAt: '2026-03-01T10:00:00Z',
    ...over,
  }) as unknown as MemberDto

const roster = (count: number) => Array.from({ length: count }, (_, i) => member(i + 1))

/** The endpoint, serving whatever `list` holds at the time of each request. */
function serve(list: () => MemberDto[]) {
  api.getMembers.mockImplementation(async (_slug, params) => {
    const all = list()
    const from = params.page * params.size
    return { members: all.slice(from, from + params.size), total: all.length }
  })
}

const pagesAsked = () => api.getMembers.mock.calls.map(([, params]) => params.page)
const exportAll = () => fetchAllMembers('club', new AbortController().signal)

describe('fetchAllMembers', () => {
  beforeEach(() => {
    api.getMembers.mockReset()
  })

  it.each([
    [0, [0]],
    [1, [0, 1]],
    [200, [0, 1]],
    // Past one page, the whole list is read twice.
    [201, [0, 1, 2, 0, 1, 2]],
    [450, [0, 1, 2, 3, 0, 1, 2, 3]],
  ])('reads a team of %i members, page after page', async (count, pages) => {
    serve(() => roster(count))
    const members = await exportAll()
    expect(members.map((m) => m.id)).toEqual(roster(count).map((m) => m.id))
    expect(pagesAsked()).toEqual(pages)
  })

  it('asks for the oldest first, unfiltered, without the client’s own error toast', async () => {
    serve(() => roster(1))
    await exportAll()
    expect(api.getMembers).toHaveBeenNthCalledWith(
      1,
      'club',
      { page: 0, size: 200, sortBy: 'JOINED_AT', sortDir: 'ASC' },
      { skipErrorToast: true },
      expect.any(AbortSignal)
    )
  })

  it('reads everything again when the total changes on the way', async () => {
    let requests = 0
    serve(() => roster(++requests === 1 ? 201 : 202))
    expect(await exportAll()).toHaveLength(202)
  })

  it('misses nobody when one person leaves and another joins between two pages', async () => {
    let requests = 0
    const after = [...roster(201).filter((m) => m.id !== 'm5'), member(999)]
    serve(() => (++requests === 1 ? roster(201) : after))
    const members = await exportAll()
    expect(members.map((m) => m.id)).toEqual(after.map((m) => m.id))
  })

  it('reads again when the memberships are fewer than the total', async () => {
    api.getMembers
      .mockResolvedValueOnce({ members: [member(1), member(1)], total: 2 })
      .mockResolvedValueOnce({ members: [], total: 2 })
      .mockResolvedValueOnce({ members: roster(2), total: 2 })
      .mockResolvedValueOnce({ members: [], total: 2 })
    expect(await exportAll()).toHaveLength(2)
  })

  it('gives no list when one membership is swapped at every reading, the total unmoved', async () => {
    let requests = 0
    serve(() => [...roster(200), member(1000 + requests++)])
    await expect(exportAll()).rejects.toThrow('kept changing')
    // Three attempts, each two readings of three pages.
    expect(pagesAsked()).toHaveLength(18)
  })

  it('fails after three readings of a list that never settles', async () => {
    let total = 0
    api.getMembers.mockImplementation(async (_slug, params) => ({
      members: params.page === 0 ? [member(1)] : [],
      total: ++total,
    }))
    await expect(exportAll()).rejects.toThrow('kept changing')
    expect(pagesAsked()).toEqual([0, 1, 0, 1, 0, 1])
  })
})

describe('membersCsv', () => {
  const lines = (csv: string) => csv.slice(1).split('\r\n').filter(Boolean)

  it('writes three columns, rows by name, and no address or identifier', () => {
    const csv = membersCsv(
      [
        member(1, {
          user: { id: 'u1', displayName: 'Zoé', email: 'zoe@example.com' },
          role: 'ADMIN',
        }),
        member(2, { user: { id: 'u2', displayName: 'alice' } }),
        member(3, { user: { id: 'u3', displayName: 'Émile' }, role: 'ORGANIZER' }),
      ],
      { t, language: 'fr', timezone: 'Europe/Paris' }
    )
    expect(lines(csv)).toEqual([
      '"Nom affiché";"Rôle";"Date d\'adhésion"',
      '"alice";"Membre";"2026-03-01"',
      '"Émile";"Organisateur";"2026-03-01"',
      '"Zoé";"Administrateur";"2026-03-01"',
    ])
    expect(csv).not.toMatch(/example\.com|\bu1\b|\bm1\b/)
  })

  it('separates with a comma in English', () => {
    const csv = membersCsv([member(1)], { t, language: 'en', timezone: 'Europe/Paris' })
    expect(lines(csv)[1]).toBe('"Personne 1","Membre","2026-03-01"')
  })

  it('dates a membership in the team’s zone, not the browser’s', () => {
    const nearMidnight = [member(1, { joinedAt: '2026-03-01T23:30:00Z' })]
    const dated = (timezone: string) =>
      lines(membersCsv(nearMidnight, { t, language: 'fr', timezone }))[1]
    expect(dated('Asia/Tokyo')).toContain('"2026-03-02"')
    expect(dated('America/Montreal')).toContain('"2026-03-01"')
  })

  it('leaves a missing role or join date empty', () => {
    const csv = membersCsv([member(1, { role: undefined, joinedAt: undefined })], {
      t,
      language: 'fr',
      timezone: 'Europe/Paris',
    })
    expect(lines(csv)[1]).toBe('"Personne 1";"";""')
  })
})

describe('memberExportFileName', () => {
  it('names the file after the team and the day in its zone', () => {
    const now = new Date('2026-12-26T23:30:00Z')
    expect(memberExportFileName('club', now, 'fr', 'Europe/Paris')).toBe(
      'membres-club-2026-12-27.csv'
    )
    expect(memberExportFileName('club', now, 'en', 'UTC')).toBe('members-club-2026-12-26.csv')
  })
})
