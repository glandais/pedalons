import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import type { IncompatibleRouteDto, RideDto } from '@/api/dto'
import { useRef, useState } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Container, Stack, Title, Text } from '@mantine/core'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { apiErrorCode } from '@/lib/apiError'
import {
  useUpdateRide,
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
import { RideFormChooser } from '../../components/ride/RideFormChooser'
import { useRideSheetFlag } from '@/hooks/useRideSheetFlag'
import { paths } from '@/config/paths'
import { ErrorCode, RideRequest, Status } from '@/api/dto'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'

export function EditRidePage() {
  const { t } = useTranslation()
  const [sheet, setSheet] = useRideSheetFlag()
  const { teamSlug, rideSlug } = useParams<{ teamSlug: string; rideSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { team: teamQuery, ride: rideQuery } = useEditRideFormData(teamSlug, rideSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery
  const { data: loadedRide, isLoading: isLoadingRide } = rideQuery
  // The sheet's last save, which the query does not hold: changing forms starts from it, or the
  // previous form would send the version and the values of before (docs/LEDGER_*.md WEB-295)
  const lastSaved = useRef<RideDto | undefined>(undefined)
  const [savedRide, setSavedRide] = useState<RideDto>()
  const ride =
    loadedRide && savedRide && savedRide.version > loadedRide.version ? savedRide : loadedRide

  const updateMutation = useUpdateRide()
  const changeSlugMutation = useChangeRideSlug()
  const deleteMutation = useDeleteRide()
  const alignment = useVisibilityAlignment('ride', updateMutation.isPending)
  // The sheet asks before leaving with what it has not saved (docs/LEDGER_*.md WEB-253)
  const unsaved = useRef(false)
  const guard = useLeaveGuard(() => unsaved.current)
  // A draft is saved as it goes, any other ride when asked: decided when the sheet opens, a
  // publication by someone else meanwhile is the conflict's to say
  const modeAtOpen = useRef<SheetPersistence['mode']>(undefined)
  // The previous form saves the ride it loaded: its version goes with the request, and a save made
  // by someone else meanwhile is told instead of overwritten (docs/LEDGER_*.md WEB-262)
  const loadedVersion = useRef<number | undefined>(undefined)
  const [conflict, setConflict] = useState(false)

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

  const save = (data: RideRequest, aligned?: IncompatibleRouteDto[]) => {
    const filteredGroups = data.groups.filter((g) => g.name.trim())

    updateMutation.mutate(
      {
        teamSlug: teamSlug!,
        rideSlug: rideSlug!,
        data: {
          ...data,
          groups: filteredGroups,
          expectedVersion: loadedVersion.current,
          alignVisibility: aligned ? true : undefined,
        },
      },
      {
        onError: (error) => {
          if (apiErrorCode(error) === ErrorCode.RIDE_VERSION_CONFLICT) setConflict(true)
          // A ride opened outside the team on « Équipe » routes: confirm, then raise them (D5).
          else alignment.offer(error, (routes) => save(data, routes))
        },
        onSuccess: () => {
          aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
          queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(teamSlug!, rideSlug!) })
          invalidateTeamPublications(queryClient, teamSlug!)
          // Time, groups, speeds or route may have moved: the passages read other hours.
          void invalidateRideWeather(queryClient, teamSlug!, rideSlug!)
          notifications.show({ message: i18next.t('rides.notifications.updated'), color: 'green' })
          navigate(paths.ride(teamSlug!, rideSlug!))
        },
      }
    )
  }

  const handleSubmit = (data: RideRequest) => save(data)

  modeAtOpen.current ??= ride.status === Status.DRAFT ? 'draft' : 'edit'
  loadedVersion.current ??= ride.version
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
    onSaved: (saved, _sent, aligned) => {
      lastSaved.current = saved
      aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
    },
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
    onReload: () => window.location.reload(),
    onDirtyChange: (dirty) => {
      unsaved.current = dirty
    },
    onRefused: (error, replay, dismiss) => alignment.offer(error, replay, dismiss),
  }
  // The sheet has saved what waited and said what is left (`onDirtyChange`) before calling this
  const close = () => leaving(undefined, !unsaved.current)(paths.ride(teamSlug!, rideSlug!))

  const switchForm = (toSheet: boolean) => {
    const saved = lastSaved.current
    const newest = saved && saved.version > ride.version ? saved : ride
    setSavedRide(newest)
    loadedVersion.current = newest.version
    setSheet(toSheet)
  }

  const handleSlugChange = async (newSlug: string) => {
    await changeSlugMutation.mutateAsync(
      { teamSlug: teamSlug!, rideSlug: rideSlug!, data: { slug: newSlug } },
      {
        onSuccess: (updatedRide) => {
          invalidateTeamPublications(queryClient, teamSlug!)
          // The renamed ride, as the rename answered: the page reads it at its new address with no
          // loading screen in between, so the form (and whatever is open in it) stays
          queryClient.setQueryData(getGetRideQueryKey(teamSlug!, updatedRide.slug), updatedRide)
          // The rename is this form's own save: its next one expects the version it made
          loadedVersion.current = updatedRide.version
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
    <Container size={sheet ? 'md' : 'sm'} py="xl">
      <Stack gap="xs">
        <Title order={1}>{t('rides.edit.title')}</Title>
        <Text c="dimmed">{t('rides.edit.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <RideFormChooser
        sheet={sheet}
        onSwitch={switchForm}
        isDirty={() => unsaved.current}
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
        onSubmit={handleSubmit}
        onCancel={() =>
          modeAtOpen.current === 'draft' ? close() : navigate(paths.ride(teamSlug!, rideSlug!))
        }
        isPending={updateMutation.isPending}
        submitButtonText={t('actions.save')}
        currentSlug={rideSlug!}
        onSlugChange={handleSlugChange}
        canEditSlug={canEdit}
      />
      {alignment.dialog}
      {guard.dialog}
      <ConfirmDialog
        isOpen={conflict}
        onClose={() => setConflict(false)}
        onConfirm={() => window.location.reload()}
        title={t('rides.edit.conflict.title')}
        message={t('rides.edit.conflict.message')}
        confirmText={t('rides.sheet.footer.reload')}
        cancelText={t('rides.edit.conflict.stay')}
      />
    </Container>
  )
}
