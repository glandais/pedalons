import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import type { RideDto, RideTemplateDto, TeamDetailDto } from '@/api/dto'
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
import { Alert, Container, Stack, Group, Title, Text, Button } from '@mantine/core'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { rideBaseFiltersAlias, rideBaseFiltersSchema } from '@/hooks/filters/rideBaseFilters'
import {
  RECENT_RIDES_PAGE_SIZE,
  useCreateRideFormData,
  useRideBaseData,
  useRideCopyKeep,
  useRideCopySource,
  useTemplateLastRides,
} from '@/pages/ride/rideFormData'
import {
  getGetRideQueryKey,
  useChangeRideSlug,
  useDeleteRide,
  useGetRide,
} from '../../api/endpoints/rides/rides'
import {
  getGetTemplateQueryKey,
  useGetTemplate,
} from '../../api/endpoints/ride-templates/ride-templates'
import { refreshRideTemplates } from '@/lib/rideTemplateCache'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { getGetTeamDashboardQueryKey } from '../../api/endpoints/teams/teams'
import type { RideRequest } from '@/api/dto'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { LazyRideSheet } from '../../components/ride/sheet/LazyRideSheet'
import type { SheetPersistence } from '../../components/ride/form/rideFormTypes'
import { useLeaveGuard, type LeaveQuestions } from '@/hooks/useLeaveGuard'
import { saveSheetRide } from '@/pages/ride/rideSheetSave'
import { RideBaseScreen } from '../../components/ride/base/RideBaseScreen'
import { paths } from '@/config/paths'
import { nextWeekdayWallTime, instantToWallTime } from '@/utils/wallTime'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'
import { withScrollToTop } from '@/lib/reveal'
import { PublicationType, Status } from '@/api/dto'
import {
  blankRideValues,
  changeBaseSearch,
  createRideSearch,
  defaultDayFor,
  ensureGroup,
  nextSameWeekday,
  readCreateRideBase,
  readDateParam,
  rideCopyLeaders,
  rideCopyValues,
  templateForNewRide,
  templateLeaders,
  templateLosses,
  templateRideValues,
  type CreateRideBase,
} from '@/pages/ride/rideBase'

/**
 * « Créer une sortie »: with no base named in the address, the « Sur quelle base / Quel jour »
 * screen (ledger WEB-252); then the editor, opened on a template (router state or `?template=`,
 * which skip the screen), on a ride to redo (`?from=`) or blank (`?blank=1`), at `?date=`.
 */
export interface CreateRidePageProps {
  /**
   * Set by `RideFormPage` once this page created the draft and the address moved to the draft's own:
   * the sheet stays mounted under both addresses (docs/LEDGER_*.md WEB-266).
   */
  ownedSlug?: string
  /** The key of the editor: the same from the draft's creation on, new at every other arrival. */
  editorKey?: string
  /** The address of the draft this page holds changed (created, renamed); none: it is let go. */
  onAddress?: (slug: string | undefined, editorKey: string) => void
}

export function CreateRidePage({ ownedSlug, editorKey, onAddress }: CreateRidePageProps = {}) {
  const { t } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { team: teamQuery } = useCreateRideFormData(teamSlug)
  const { data: team, isLoading: isLoadingTeam } = teamQuery

  const { rideSlug } = useParams<{ rideSlug?: string }>()
  const owned = !!ownedSlug && rideSlug === ownedSlug
  const urlBase = readCreateRideBase(location.state, searchParams)
  // The draft's own address carries no base: the one the draft was made from stays
  const kept = useRef<{ base: CreateRideBase; date?: string }>(undefined)
  if (urlBase) kept.current = { base: urlBase, date: readDateParam(searchParams) }
  const base = urlBase ?? (owned ? (kept.current?.base ?? { kind: 'blank' }) : null)
  const date = urlBase ? readDateParam(searchParams) : owned ? kept.current?.date : undefined
  const key = editorKey ?? location.key
  // The base picked and the page of the recent rides are part of the address (WEB-270). The
  // editor's carries the page too, for « Changer de base » to give it back.
  const { filters: baseFilters, setFilters: setBaseFilters } = useUrlFilters({
    schema: rideBaseFiltersSchema,
    alias: rideBaseFiltersAlias,
  })
  const recentPage = baseFilters.page
  const baseData = useRideBaseData(teamSlug, recentPage, base === null)

  useCanonicalPath(team && !owned ? paths.rideNew(team.slug) : undefined)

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
          key={key}
          editorKey={key}
          onAddress={onAddress}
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
        onRecentPageChange={(page, kept) =>
          setBaseFilters({ page, base: kept ?? baseFilters.base })
        }
        base={baseFilters.base}
        // The page with it: a write that does not name it goes back to the first
        onBaseChange={(next) => setBaseFilters({ base: next, page: recentPage })}
        onContinue={(choice, dateTime) => {
          if (choice.kind === 'template') {
            // The list just read it: the editor finds it in the cache instead of asking again, and
            // a return to this history entry reads the template anew (its number moves).
            queryClient.setQueryData(
              getGetTemplateQueryKey(teamSlug!, choice.template.slug),
              choice.template
            )
          }
          navigate(
            `${paths.rideNew(teamSlug!)}?${createRideSearch(choice, dateTime, recentPage)}`,
            {
              state: withScrollToTop(),
            }
          )
        }}
        onCancel={() => navigate(paths.team(teamSlug!))}
      />
    )
  }

  // Keyed by the navigation: a base chosen after the first render must remount the form, whose
  // initial values are read once.
  return (
    <CreateRideEditor
      key={key}
      editorKey={key}
      onAddress={onAddress}
      team={team}
      teamSlug={teamSlug!}
      base={base}
      date={date}
      recentPage={recentPage}
    />
  )
}

interface CreateRideEditorProps {
  team: TeamDetailDto
  teamSlug: string
  base: CreateRideBase
  date?: string
  /** The page of the recent rides the base was picked on. */
  recentPage?: number
  /** False when the screen was skipped for want of anything to start from. */
  canChangeBase?: boolean
  editorKey: string
  onAddress?: (slug: string | undefined, editorKey: string) => void
}

function CreateRideEditor({
  team,
  teamSlug,
  base,
  date,
  recentPage = 0,
  canChangeBase = true,
  editorKey,
  onAddress,
}: CreateRideEditorProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // A public ride on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('ride')
  // The sheet creates the draft itself once it holds a name; leaving with what it has not saved asks
  const unsaved = useRef(false)
  // The sheet's « Garder ce parcours ? » for the routes made before the draft exists (WEB-260)
  const leaveQuestions = useRef<LeaveQuestions | null>(null)
  const guard = useLeaveGuard(() => unsaved.current, {
    beforeLeave: {
      pending: () => leaveQuestions.current?.pending() ?? false,
      run: () => leaveQuestions.current?.run() ?? Promise.resolve(),
    },
  })

  // The draft once created: the sheet stays where it is and the address becomes the draft's own
  // (docs/LEDGER_*.md WEB-266), so nothing open in it is lost to a new page
  const [draft, setDraft] = useState<RideDto | null>(null)
  const changeSlugMutation = useChangeRideSlug()
  const deleteMutation = useDeleteRide()
  const live = useGetRide(teamSlug, draft?.slug ?? '', { query: { enabled: !!draft } })
  const heldRide = live.data ?? draft

  /** The draft's own address, with the ride the last save answered. */
  const moveAddress = (ride: RideDto) => {
    queryClient.setQueryData(getGetRideQueryKey(teamSlug, ride.slug), ride)
    setDraft(ride)
    onAddress?.(ride.slug, editorKey)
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
    if (here.pathname === creationPath.current) moveAddress(createdLate)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the question is answered
  }, [createdLate, guard.blocked])

  // `?template=<slug>` is also the address the mobile app's own editor reads
  // (`rideNewLocation`, docs/LEDGER_*.md MOB-80).
  const urlTemplateSlug = base.kind === 'template' ? base.slug : null
  const urlTemplate = useGetTemplate(teamSlug, urlTemplateSlug ?? '', {
    query: { enabled: !!urlTemplateSlug, retry: false },
  })
  const copy = useRideCopySource(teamSlug, base.kind === 'ride' ? base.slug : undefined)
  // The routes and captains of the ride to redo that still exist (WEB-271)
  const copyKeep = useRideCopyKeep(teamSlug, base.kind === 'ride' ? copy.ride.data : undefined)

  const template: RideTemplateDto | undefined =
    base.kind === 'stateTemplate' ? base.template : urlTemplate.data
  // Without a date, a template's ride falls on the day and hour of its last one (WEB-408)
  const lastRides = useTemplateLastRides(teamSlug, date ? undefined : template?.name)

  // An empty form the base then fills would race the first keystrokes: wait for it. A template or
  // a ride that cannot be read (deleted, renamed) leaves the plain form.
  if (
    (!!urlTemplateSlug && urlTemplate.isLoading) ||
    lastRides.loading ||
    (base.kind === 'ride' &&
      (copy.ride.isLoading ||
        (!!copy.ride.data?.templateId && copy.templates.isLoading) ||
        copyKeep.loading))
  ) {
    return <LoadingPage message={t('loading')} />
  }

  // Next Sunday at 08:00, a wall time of the team's zone: the SSR server and the browser compute the
  // same string, so the form hydrates without remounting (docs/LEDGER_*.md API-60).
  const sunday = nextWeekdayWallTime(7, 8, team.timezone)

  const ride = base.kind === 'ride' ? copy.ride.data : undefined

  let initialValues: RideRequest
  let templateId: string | undefined
  let timezone: string | undefined
  let initialLeaders: ReturnType<typeof rideCopyLeaders> | undefined
  const groupName = t('rides.create.form.groups.defaultName', { number: 1 })
  if (template && (base.kind === 'stateTemplate' || base.kind === 'template')) {
    initialValues = ensureGroup(
      templateRideValues(
        templateForNewRide(template),
        date ?? defaultDayFor({ kind: 'template', template }, lastRides.rides, team).dateTime
      ),
      groupName
    )
    // The sheet creates a draft at the first name: the template's own « published » must not
    // publish the ride before « Publier »
    initialValues = { ...initialValues, status: Status.DRAFT }
    templateId = template.id
    initialLeaders = templateLeaders(template)
  } else if (ride) {
    const source = copy.templates.data?.templates.find((x) => x.id === ride.templateId)
    initialValues = ensureGroup(
      rideCopyValues(
        ride,
        source,
        date ?? nextSameWeekday(instantToWallTime(ride.dateTime, ride.timezone), ride.timezone),
        copyKeep.keep
      ),
      groupName
    )
    // Only a template found in the list renamed the copy (« Nom #n »): one beyond the first 50, or a
    // list in error, leaves the old name, so the copy is not attached either, or the counter would
    // be raised for a ride that does not carry its number (WEB-269)
    templateId = source?.id
    timezone = ride.timezone
    initialLeaders = rideCopyLeaders(ride, copyKeep.keep)
  } else {
    initialValues = blankRideValues(team, date ?? sunday, groupName)
  }

  // What the base's template keeps and the new ride does not get
  const lost =
    template && (base.kind === 'stateTemplate' || base.kind === 'template')
      ? templateLosses(template)
      : undefined

  /** The base's template, whose number the ride's creation raises, then read again. */
  const refreshTemplates = () => {
    if (templateId) refreshRideTemplates(queryClient, teamSlug)
  }

  // The sheet (docs/LEDGER_*.md WEB-253): a draft created at the first name and saved as it goes,
  // then the address is the ride's own. The lists are read again at the creation and at the
  // publication only, not at every save.
  const persistence: SheetPersistence = {
    mode: 'draft',
    ride: heldRide
      ? {
          id: heldRide.id,
          slug: heldRide.slug,
          version: heldRide.version,
          status: heldRide.status,
        }
      : undefined,
    save: (request, ctx) =>
      saveSheetRide(teamSlug, ctx.slug ? request : { ...request, templateId }, ctx),
    onSaved: (_ride, _sent, aligned) =>
      aligned?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug, route.slug)),
    onCreated: (ride) => {
      invalidateTeamPublications(queryClient, teamSlug)
      refreshTemplates()
      // A question about leaving is open: the address changes once it is answered, if it stays
      if (guard.blocked) setCreatedLate(ride)
      else moveAddress(ride)
    },
    onPublished: (ride) => {
      // The ride's page reads the published ride, not the draft the creation left in the cache
      queryClient.setQueryData(getGetRideQueryKey(teamSlug, ride.slug), ride)
      void queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(teamSlug, ride.slug) })
      invalidateTeamPublications(queryClient, teamSlug)
      refreshTemplates()
      notifications.show({ message: i18next.t('rides.notifications.published'), color: 'green' })
      guard.release()
      navigate(paths.ride(teamSlug, ride.slug))
    },
    onDeleteDraft: async () => {
      if (heldRide) {
        await deleteMutation.mutateAsync({ teamSlug, rideSlug: heldRide.slug })
      }
    },
    onDeleted: () => {
      invalidateTeamPublications(queryClient, teamSlug)
      void queryClient.invalidateQueries({ queryKey: getGetTeamDashboardQueryKey(teamSlug) })
      notifications.show({ message: i18next.t('rides.notifications.deleted'), color: 'green' })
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

  const handleSlugChange = async (newSlug: string) => {
    if (!heldRide) return
    await changeSlugMutation.mutateAsync(
      { teamSlug, rideSlug: heldRide.slug, data: { slug: newSlug } },
      {
        onSuccess: (updated) => {
          invalidateTeamPublications(queryClient, teamSlug)
          // The form stays: this is not leaving the page
          moveAddress(updated)
        },
      }
    )
  }

  return (
    <Container size="md" py="xl">
      <Stack>
        <Group justify="space-between" align="center">
          <Title order={1}>{t('rides.create.title')}</Title>
          {canChangeBase && !heldRide && (
            <Button
              variant="light"
              component={Link}
              to={`${paths.rideNew(teamSlug)}?${changeBaseSearch(base, recentPage)}`}
              state={withScrollToTop()}
              leftSection={<IconArrowBackUp size={16} />}
            >
              {t('rides.create.changeBase')}
            </Button>
          )}
        </Group>
        <Text c="dimmed">{t('rides.create.subtitle', { teamName: team.name })}</Text>
        {copyKeep.losses && (copyKeep.losses.routes > 0 || copyKeep.losses.leaders > 0) && (
          <Alert color="yellow" data-testid="ride-copy-losses">
            {[
              copyKeep.losses.routes > 0
                ? t('rides.create.copyLosses.routes', { count: copyKeep.losses.routes })
                : null,
              copyKeep.losses.leaders > 0
                ? t('rides.create.copyLosses.leaders', { count: copyKeep.losses.leaders })
                : null,
            ]
              .filter(Boolean)
              .join(' ')}
          </Alert>
        )}
        {lost && (lost.routes > 0 || lost.leaders > 0) && (
          <Alert color="yellow" data-testid="ride-template-losses">
            {[
              lost.routes > 0
                ? t('rides.create.templateLosses.routes', { count: lost.routes })
                : null,
              lost.leaders > 0
                ? t('rides.create.templateLosses.leaders', { count: lost.leaders })
                : null,
            ]
              .filter(Boolean)
              .join(' ')}
          </Alert>
        )}
      </Stack>

      <LazyRideSheet
        team={team}
        teamSlug={teamSlug}
        currentSlug={heldRide?.slug}
        onSlugChange={heldRide ? handleSlugChange : undefined}
        canEditSlug={!!heldRide}
        initialValues={initialValues}
        timezone={timezone}
        initialLeaders={initialLeaders}
        persistence={persistence}
        onCancel={() => navigate(paths.team(teamSlug))}
      />
      {alignment.dialog}
      {guard.dialog}
    </Container>
  )
}
