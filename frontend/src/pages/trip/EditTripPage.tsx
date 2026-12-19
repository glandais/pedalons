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
import {
  useUpdateTrip,
  useChangeTripSlug,
  getGetTripQueryKey,
} from '../../api/endpoints/trips/trips'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { invalidateTripWeather } from '@/pages/trip/tripDetailData'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { TripSheet } from '../../components/trip/sheet/TripSheet'
import { useLeaveGuard, type LeaveQuestions } from '@/hooks/useLeaveGuard'
import { Status, type TripDto, type TripRequest } from '@/api/dto'
import { useEditTripFormData, tripToRequest, tripStageTimezones } from './tripFormData'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'

export function EditTripPage() {
  const { t } = useTranslation()
  const { teamSlug, tripSlug } = useParams<{ teamSlug: string; tripSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { team: teamQuery, trip: tripQuery } = useEditTripFormData(teamSlug, tripSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery
  const { data: trip, isLoading: isLoadingTrip } = tripQuery

  const updateMutation = useUpdateTrip()
  const changeSlugMutation = useChangeTripSlug()
  const alignment = useVisibilityAlignment('trip', updateMutation.isPending)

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

  useCanonicalPath(team && trip ? paths.tripEdit(team.slug, trip.slug) : undefined)

  if (isLoadingTeam || isLoadingTrip) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team || !trip || !team.enableTrips || !team.enableRoutes) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  // The backend's answer for this trip (docs/LEDGER_*.md WEB-166, decision D7).
  const canEdit = trip.permissions.canEdit

  if (!canEdit) {
    return <Navigate to={paths.trip(teamSlug!, tripSlug!)} replace />
  }

  /** Resolves with the saved trip; undefined once refused, or the question about its routes dropped. */
  const save = (
    data: TripRequest,
    aligned?: IncompatibleRouteDto[]
  ): Promise<TripDto | undefined> =>
    new Promise((resolve) =>
      updateMutation.mutate(
        {
          teamSlug: teamSlug!,
          tripSlug: tripSlug!,
          data: { ...data, alignVisibility: aligned ? true : undefined },
        },
        {
          // A trip opened outside the team on « Équipe » routes: confirm, then raise them (D5).
          onError: (error) => {
            const asked = alignment.offer(
              error,
              (routes) => void save(data, routes).then(resolve),
              () => resolve(undefined)
            )
            if (!asked) resolve(undefined)
          },
          onSuccess: (saved) => {
            aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
            queryClient.invalidateQueries({ queryKey: getGetTripQueryKey(teamSlug!, tripSlug!) })
            void invalidateTripWeather(queryClient, teamSlug!, tripSlug!)
            invalidateTeamPublications(queryClient, teamSlug!)
            notifications.show({
              message: i18next.t(
                trip.status === Status.DRAFT && data.status === Status.PUBLISHED
                  ? 'trips.notifications.published'
                  : 'trips.notifications.updated'
              ),
              color: 'green',
            })
            resolve(saved)
          },
        }
      )
    )

  const leaveTo = (trip: TripDto) => {
    guard.release()
    navigate(paths.trip(teamSlug!, trip.slug))
  }

  const handleSlugChange = async (newSlug: string) => {
    await changeSlugMutation.mutateAsync(
      { teamSlug: teamSlug!, tripSlug: tripSlug!, data: { slug: newSlug } },
      {
        onSuccess: (updatedTrip) => {
          invalidateTeamPublications(queryClient, teamSlug!)
          void invalidateTripWeather(queryClient, teamSlug!, tripSlug!)
          // The renamed trip, as the rename answered: the page reads it at its new address with no
          // loading screen in between, so the form stays, and this is not leaving the page
          queryClient.setQueryData(getGetTripQueryKey(teamSlug!, updatedTrip.slug), updatedTrip)
          guard.release()
          navigate(paths.tripEdit(teamSlug!, updatedTrip.slug), { replace: true })
        },
      }
    )
  }

  const initialValues = tripToRequest(trip)

  return (
    <Container size="md" py="xl">
      <Stack gap="xs" mb="xl">
        <Title order={1}>{t('trips.edit.title')}</Title>
        <Text c="dimmed">{t('trips.edit.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <TripSheet
        team={team}
        allowedVisibilities={allowedVisibilitiesFor(team, 'trip', trip.permissions)}
        teamSlug={teamSlug!}
        initialValues={initialValues}
        timezone={trip.timezone}
        stageTimezones={tripStageTimezones(trip)}
        onSave={(data) => save(data)}
        onSaved={leaveTo}
        onLeaveQuestions={onLeaveQuestions}
        tripId={trip.id}
        onClose={() => navigate(paths.trip(teamSlug!, tripSlug!))}
        onDirtyChange={onDirtyChange}
        currentSlug={tripSlug!}
        onSlugChange={handleSlugChange}
        canEditSlug={canEdit}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
