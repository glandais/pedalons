import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import type { IncompatibleRouteDto, RideDto, RideTemplateDto, TeamDetailDto } from '@/api/dto'
import { useEffect, useRef, useState } from 'react'
import {
  useParams,
  Navigate,
  Link,
  useNavigate,
  useLocation,
  useSearchParams,
} from 'react-router-dom'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { IconArrowBackUp } from '@tabler/icons-react'
import { Container, Stack, Group, Title, Text, Button } from '@mantine/core'
import {
  RECENT_RIDES_PAGE_SIZE,
  useCreateRideFormData,
  useRideBaseData,
  useRideCopySource,
} from '@/pages/ride/rideFormData'
import { getGetRideQueryKey, useCreateRide } from '../../api/endpoints/rides/rides'
import {
  getGetTemplateQueryKey,
  useGetTemplate,
} from '../../api/endpoints/ride-templates/ride-templates'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import type { RideRequest } from '@/api/dto'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { RideFormChooser } from '../../components/ride/RideFormChooser'
import type { SheetPersistence } from '../../components/ride/form/rideFormTypes'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'
import { saveSheetRide } from '@/pages/ride/rideSheetSave'
import { useRideSheetFlag } from '@/hooks/useRideSheetFlag'
import { RideBaseScreen } from '../../components/ride/base/RideBaseScreen'
import { paths } from '@/config/paths'
import { nextWeekdayWallTime, instantToWallTime } from '@/utils/wallTime'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'
import { PublicationType } from '@/api/dto'
import {
  blankRideValues,
  createRideSearch,
  nextSameWeekday,
  readCreateRideBase,
  readDateParam,
  rideCopyLeaders,
  rideCopyValues,
  templateForNewRide,
  templateRideValues,
  type CreateRideBase,
} from '@/pages/ride/rideBase'

/**
 * « Créer une sortie »: with no base named in the address, the « Sur quelle base / Quel jour »
 * screen (ledger WEB-252); then the editor, opened on a template (router state or `?template=`,
 * which skip the screen), on a ride to redo (`?from=`) or blank (`?blank=1`), at `?date=`.
 */
export function CreateRidePage() {
  const { t } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { team: teamQuery } = useCreateRideFormData(teamSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery

  const base = readCreateRideBase(location.state, searchParams)
  const [recentPage, setRecentPage] = useState(0)
  const baseData = useRideBaseData(teamSlug, recentPage, base === null)

  useCanonicalPath(team ? paths.rideNew(team.slug) : undefined)

  const listsPending = base === null && (baseData.templates.isLoading || baseData.recent.isLoading)
  if (isLoadingTeam || listsPending) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team) {
    return <Navigate to={paths.teams()} replace />
  }

  if (!team.enableRides || !team.enableRoutes) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  if (!teamAccess(team, isPlatformAdmin).isOrganizer) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  if (base === null) {
    // A failed or refused list counts as empty.
    const templates = baseData.templates.data?.templates ?? []
    const recentRides = (baseData.recent.data?.publications ?? []).filter(
      (p): p is RideDto => p.type === PublicationType.RIDE
    )
    // Nothing to start from: no question to ask.
    if (templates.length === 0 && recentRides.length === 0) {
      return (
        <CreateRideEditor
          team={team}
          teamSlug={teamSlug!}
          base={{ kind: 'blank' }}
          canChangeBase={false}
        />
      )
    }
    const recentTotal = baseData.recent.data?.total ?? 0
    return (
      <RideBaseScreen
        team={team}
        teamSlug={teamSlug!}
        templates={templates}
        recentRides={recentRides}
        recentPage={recentPage}
        recentTotalPages={Math.ceil(recentTotal / RECENT_RIDES_PAGE_SIZE)}
        onRecentPageChange={setRecentPage}
        onContinue={(choice, dateTime) => {
          if (choice.kind === 'template') {
            // The list just read it: the editor finds it in the cache instead of asking again, and
            // a return to this history entry reads the template anew (its number moves).
            queryClient.setQueryData(
              getGetTemplateQueryKey(teamSlug!, choice.template.slug),
              choice.template
            )
          }
          navigate(`${paths.rideNew(teamSlug!)}?${createRideSearch(choice, dateTime)}`)
        }}
        onCancel={() => navigate(paths.team(teamSlug!))}
      />
    )
  }

  // Keyed by the navigation: a base chosen after the first render must remount the form, whose
  // initial values are read once.
  return (
    <CreateRideEditor
      key={location.key}
      team={team}
      teamSlug={teamSlug!}
      base={base}
      date={readDateParam(searchParams)}
    />
  )
}

interface CreateRideEditorProps {
  team: TeamDetailDto
  teamSlug: string
  base: CreateRideBase
  date?: string
  /** False when the screen was skipped for want of anything to start from. */
  canChangeBase?: boolean
}

function CreateRideEditor({
  team,
  teamSlug,
  base,
  date,
  canChangeBase = true,
}: CreateRideEditorProps) {
  const { t } = useTranslation()
  const [sheet, setSheet] = useRideSheetFlag()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const createMutation = useCreateRide()
  // A public ride on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('ride', createMutation.isPending)
  // The sheet creates the draft itself once it holds a name; leaving with what it has not saved asks
  const unsaved = useRef(false)
  const guard = useLeaveGuard(() => unsaved.current)

  /** The draft's own page, opening on what the last save answered. */
  const openCreated = (ride: RideDto) => {
    queryClient.setQueryData(getGetRideQueryKey(teamSlug, ride.slug), ride)
    guard.release()
    navigate(paths.rideEdit(teamSlug, ride.slug), { replace: true })
  }
  const [createdLate, setCreatedLate] = useState<RideDto | null>(null)
  const here = useLocation()
  const creationPath = useRef(here.pathname)
  useEffect(() => {
    if (!createdLate || guard.blocked) return
    setCreatedLate(null)
    // Left meanwhile (the leave was confirmed): nothing to open
    if (here.pathname === creationPath.current) openCreated(createdLate)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the question is answered
  }, [createdLate, guard.blocked])

  // `?template=<slug>` is also the address the mobile app's own editor reads
  // (`rideNewLocation`, docs/LEDGER_*.md MOB-80).
  const urlTemplateSlug = base.kind === 'template' ? base.slug : null
  const urlTemplate = useGetTemplate(teamSlug, urlTemplateSlug ?? '', {
    query: { enabled: !!urlTemplateSlug, retry: false },
  })
  const copy = useRideCopySource(teamSlug, base.kind === 'ride' ? base.slug : undefined)

  // An empty form the base then fills would race the first keystrokes: wait for it. A template or
  // a ride that cannot be read (deleted, renamed) leaves the plain form.
  if (
    (!!urlTemplateSlug && urlTemplate.isLoading) ||
    (base.kind === 'ride' &&
      (copy.ride.isLoading || (!!copy.ride.data?.templateId && copy.templates.isLoading)))
  ) {
    return <LoadingPage message={t('loading')} />
  }

  // Next Sunday at 08:00, a wall time of the team's zone: the SSR server and the browser compute the
  // same string, so the form hydrates without remounting (docs/LEDGER_*.md API-60).
  const sunday = nextWeekdayWallTime(7, 8, team.timezone)

  const template: RideTemplateDto | undefined =
    base.kind === 'stateTemplate' ? base.template : urlTemplate.data
  const ride = base.kind === 'ride' ? copy.ride.data : undefined

  let initialValues: RideRequest
  let templateId: string | undefined
  let timezone: string | undefined
  let initialLeaders: ReturnType<typeof rideCopyLeaders> | undefined
  if (template && (base.kind === 'stateTemplate' || base.kind === 'template')) {
    initialValues = templateRideValues(templateForNewRide(template), date ?? sunday)
    templateId = template.id
  } else if (ride) {
    const source = copy.templates.data?.templates.find((x) => x.id === ride.templateId)
    initialValues = rideCopyValues(
      ride,
      source,
      date ?? nextSameWeekday(instantToWallTime(ride.dateTime, ride.timezone), ride.timezone)
    )
    // Even when the template is no longer found, the backend counts the ride for it.
    templateId = ride.templateId
    timezone = ride.timezone
    initialLeaders = rideCopyLeaders(ride)
  } else {
    initialValues = blankRideValues(
      team,
      date ?? sunday,
      t('rides.create.form.groups.defaultName', { number: 1 })
    )
  }

  /** The base's template, whose number the ride's creation raises, then read again. */
  const refreshTemplates = () => {
    if (!templateId) return
    const templatesKey = `/api/teams/${teamSlug}/ride-templates`
    void queryClient.invalidateQueries({
      predicate: ({ queryKey }) =>
        typeof queryKey[0] === 'string' && queryKey[0].startsWith(templatesKey),
    })
  }

  // The sheet (docs/LEDGER_*.md WEB-253): a draft created at the first name and saved as it goes,
  // then the address is the ride's own. The lists are read again at the creation and at the
  // publication only, not at every save.
  const persistence: SheetPersistence = {
    mode: 'draft',
    save: (request, ctx) =>
      saveSheetRide(teamSlug, ctx.slug ? request : { ...request, templateId }, ctx),
    onSaved: (_ride, _sent, aligned) =>
      aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug, route.slug)),
    onCreated: (ride) => {
      invalidateTeamPublications(queryClient, teamSlug)
      refreshTemplates()
      // A question about leaving is open: the address changes once it is answered, if it stays
      if (guard.blocked) setCreatedLate(ride)
      else openCreated(ride)
    },
    onPublished: (ride) => {
      invalidateTeamPublications(queryClient, teamSlug)
      refreshTemplates()
      notifications.show({ message: i18next.t('rides.notifications.published'), color: 'green' })
      guard.release()
      navigate(paths.ride(teamSlug, ride.slug))
    },
    onDeleteDraft: () => undefined,
    onReload: () => window.location.reload(),
    onDirtyChange: (dirty) => {
      unsaved.current = dirty
    },
    onRefused: (error, replay, dismiss) => alignment.offer(error, replay, dismiss),
  }

  const save = (data: RideRequest, aligned?: IncompatibleRouteDto[]) => {
    const filteredGroups = data.groups.filter((g) => g.name.trim())
    createMutation.mutate(
      {
        teamSlug,
        data: {
          ...data,
          groups: filteredGroups,
          // Raises the template's number, if it has one, for the next ride (ledger API-108).
          templateId,
          alignVisibility: aligned ? true : undefined,
        },
      },
      {
        onError: (error) => alignment.offer(error, (routes) => save(data, routes)),
        onSuccess: (created) => {
          invalidateTeamPublications(queryClient, teamSlug)
          if (templateId) {
            // The backend raised the template's number: the screen and the next copy read it anew.
            const templatesKey = `/api/teams/${teamSlug}/ride-templates`
            void queryClient.invalidateQueries({
              predicate: ({ queryKey }) =>
                typeof queryKey[0] === 'string' && queryKey[0].startsWith(templatesKey),
            })
          }
          aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug, route.slug))
          notifications.show({ message: i18next.t('rides.notifications.created'), color: 'green' })
          navigate(paths.ride(teamSlug, created.slug))
        },
      }
    )
  }

  return (
    <Container size={sheet ? 'md' : 'sm'} py="xl">
      <Stack>
        <Group justify="space-between" align="center">
          <Title order={1}>{t('rides.create.title')}</Title>
          {canChangeBase && (
            <Button
              variant="light"
              component={Link}
              to={paths.rideNew(teamSlug)}
              leftSection={<IconArrowBackUp size={16} />}
            >
              {t('rides.create.changeBase')}
            </Button>
          )}
        </Group>
        <Text c="dimmed">{t('rides.create.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <RideFormChooser
        sheet={sheet}
        onSwitch={setSheet}
        team={team}
        teamSlug={teamSlug}
        initialValues={initialValues}
        timezone={timezone}
        initialLeaders={initialLeaders}
        persistence={persistence}
        onSubmit={(data) => save(data)}
        onCancel={() => navigate(paths.team(teamSlug))}
        isPending={createMutation.isPending}
        submitButtonText={t('rides.create.button')}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
