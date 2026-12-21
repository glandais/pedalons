import type { QueryClient, QueryKey } from '@tanstack/react-query'
import {
  getCountAllPublicationsQueryKey,
  getCountPublicationsQueryKey,
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { getGetEventsQueryKey, getGetTeamEventsQueryKey } from '@/api/endpoints/calendar/calendar'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'

/**
 * Refetches the team dashboard. Its sections mirror many lists (drafts, upcoming rides, rides
 * without a route, reports, templates, routes, ads, newest members, webhook, team settings), so
 * every mutation that changes one of them calls this — otherwise the « À traiter » band stays
 * stale for the whole client staleTime after the organizer acted on it.
 */
export function invalidateTeamDashboard(queryClient: QueryClient, teamSlug: string): void {
  void queryClient.invalidateQueries({ queryKey: getGetTeamDashboardQueryKey(teamSlug) })
}

/**
 * After a publication (ride, post, trip) is created, edited or published: the team's publication
 * lists and their count, the home feed (`listAllPublications`) and its count, the calendars
 * (`getEvents`, `getTeamEvents`, the next-month look-ahead included), « Ma prochaine sortie »
 * (`listMyParticipations`: a ride rescheduled, renamed or cancelled) and the dashboard, which shows
 * drafts, upcoming rides and rides without a route. Without the feed and the calendars, a new ride
 * stayed out of the home page for 3 min and out of the calendar for 5 — the same set
 * `invalidateRegistration` refreshes. Like there, a list still on its way to a screen not shown yet
 * is cancelled first: its answer, from before the change, would land as fresh
 * (docs/LEDGER_*.md WEB-373).
 */
export function invalidateTeamPublications(queryClient: QueryClient, teamSlug: string): void {
  for (const queryKey of teamPublicationQueryKeys(teamSlug)) {
    void queryClient.cancelQueries({ queryKey, type: 'inactive' })
    void queryClient.invalidateQueries({ queryKey })
  }
}

/** The keys {@link invalidateTeamPublications} invalidates, each matching every params variant. */
export function teamPublicationQueryKeys(teamSlug: string): QueryKey[] {
  return [
    getListPublicationsQueryKey(teamSlug),
    getCountPublicationsQueryKey(teamSlug),
    getListAllPublicationsQueryKey(),
    getCountAllPublicationsQueryKey(),
    getGetEventsQueryKey(),
    getGetTeamEventsQueryKey(teamSlug),
    getListMyParticipationsQueryKey(),
    getGetTeamDashboardQueryKey(teamSlug),
  ]
}

/**
 * After the team's zone changed: the backend rewrote the instants of its place-less rides, trips,
 * stages and posts (docs/LEDGER_*.md API-60, plan §9), so everything of the team that shows a date
 * is refetched — its own lists and details, the cross-team agenda and the calendar.
 */
export function invalidateTeamEventTimes(queryClient: QueryClient, teamSlug: string): void {
  const teamPrefix = `/api/teams/${teamSlug}/`
  void queryClient.invalidateQueries({
    predicate: (query) => {
      const key = query.queryKey[0]
      return (
        typeof key === 'string' &&
        (key.startsWith(teamPrefix) ||
          key.startsWith('/api/publications') ||
          key.startsWith('/api/calendar'))
      )
    },
  })
}
