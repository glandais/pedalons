import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { useRef } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Container, Stack, Title, Text } from '@mantine/core'
import {
  useChangeRideSlug,
  useDeleteRide,
  getGetRideQueryKey,
} from '../../api/endpoints/rides/rides'
import { getGetTeamDashboardQueryKey } from '../../api/endpoints/teams/teams'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'
import { saveSheetRide } from '@/pages/ride/rideSheetSave'
import type { SheetPersistence } from '../../components/ride/form/rideFormTypes'
import { useEditRideFormData, rideToRequest } from '@/pages/ride/rideFormData'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { invalidateRideWeather } from '@/pages/ride/rideDetailData'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { LazyRideSheet } from '../../components/ride/sheet/LazyRideSheet'
import { paths } from '@/config/paths'
import { Status } from '@/api/dto'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'

export function EditRidePage() {
  const { t } = useTranslation()
  const { teamSlug, rideSlug } = useParams<{ teamSlug: string; rideSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { team: teamQuery, ride: rideQuery } = useEditRideFormData(teamSlug, rideSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery
  const { data: ride, isLoading: isLoadingRide } = rideQuery

  const changeSlugMutation = useChangeRideSlug()
  const deleteMutation = useDeleteRide()
  const alignment = useVisibilityAlignment('ride')
  // The sheet asks before leaving with what it has not saved (docs/LEDGER_*.md WEB-253)
  const unsaved = useRef(false)
  const guard = useLeaveGuard(() => unsaved.current)
  // A draft is saved as it goes, any other ride when asked: decided when the sheet opens, a
  // publication by someone else meanwhile is the conflict's to say
  const modeAtOpen = useRef<SheetPersistence['mode']>(undefined)
  useCanonicalPath(team && ride ? paths.rideEdit(team.slug, ride.slug) : undefined)

  if (isLoadingTeam || isLoadingRide) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team || !ride) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  if (!team.enableRides || !team.enableRoutes) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  // The backend's answer for this ride (docs/LEDGER_*.md WEB-166, decision D7).
  const canEdit = ride.permissions.canEdit

  if (!canEdit) {
    return <Navigate to={paths.ride(teamSlug!, rideSlug!)} replace />
  }

  modeAtOpen.current ??= ride.status === Status.DRAFT ? 'draft' : 'edit'
  const leaving =
    (message?: string, release = true) =>
    (to: string) => {
      invalidateTeamPublications(queryClient, teamSlug!)
      void queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(teamSlug!, rideSlug!) })
      void invalidateRideWeather(queryClient, teamSlug!, rideSlug!)
      if (message) notifications.show({ message, color: 'green' })
      // What is still not saved (a name the form refuses, a save in error) is the guard's to ask about
      if (release) guard.release()
      navigate(to)
    }
  const persistence: SheetPersistence = {
    mode: modeAtOpen.current,
    ride: { id: ride.id, slug: rideSlug!, version: ride.version, status: ride.status },
    save: (request, ctx) => saveSheetRide(teamSlug!, request, ctx),
    onSaved: (_saved, _sent, aligned) =>
      aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug)),
    onPublished: (published) =>
      leaving(
        i18next.t(
          modeAtOpen.current === 'draft'
            ? 'rides.notifications.published'
            : 'rides.notifications.updated'
        )
      )(paths.ride(teamSlug!, published.slug)),
    onDeleteDraft: async () => {
      await deleteMutation.mutateAsync({ teamSlug: teamSlug!, rideSlug: rideSlug! })
    },
    onDeleted: () => {
      invalidateTeamPublications(queryClient, teamSlug!)
      void queryClient.invalidateQueries({ queryKey: getGetTeamDashboardQueryKey(teamSlug!) })
      notifications.show({ message: i18next.t('rides.notifications.deleted'), color: 'green' })
      guard.release()
      navigate(paths.teamAgenda(teamSlug!))
    },
    // Already confirmed in the sheet: the browser must not ask again
    onReload: () => {
      guard.release()
      window.location.reload()
    },
    onDirtyChange: (dirty) => {
      unsaved.current = dirty
    },
    onRefused: (error, replay, dismiss) => alignment.offer(error, replay, dismiss),
  }
  // The sheet has saved what waited and said what is left (`onDirtyChange`) before calling this
  const close = () => leaving(undefined, !unsaved.current)(paths.ride(teamSlug!, rideSlug!))

  const handleSlugChange = async (newSlug: string) => {
    await changeSlugMutation.mutateAsync(
      { teamSlug: teamSlug!, rideSlug: rideSlug!, data: { slug: newSlug } },
      {
        onSuccess: (updatedRide) => {
          invalidateTeamPublications(queryClient, teamSlug!)
          // The renamed ride, as the rename answered: the page reads it at its new address with no
          // loading screen in between, so the form (and whatever is open in it) stays
          queryClient.setQueryData(getGetRideQueryKey(teamSlug!, updatedRide.slug), updatedRide)
          // The form stays: this is not leaving the page
          guard.release()
          navigate(paths.rideEdit(teamSlug!, updatedRide.slug), { replace: true })
        },
      }
    )
  }

  const initialValues = rideToRequest(ride)

  const initialLeaders = Object.fromEntries(
    (ride.groups ?? [])
      .map((group) => group.leader)
      .filter((leader): leader is NonNullable<typeof leader> => !!leader)
      .map((leader) => [leader.id, leader])
  )

  return (
    <Container size="md" py="xl">
      <Stack gap="xs">
        <Title order={1}>{t('rides.edit.title')}</Title>
        <Text c="dimmed">{t('rides.edit.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <LazyRideSheet
        team={team}
        allowedVisibilities={allowedVisibilitiesFor(team, 'ride', ride.permissions)}
        teamSlug={teamSlug!}
        initialValues={initialValues}
        timezone={ride.timezone}
        initialLeaders={initialLeaders}
        participantCounts={Object.fromEntries(
          ride.groups.map((group) => [group.id, group.countParticipants])
        )}
        persistence={persistence}
        onCancel={() =>
          modeAtOpen.current === 'draft' ? close() : navigate(paths.ride(teamSlug!, rideSlug!))
        }
        currentSlug={rideSlug!}
        onSlugChange={handleSlugChange}
        canEditSlug={canEdit}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
