import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Container, Stack, Text, Title } from '@mantine/core'
import { Status } from '@/api/dto'
import type { TeamDetailDto, TripDto, TripRequest } from '@/api/dto'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import {
  getGetTripQueryKey,
  useChangeTripSlug,
  useDeleteTrip,
  useGetTrip,
} from '@/api/endpoints/trips/trips'
import type { SheetPersistence } from '@/components/common/draft/sheetPersistence'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { TripSheet } from '@/components/trip/sheet/TripSheet'
import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { paths } from '@/config/paths'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { useLeaveGuard, type LeaveQuestions } from '@/hooks/useLeaveGuard'
import { useOwnedAddress } from '@/hooks/useOwnedAddress'
import { defaultMedia } from '@/lib/apiUtils'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { teamAccess } from '@/lib/teamAccess'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { nextWeekdayWallTime } from '@/utils/wallTime'
import { invalidateTripWeather } from './tripDetailData'
import { tripStageTimezones, tripToRequest, useEditTripFormData } from './tripFormData'
import { saveSheetTrip } from './tripSheetSave'

/**
 * The one component both trip-form routes render — « Créer un voyage » and « Modifier le voyage »
 * (docs/LEDGER_*.md WEB-363). The sheet creates its draft once the title is left, and the address
 * becomes the draft's own: the editor stays mounted through it (`useOwnedAddress`), as it does
 * through a rename.
 */
export function TripFormPage() {
  const { t } = useTranslation()
  const { teamSlug, tripSlug } = useParams<{ teamSlug: string; tripSlug?: string }>()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const address = useOwnedAddress(tripSlug)
  const { owned, onAddress } = address
  // The editor holds the draft it made, from its creation to the moment its address is left
  const onOwnAddress = address.onOwnAddress || address.arriving
  // « Créer un voyage » asked again after a draft is another trip: another editor
  const editorKey = onOwnAddress ? owned!.key : `${tripSlug ?? 'new'}:${address.left}`

  // The trip to edit: none on creation, nor for the draft the editor already holds
  const editedSlug = tripSlug && !onOwnAddress ? tripSlug : undefined
  const { team: teamQuery, trip: tripQuery } = useEditTripFormData(teamSlug, editedSlug)
  const team = teamQuery.data
  const trip = editedSlug ? tripQuery.data : undefined

  useCanonicalPath(
    !team || onOwnAddress
      ? undefined
      : editedSlug
        ? trip && paths.tripEdit(team.slug, trip.slug)
        : paths.tripNew(team.slug)
  )

  if (teamQuery.isLoading || (editedSlug && tripQuery.isLoading)) {
    return <LoadingPage message={t('loading')} />
  }
  if (!team) {
    return <Navigate to={paths.teams()} replace />
  }
  if (!team.enableTrips || !team.enableRoutes) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }
  if (editedSlug) {
    if (!trip) return <Navigate to={paths.team(teamSlug!)} replace />
    // The backend's answer for this trip (docs/LEDGER_*.md WEB-166, decision D7).
    if (!trip.permissions.canEdit)
      return <Navigate to={paths.trip(teamSlug!, editedSlug)} replace />
  } else if (!onOwnAddress && !teamAccess(team, isPlatformAdmin).isOrganizer) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  return (
    <TripEditor
      key={editorKey}
      editorKey={editorKey}
      onAddress={onAddress}
      team={team}
      teamSlug={teamSlug!}
      opened={trip}
    />
  )
}

/** A trip not made yet: next Saturday at 08:00 (trips often start on weekends), with one stage. */
function newTripValues(team: TeamDetailDto, stageName: string): TripRequest {
  // A wall time of the team's zone: the SSR server and the browser compute the same string
  // (docs/LEDGER_*.md API-60).
  const dateTime = nextWeekdayWallTime(6, 8, team.timezone)
  return {
    name: '',
    media: defaultMedia(),
    dateTime,
    visibility: team.defaultContentVisibility,
    status: Status.DRAFT,
    stages: [{ name: stageName, dateTime, media: defaultMedia() }],
  }
}

function TripEditor({
  team,
  teamSlug,
  opened,
  editorKey,
  onAddress,
}: {
  team: TeamDetailDto
  teamSlug: string
  /** The trip the page was opened on; none for a creation. */
  opened?: TripDto
  editorKey: string
  onAddress: (slug: string | undefined, key: string) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const changeSlug = useChangeTripSlug()
  const deleteTrip = useDeleteTrip()

  // A public trip on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('trip')
  // Asks before leaving with what is not saved (docs/LEDGER_*.md WEB-360)
  const unsaved = useRef(false)
  // « Garder ce parcours ? » for the routes made here and never saved (docs/LEDGER_*.md WEB-362)
  const leaveQuestions = useRef<LeaveQuestions | null>(null)
  const guard = useLeaveGuard(() => unsaved.current, {
    beforeLeave: {
      pending: () => leaveQuestions.current?.pending() ?? false,
      run: () => leaveQuestions.current?.run() ?? Promise.resolve(),
    },
  })

  // What the editor was opened on: the form starts from it once, and the mode is decided then — a
  // publication by someone else meanwhile is the conflict's to say
  const [initial] = useState(() => ({
    values: opened
      ? tripToRequest(opened)
      : newTripValues(team, t('trips.create.form.stages.defaultName', { number: 1 })),
    mode: opened && opened.status !== Status.DRAFT ? ('edit' as const) : ('draft' as const),
    trip: opened,
  }))
  // The trip as last read: its version moves when someone else saves it
  const [held, setHeld] = useState(opened)
  const live = useGetTrip(teamSlug, held?.slug ?? '', { query: { enabled: !!held } })
  const trip = live.data ?? held

  /** The address becomes `next`'s, the editor staying where it is. */
  const moveAddress = (next: TripDto) => {
    queryClient.setQueryData(getGetTripQueryKey(teamSlug, next.slug), next)
    setHeld(next)
    onAddress(next.slug, editorKey)
    guard.release()
    navigate(paths.tripEdit(teamSlug, next.slug), { replace: true })
  }
  // Created while the question about leaving was open: the address changes once it is answered
  const [createdLate, setCreatedLate] = useState<TripDto | null>(null)
  const here = useLocation()
  const creationPath = useRef(here.pathname)
  useEffect(() => {
    if (!createdLate || guard.blocked) return
    setCreatedLate(null)
    // Left meanwhile (the leave was confirmed): nothing to open
    if (here.pathname === creationPath.current) moveAddress(createdLate)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the question is answered
  }, [createdLate, guard.blocked])

  const refresh = (slug: string) => {
    void queryClient.invalidateQueries({ queryKey: getGetTripQueryKey(teamSlug, slug) })
    void invalidateTripWeather(queryClient, teamSlug, slug)
    invalidateTeamPublications(queryClient, teamSlug)
  }

  const persistence: SheetPersistence<TripRequest, TripDto> = {
    mode: initial.mode,
    entity: trip && { id: trip.id, slug: trip.slug, version: trip.version, status: trip.status },
    save: (request, ctx) => saveSheetTrip(teamSlug, request, ctx),
    onSaved: (_trip, _sent, aligned) =>
      aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug, route.slug)),
    onCreated: (created) => {
      invalidateTeamPublications(queryClient, teamSlug)
      if (guard.blocked) setCreatedLate(created)
      else moveAddress(created)
    },
    onPublished: (published) => {
      // The trip's page reads what was just published, not the draft left in the cache
      queryClient.setQueryData(getGetTripQueryKey(teamSlug, published.slug), published)
      refresh(published.slug)
      notifications.show({
        message: i18next.t(
          initial.mode === 'draft' ? 'trips.notifications.published' : 'trips.notifications.updated'
        ),
        color: 'green',
      })
      guard.release()
      navigate(paths.trip(teamSlug, published.slug))
    },
    onDeleteDraft: async () => {
      if (trip) await deleteTrip.mutateAsync({ teamSlug, tripSlug: trip.slug })
    },
    onDeleted: () => {
      invalidateTeamPublications(queryClient, teamSlug)
      void queryClient.invalidateQueries({ queryKey: getGetTeamDashboardQueryKey(teamSlug) })
      notifications.show({ message: i18next.t('trips.notifications.deleted'), color: 'green' })
      guard.release()
      navigate(paths.teamAgenda(teamSlug))
    },
    // Already confirmed in the sheet: the browser must not ask again
    onReload: () => {
      guard.release()
      window.location.reload()
    },
    onDirtyChange: (dirty) => {
      unsaved.current = dirty
    },
    onLeaveQuestions: (questions) => {
      leaveQuestions.current = questions
    },
    onRefused: (error, replay, dismiss) => alignment.offer(error, replay, dismiss),
  }

  const close = () => {
    if (!trip) {
      navigate(paths.team(teamSlug))
      return
    }
    // Saved as it went: the trip's page and the lists read it again
    if (initial.mode === 'draft') refresh(trip.slug)
    navigate(paths.trip(teamSlug, trip.slug))
  }

  const rename = async (slug: string) => {
    if (!trip) return
    const renamed = await changeSlug.mutateAsync({ teamSlug, tripSlug: trip.slug, data: { slug } })
    invalidateTeamPublications(queryClient, teamSlug)
    moveAddress(renamed)
  }

  return (
    <Container size="md" py="xl">
      <Stack gap="xs" mb="xl">
        <Title order={1}>{initial.trip ? t('trips.edit.title') : t('trips.create.title')}</Title>
        <Text c="dimmed">
          {initial.trip
            ? t('trips.edit.subtitle', { teamName: team.name })
            : t('trips.create.subtitle', { teamName: team.name })}
        </Text>
      </Stack>
      <TripSheet
        team={team}
        allowedVisibilities={
          initial.trip && allowedVisibilitiesFor(team, 'trip', initial.trip.permissions)
        }
        teamSlug={teamSlug}
        initialValues={initial.values}
        timezone={initial.trip?.timezone}
        stageTimezones={initial.trip && tripStageTimezones(initial.trip)}
        persistence={persistence}
        onClose={close}
        currentSlug={trip?.slug}
        onSlugChange={trip ? rename : undefined}
        canEditSlug={!!trip}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
