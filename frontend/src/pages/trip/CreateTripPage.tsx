import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import type { IncompatibleRouteDto } from '@/api/dto'
import { useCallback, useRef } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { paths } from '../../config/paths'
import { Container, Stack, Title, Text } from '@mantine/core'
import { useCreateTrip } from '../../api/endpoints/trips/trips'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { Status, type TripDto, type TripRequest } from '@/api/dto'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { TripSheet } from '../../components/trip/sheet/TripSheet'
import { useLeaveGuard, type LeaveQuestions } from '@/hooks/useLeaveGuard'
import { defaultMedia } from '@/lib/apiUtils'
import { useCreateTripFormData } from './tripFormData'
import { nextWeekdayWallTime } from '@/utils/wallTime'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'

export function CreateTripPage() {
  const { t } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { team: teamQuery } = useCreateTripFormData(teamSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery

  const createMutation = useCreateTrip()
  // A public trip on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('trip', createMutation.isPending)

  // Asks before leaving with what is not saved (docs/LEDGER_*.md WEB-360)
  const unsaved = useRef(false)
  // « Garder ce parcours ? » for the routes made here and never saved (docs/LEDGER_*.md WEB-362)
  const leaveQuestions = useRef<LeaveQuestions | null>(null)
  const onLeaveQuestions = useCallback((questions: LeaveQuestions) => {
    leaveQuestions.current = questions
  }, [])
  const guard = useLeaveGuard(() => unsaved.current, {
    beforeLeave: {
      pending: () => leaveQuestions.current?.pending() ?? false,
      run: () => leaveQuestions.current?.run() ?? Promise.resolve(),
    },
  })
  const onDirtyChange = useCallback((dirty: boolean) => {
    unsaved.current = dirty
  }, [])

  useCanonicalPath(team ? paths.tripNew(team.slug) : undefined)

  if (isLoadingTeam) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team) {
    return <Navigate to={paths.teams()} replace />
  }

  if (!team.enableTrips || !team.enableRoutes) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  const canCreate = teamAccess(team, isPlatformAdmin).isOrganizer

  if (!canCreate) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  // Next Saturday at 08:00 (trips often start on weekends), a wall time of the team's zone: the SSR
  // server and the browser compute the same string (docs/LEDGER_*.md API-60).
  const tripStartDate = nextWeekdayWallTime(6, 8, team.timezone)

  // Prepare initial values for create mode
  const initialValues: TripRequest = {
    name: '',
    media: defaultMedia(),
    dateTime: tripStartDate,
    visibility: team.defaultContentVisibility,
    status: Status.DRAFT,
    publishAt: undefined,
    routeSlug: undefined,
    stages: [
      {
        name: t('trips.create.form.stages.defaultName', { number: 1 }),
        dateTime: tripStartDate,
        routeSlug: undefined,
        startPlaceId: undefined,
        endPlaceId: undefined,
        media: defaultMedia(),
      },
    ],
  }

  /** Resolves with the saved trip; undefined once refused, or the question about its routes dropped. */
  const save = (
    data: TripRequest,
    aligned?: IncompatibleRouteDto[]
  ): Promise<TripDto | undefined> =>
    new Promise((resolve) =>
      createMutation.mutate(
        {
          teamSlug: teamSlug!,
          data: { ...data, alignVisibility: aligned ? true : undefined },
        },
        {
          onError: (error) => {
            const asked = alignment.offer(
              error,
              (routes) => void save(data, routes).then(resolve),
              () => resolve(undefined)
            )
            if (!asked) resolve(undefined)
          },
          onSuccess: (trip) => {
            aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
            invalidateTeamPublications(queryClient, teamSlug!)
            notifications.show({
              message: i18next.t(
                data.status === Status.PUBLISHED
                  ? 'trips.notifications.published'
                  : 'trips.notifications.created'
              ),
              color: 'green',
            })
            resolve(trip)
          },
        }
      )
    )

  const leaveTo = (trip: TripDto) => {
    guard.release()
    navigate(paths.trip(teamSlug!, trip.slug))
  }

  return (
    <Container size="md" py="xl">
      <Stack gap="xs" mb="xl">
        <Title order={1}>{t('trips.create.title')}</Title>
        <Text c="dimmed">{t('trips.create.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <TripSheet
        team={team}
        teamSlug={teamSlug!}
        initialValues={initialValues}
        onSave={(data) => save(data)}
        onSaved={leaveTo}
        onLeaveQuestions={onLeaveQuestions}
        onClose={() => navigate(paths.team(teamSlug!))}
        onDirtyChange={onDirtyChange}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
