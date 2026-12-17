import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Title, Group, Stack } from '@mantine/core'
import {
  getEvents,
  getGetEventsQueryKey,
  getGetTeamEventsQueryKey,
  getTeamEvents,
} from '@/api/endpoints/calendar/calendar'
import { LIST_REQUEST } from '@/lib/listQuery'
import { AgendaTypeControl } from '@/components/agenda/AgendaFilterBar'
import { CalendarView } from '@/components/calendar/CalendarView'
import { IcsFeedSettings } from '@/components/calendar/IcsFeedSettings'
import { TeamScopeSelect } from '@/components/common/MembershipSelect'
import { ALL_MY_TEAMS } from '@/components/common/membershipLabel'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { keepCalendarEvent } from '@/hooks/filters/calendarFilters'
import { useCalendarData } from './calendarData'

/**
 * The personal calendar: every team's rides, trips and their stages, or one team's (`?team=`, RL2 and RL3)
 * — read through that team's own endpoint, as the app does. Its kind « Tout / Sorties / Voyages »
 * (`?type=`) filters the loaded window client-side, as the team calendar does — the API takes
 * `from`/`to` only, and the query key does not depend on the kind. Only the kinds the chosen team
 * has are offered, or those of the reader's teams together (docs/LEDGER_*.md WEB-333).
 */
export function CalendarPage(): React.ReactElement {
  const { t } = useTranslation()
  const {
    filters: urlFilters,
    setFilters,
    teams,
    kinds,
    events,
    dateRange,
    handleDateRangeChange,
  } = useCalendarData()
  // A kind in the address that is not offered is « Tout »: no segment would be picked, and the grid
  // would be empty for no reason shown. The address keeps it, for a team that has the kind.
  const { filter: urlKind, team: teamFilter } = urlFilters
  const offered = urlKind === 'ride' ? kinds.rides : urlKind === 'trip' ? kinds.trips : true
  const filters = useMemo(
    () => ({ filter: offered ? urlKind : ('all' as const), team: teamFilter }),
    [offered, urlKind, teamFilter]
  )
  const { data: eventsData } = events
  const team = teams.find((candidate) => candidate.slug === filters.team)

  const shown = useMemo(
    () => (eventsData?.events ?? []).filter((event) => keepCalendarEvent(event, filters)),
    [eventsData, filters]
  )

  return (
    <Stack>
      <Group justify="space-between" align="center">
        <Title order={1} size="h2">
          {t('calendar.title')}
        </Title>
      </Group>

      <Group gap="sm" wrap="wrap">
        {(kinds.rides || kinds.trips) && (
          <AgendaTypeControl
            rides={kinds.rides}
            trips={kinds.trips}
            value={filters.filter}
            onChange={(filter) => setFilters({ filter })}
          />
        )}
        {teams.length > 1 && (
          <TeamScopeSelect
            teams={teams}
            value={filters.team ?? ALL_MY_TEAMS}
            onChange={(slug) => setFilters({ team: slug === ALL_MY_TEAMS ? undefined : slug })}
          />
        )}
      </Group>

      <QueryStateBoundary
        isLoading={false}
        isError={events.isError}
        error={events.error}
        onRetry={() => void events.refetch()}
      >
        <CalendarView
          events={shown}
          isLoading={events.isLoading}
          isRefreshing={events.isPlaceholderData}
          onDateRangeChange={handleDateRangeChange}
          monthEmpty={{
            allEvents: eventsData?.events ?? [],
            keep: (event) => keepCalendarEvent(event, filters),
            activeFilters: [
              ...(filters.filter === 'all'
                ? []
                : [t(`agenda.type.${filters.filter satisfies 'ride' | 'trip'}`)]),
              ...(team ? [team.name] : []),
            ],
            // RL4: the kind lifted, the scope back to « Toutes mes équipes ».
            onClearFilters: () => setFilters({ filter: 'all', team: undefined }),
            scope: filters.team ? 'team' : 'mine',
            loadedTo: dateRange.to,
            probeKey: (from, to) =>
              filters.team
                ? getGetTeamEventsQueryKey(filters.team, { from, to })
                : getGetEventsQueryKey({ from, to }),
            probe: (from, to) =>
              filters.team
                ? getTeamEvents(filters.team, { from, to }, LIST_REQUEST)
                : getEvents({ from, to }, LIST_REQUEST),
          }}
        />
      </QueryStateBoundary>

      <IcsFeedSettings />
    </Stack>
  )
}
