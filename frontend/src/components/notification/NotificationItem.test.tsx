import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import fr from '@/locales/fr/common.json'
import type { NotificationDto } from '@/api/dto'
import { NotificationChange, NotificationSubjectType, NotificationType } from '@/api/dto'

// The French catalog's wording, interpolated: the reader is in Europe/Paris (Vitest's fixed zone,
// no signed-in user).
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string, options: Record<string, string> = {}) =>
      ((fr as Record<string, string>)[key] ?? key).replace(
        /\{\{(\w+)\}\}/g,
        (_: string, name: string) => options[name] ?? ''
      ),
    i18n: { language: 'fr' },
  }),
}))

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))

import { NotificationItem } from './NotificationItem'
import {
  isUnread,
  notificationColor,
  notificationIcon,
  notificationPath,
} from './notificationDisplay'
import { paths } from '@/config/paths'
import { IconUsers, IconUsersPlus } from '@tabler/icons-react'

function notification(overrides: Partial<NotificationDto>): NotificationDto {
  return {
    id: 'n1',
    type: NotificationType.RIDE_REMINDER,
    read: false,
    expired: false,
    createdAt: '2026-10-07T10:00:00Z',
    teamSlug: 'np',
    teamName: 'Nantes Pédale',
    subjectType: NotificationSubjectType.RIDE,
    subjectSlug: 'sortie',
    subjectName: 'Sortie du dimanche',
    changes: [],
    ...overrides,
  }
}

function details(dto: NotificationDto): string | null {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <NotificationItem notification={dto} onOpen={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  const line = screen.queryByText(
    (_, el) => el?.tagName === 'P' && /Départ|Nouvelle|Nouveau/.test(el.textContent ?? '')
  )
  return line?.textContent ?? null
}

// docs/LEDGER_*.md API-60, plan §7: the subject's date is a rendezvous, read in its own zone.
describe('NotificationItem', () => {
  // « Now » in 2026: the year is said only outside the current one, « Demain » only tomorrow
  // (docs/BRANDING.md §8.3, docs/LEDGER_*.md WEB-138).
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-01T10:00:00Z'))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('reads a reminder in the ride’s zone, with the mention when the reader’s offset differs', () => {
    // Sunday 11 October 2026, 06:00 in Tokyo = Saturday 23:00 in Paris.
    expect(
      details(
        notification({ subjectDateTime: '2026-10-10T21:00:00Z', subjectTimezone: 'Asia/Tokyo' })
      )
    ).toBe('Départ : dim. 11 oct. · 06:00 · heure de Tokyo (sam. 23:00 chez vous)')
  })

  it('says « Demain » for tomorrow, the year outside the current one (WEB-138)', () => {
    expect(
      details(
        notification({ subjectDateTime: '2026-10-02T07:00:00Z', subjectTimezone: 'Europe/Paris' })
      )
    ).toBe('Départ : Demain · 09:00')
    cleanup()
    expect(
      details(
        notification({ subjectDateTime: '2027-04-10T07:00:00Z', subjectTimezone: 'Europe/Paris' })
      )
    ).toBe('Départ : sam. 10 avr. 2027 · 09:00')
  })

  it('says nothing more when the ride’s zone has the reader’s offset', () => {
    expect(
      details(
        notification({
          subjectDateTime: '2026-10-11T06:00:00Z',
          subjectTimezone: 'Europe/Brussels',
        })
      )
    ).toBe('Départ : dim. 11 oct. · 08:00')
  })

  it('falls back to the reader’s zone, without mention, for a notification with no zone', () => {
    expect(details(notification({ subjectDateTime: '2026-10-10T21:00:00Z' }))).toBe(
      'Départ : sam. 10 oct. · 23:00'
    )
  })

  it('gives the new date of a ride that changed, its mention right after', () => {
    expect(
      details(
        notification({
          type: NotificationType.RIDE_UPDATED,
          subjectDateTime: '2026-10-10T21:00:00Z',
          subjectTimezone: 'Asia/Tokyo',
          changes: [NotificationChange.DATE_TIME, NotificationChange.START_PLACE],
        })
      )
    ).toBe('Nouvelle date : dim. 11 oct. · 06:00 · heure de Tokyo (sam. 23:00 chez vous)')
  })

  it('adds no line for a new meeting point: the title says it', () => {
    expect(
      details(
        notification({
          type: NotificationType.RIDE_UPDATED,
          subjectDateTime: '2026-10-10T21:00:00Z',
          subjectTimezone: 'Asia/Tokyo',
          changes: [NotificationChange.START_PLACE],
        })
      )
    ).toBeNull()
  })

  it('says the new GPX to take when the route changes with the date', () => {
    expect(
      details(
        notification({
          type: NotificationType.RIDE_UPDATED,
          subjectDateTime: '2026-10-10T07:00:00Z',
          subjectTimezone: 'Europe/Paris',
          changes: [NotificationChange.DATE_TIME, NotificationChange.ROUTE_CHANGED],
        })
      )
    ).toContain('Nouveau parcours, pensez à prendre le nouveau GPX')
  })

  // docs/LEDGER_*.md NOTIF-32
  it('says when a ride that is back on starts, whatever else the changes say', () => {
    expect(
      details(
        notification({
          type: NotificationType.RIDE_UPDATED,
          subjectDateTime: '2026-10-10T21:00:00Z',
          subjectTimezone: 'Asia/Tokyo',
          changes: [
            NotificationChange.DATE_TIME,
            NotificationChange.ROUTE_CHANGED,
            NotificationChange.REINSTATED,
          ],
        })
      )
    ).toBe('Départ : dim. 11 oct. · 06:00 · heure de Tokyo (sam. 23:00 chez vous)')
    expect(screen.getAllByRole('paragraph')[0]?.textContent).toBe('La sortie a de nouveau lieu')
    expect(screen.getByRole('link').getAttribute('href')).toBe(paths.ride('np', 'sortie'))
  })

  // R14 of the cards' audit, as the app (docs/LEDGER_*.md WEB-167): the title says what changed.
  describe('the title of a ride that changed', () => {
    const titleOf = (changes: NotificationChange[]) => {
      render(
        <MantineProvider>
          <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
              <NotificationItem
                notification={notification({
                  type: NotificationType.RIDE_UPDATED,
                  subjectDateTime: '2026-10-10T21:00:00Z',
                  changes,
                })}
                onOpen={() => {}}
              />
            </MemoryRouter>
          </QueryClientProvider>
        </MantineProvider>
      )
      return screen.getAllByRole('paragraph')[0]?.textContent
    }

    it.each([
      [[NotificationChange.DATE_TIME], 'Une sortie change de date'],
      [[NotificationChange.START_PLACE], 'Une sortie change de point de départ'],
      [
        [NotificationChange.START_PLACE, NotificationChange.DATE_TIME],
        'Une sortie change de date et de point de départ',
      ],
      [[NotificationChange.ROUTE], 'Le parcours de votre groupe est disponible'],
      // A route that comes with a new date: the title says the date, the line says the route
      [[NotificationChange.DATE_TIME, NotificationChange.ROUTE], 'Une sortie change de date'],
      [[NotificationChange.ROUTE_CHANGED], 'Le parcours de votre groupe a changé'],
      [
        [NotificationChange.DATE_TIME, NotificationChange.ROUTE_CHANGED],
        'Une sortie change de date',
      ],
      [[NotificationChange.REINSTATED], 'La sortie a de nouveau lieu'],
      [
        [
          NotificationChange.DATE_TIME,
          NotificationChange.START_PLACE,
          NotificationChange.REINSTATED,
        ],
        'La sortie a de nouveau lieu',
      ],
      [[], 'Une sortie a été modifiée'],
    ])('%j → « %s »', (changes, title) => {
      expect(titleOf(changes)).toBe(title)
    })
  })

  // docs/LEDGER_*.md NOTIF-17: past its rendezvous, a notification reads as read and is toned
  // down, whatever its `read` says; its text is untouched.
  describe('an expired notification', () => {
    const renderItem = (dto: NotificationDto) =>
      render(
        <MantineProvider>
          <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
              <NotificationItem notification={dto} onOpen={() => {}} />
            </MemoryRouter>
          </QueryClientProvider>
        </MantineProvider>
      )
    const past = { subjectDateTime: '2026-09-30T07:00:00Z', subjectTimezone: 'Europe/Paris' }

    it('shows an unread, unexpired one with its dot, undimmed', () => {
      renderItem(notification({}))
      expect(screen.getByLabelText('Non lue')).toBeTruthy()
      expect(screen.getByRole('link').style.opacity).toBe('')
      expect(screen.getByRole('link').getAttribute('data-expired')).toBeNull()
    })

    it('has no dot and is dimmed, even when the server still says unread', () => {
      renderItem(notification({ ...past, read: false, expired: true }))
      expect(screen.queryByLabelText('Non lue')).toBeNull()
      expect(screen.getByRole('link').style.opacity).toBe('0.6')
      expect(screen.getByRole('link').getAttribute('data-expired')).toBe('true')
    })

    it('keeps its text: the date is simply in the past', () => {
      renderItem(notification({ ...past, read: true, expired: true }))
      expect(screen.getByText('Sortie du dimanche')).toBeTruthy()
      expect(screen.getByText(/^Départ : /)).toBeTruthy()
    })
  })

  describe('isUnread', () => {
    it.each([
      [false, false, true],
      [true, false, false],
      [false, true, false],
      [true, true, false],
    ])('read %s, expired %s → %s', (read, expired, unread) => {
      expect(isUnread(notification({ read, expired }))).toBe(unread)
    })
  })
})

// docs/LEDGER_*.md MOB-273: a stage's thread is on the stage's view, not on the trip's.
describe('notificationPath', () => {
  const comment = {
    type: NotificationType.COMMENT_ON_MY_PUBLICATION,
    subjectType: NotificationSubjectType.TRIP,
    subjectSlug: 'vosges',
  }

  it('opens the stage a comment is on', () => {
    expect(notificationPath(notification({ ...comment, stageSlug: 'etape-2' }))).toBe(
      paths.stage('np', 'vosges', 'etape-2')
    )
  })

  it('opens the trip when no stage is named', () => {
    expect(notificationPath(notification(comment))).toBe(paths.trip('np', 'vosges'))
  })
})

// docs/LEDGER_*.md NOTIF-32: a deleted or unpublished ride has no page left.
describe('a ride deleted or unpublished', () => {
  const onTeam = (type: NotificationType) =>
    notificationPath(
      notification({ type, subjectType: NotificationSubjectType.TEAM, teamSlug: 'n-peloton' })
    )

  it('leads to the team’s agenda, an invitation still to the team list', () => {
    expect(onTeam(NotificationType.RIDE_CANCELLED)).toBe(paths.teamAgenda('n-peloton'))
    expect(onTeam(NotificationType.TEAM_INVITATION)).toBe(paths.teams())
  })
})

// docs/LEDGER_*.md NOTIF-32
describe('a ride back on', () => {
  const updated = (changes: NotificationChange[]) =>
    notification({ type: NotificationType.RIDE_UPDATED, changes })

  it('looks neither like a change nor like a cancellation', () => {
    const back = updated([NotificationChange.REINSTATED])
    const cancelled = notification({ type: NotificationType.RIDE_CANCELLED })
    expect(notificationColor(back)).toBe('success')
    expect(notificationIcon(back)).not.toBe(notificationIcon(cancelled))
    expect(notificationIcon(back)).not.toBe(notificationIcon(updated([])))
  })
})

// docs/LEDGER_*.md NOTIF-33
describe('a message to the people registered', () => {
  afterEach(cleanup)

  const TEXT = 'Rendez-vous côté parking : https://exemple.test <b>à 9 h</b>'
  const message = notification({
    type: NotificationType.RIDE_UPDATED,
    changes: [NotificationChange.MESSAGE],
    actorName: 'Léa',
    excerpt: TEXT,
    subjectDateTime: '2026-10-10T21:00:00Z',
  })

  it('names who wrote, and shows the whole text as plain text', () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <NotificationItem notification={message} onOpen={() => {}} />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    expect(screen.getAllByRole('paragraph')[0]?.textContent).toBe(
      "Léa vous a écrit au sujet d'une sortie"
    )
    const text = screen.getByText(TEXT)
    expect(text.children).toHaveLength(0)
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('has its own icon', () => {
    const updated = notification({ type: NotificationType.RIDE_UPDATED })
    expect(notificationIcon(message)).not.toBe(notificationIcon(updated))
  })
})

/** A request to join a team and its answer, carried by TEAM_INVITATION (docs/LEDGER_*.md API-341). */
describe('join requests', () => {
  const join = (changes: NotificationChange[]) =>
    notification({
      type: NotificationType.TEAM_INVITATION,
      subjectType: NotificationSubjectType.TEAM,
      subjectSlug: 'np',
      subjectName: 'Nantes Pédale',
      actorName: 'Camille',
      changes,
    })

  it.each([
    [
      NotificationChange.JOIN_REQUESTED,
      'Camille demande à rejoindre Nantes Pédale',
      IconUsersPlus,
      'primary',
      () => paths.teamAdminMembers('np'),
    ],
    [
      NotificationChange.JOIN_ACCEPTED,
      'Votre demande est acceptée : bienvenue dans Nantes Pédale',
      IconUsersPlus,
      'success',
      () => paths.team('np'),
    ],
    [
      NotificationChange.JOIN_DECLINED,
      "Votre demande pour rejoindre Nantes Pédale n'a pas été acceptée",
      IconUsers,
      'gray',
      () => paths.team('np'),
    ],
  ])('words and routes %s', (change, title, icon, color, path) => {
    const dto = join([change])
    expect(notificationIcon(dto)).toBe(icon)
    expect(notificationColor(dto)).toBe(color)
    expect(notificationPath(dto)).toBe(path())
    details(dto)
    expect(screen.getByText(title)).toBeInTheDocument()
  })

  it('leaves an ordinary invitation alone', () => {
    const dto = join([])
    expect(notificationIcon(dto)).toBe(IconUsersPlus)
    expect(notificationColor(dto)).toBe('primary')
    expect(notificationPath(dto)).toBe(paths.teams())
    details(dto)
    expect(screen.getByText('Camille vous invite à rejoindre Nantes Pédale')).toBeInTheDocument()
  })
})
