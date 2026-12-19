import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm } from '@mantine/form'
import { Box, Button, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { Status, Visibility } from '@/api/dto'
import type {
  PlaceDetailDto,
  RouteDetailDto,
  RouteDto,
  TeamDetailDto,
  TripDto,
  TripRequest,
} from '@/api/dto'
import type { LeaveQuestions } from '@/hooks/useLeaveGuard'
import { CreateTripBody } from '@/api/zod/trips/trips.zod'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { TagPicker } from '@/components/tag'
import { VisibilitySelector } from '@/components/visibility/VisibilitySelector'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { paths } from '@/config/paths'
import { defaultMedia } from '@/lib/apiUtils'
import { zodFormValidator } from '@/lib/formUtils'
import { formatDayMonth } from '@/utils/dateFormat'
import { addDaysToWallTime, wallTimeToInstant } from '@/utils/wallTime'
import { MediaEditor } from '../../common/MediaEditor'
import { SlugEditor } from '../../common/SlugEditor'
import { focusSoon } from '../../ride/sheet/focusSoon'
import { sheetRouteName, sheetRouteVisibility } from '../../ride/sheet/sheetRoutes'
import { useSheetRouteRelease } from '../../ride/sheet/useSheetRouteRelease'
import { useRouteCreation } from '../../route/choice/useRouteCreation'
import { CreateRouteModal } from '../../route/CreateRouteModal'
import { RoutePickerModal } from '../../route/RoutePickerModal'
import { RoutePreview } from '../../route/RoutePreview'
import { RouteQuickActions } from '../../route/RouteQuickActions'
import { stageElementId, stageTransfers, tripSignature } from './stageLinks'
import { DepartureNotice } from './TripDateNotices'
import { StageLink, TripStageBlock } from './TripStageBlock'
import { TripSheetFooter } from './TripSheetFooter'
import { stageKeyOf, type TripRoutes } from './useStageRoutes'
import { useTripDates } from './useTripDates'
import { useTripSheetDerived } from './useTripSheetDerived'

export interface TripSheetProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: TripRequest
  /** The trip, once it exists: the routes whose `createdForTripId` is this id were made for it. */
  tripId?: string
  /**
   * Saves the trip as given, its status included: « Enregistrer le brouillon » or « Publier ».
   * Resolves with the saved trip, undefined when it was refused (and said so).
   */
  onSave: (data: TripRequest) => Promise<TripDto | undefined>
  /** Saved, and the questions about the routes it let go answered: the page may leave. */
  onSaved: (trip: TripDto) => void
  onClose: () => void
  /** Told whenever the form starts or stops holding unsaved work, for the page's leave guard. */
  onDirtyChange?: (dirty: boolean) => void
  /** What to ask when leaving without saving: « Garder ce parcours ? » for the routes just made. */
  onLeaveQuestions?: (questions: LeaveQuestions) => void
  currentSlug?: string
  onSlugChange?: (newSlug: string) => Promise<void>
  canEditSlug?: boolean
  /**
   * The zone the API gave the trip being edited (`TripDto.timezone`), which its wall times were
   * converted in; absent on creation.
   */
  timezone?: string
  /** Each edited stage's zone (`TripStageDto.timezone`), keyed by stage id. */
  stageTimezones?: Record<string, string>
}

/**
 * « La feuille de voyage »: the trip form on one page without tabs — when, the stages with their
 * route beside them, the announcement (docs/LEDGER_*.md WEB-360, plan
 * `docs/plans/2026-12-19-feuille-de-voyage.md` §4). A stage is one day and one route: nothing here
 * shares a block between several, as the ride sheet's groups do.
 *
 * The status is not a field: the foot publishes or keeps a draft, cancelling is in the trip page's
 * menu.
 */
export function TripSheet({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues: given,
  tripId,
  onSave,
  onSaved,
  onClose,
  onDirtyChange,
  onLeaveQuestions,
  currentSlug,
  onSlugChange,
  canEditSlug = false,
  timezone,
  stageTimezones,
}: TripSheetProps) {
  const { t, i18n } = useTranslation()
  // The form's own starting point, whatever the page re-renders with (a refetch on focus)
  const [initialValues] = useState(given)
  const zoneRef = useRef(timezone ?? team.timezone)

  const tripSchema = useMemo(
    () =>
      CreateTripBody.refine(
        (data) => {
          if (data.status === Status.DRAFT && data.publishAt) {
            // A wall time of the trip's zone, not the browser's (docs/LEDGER_*.md API-60).
            return wallTimeToInstant(data.publishAt, zoneRef.current) > new Date()
          }
          return true
        },
        { message: t('form.publishAt.futureRequired'), path: ['publishAt'] }
      ),
    [t]
  )
  const form = useForm<TripRequest>({
    validate: zodFormValidator<TripRequest>(tripSchema),
    initialValues,
    validateInputOnChange: true,
  })
  const { stages, routeSlug, status } = form.values

  const derived = useTripSheetDerived({
    form,
    team,
    teamSlug,
    initialValues,
    timezone,
    stageTimezones,
    zoneRef,
  })
  const { stageZones, tripZone, placeOf } = derived
  const routeOf = (slug: string | undefined) =>
    slug ? derived.stageRoutesBySlug.get(slug) : undefined
  const dates = useTripDates({ form, stageZones, tripZone, recorded: !!timezone })
  const transfers = stageTransfers(stages, placeOf, routeOf)

  // --- Unsaved work, for the foot and the page's guard
  const [savedSignature] = useState(() => tripSignature(initialValues))
  const dirty = tripSignature(form.values) !== savedSignature
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // --- The stages, by a key that follows each one when it moves
  const [openStage, setOpenStage] = useState<string | null>(null)
  const label = (index: number) =>
    stages[index]?.name.trim() || t('trips.create.form.stages.defaultName', { number: index + 1 })

  const addStage = () => {
    const previous = stages[stages.length - 1]
    const key = dates.addStage({
      name: t('trips.create.form.stages.defaultName', { number: stages.length + 1 }),
      // J+1 at the same wall time as the previous stage — calendar arithmetic on the string, so that
      // neither a daylight-saving change nor the browser's zone moves it (docs/LEDGER_*.md API-60,
      // WEB-71). The first stage starts with the trip.
      dateTime: previous ? addDaysToWallTime(previous.dateTime, 1) : dates.departure,
      // One leaves from where the day before ended; the notice says it when changed (plan §4.3)
      startPlaceId: previous?.endPlaceId,
      media: defaultMedia(),
    })
    setOpenStage(key)
    focusSoon(stageElementId(key, 'name'), [stageElementId(key, 'block')])
  }

  const removeStage = (index: number) => {
    const key = dates.keys[index]
    const neighbour = dates.keys[index + 1] ?? dates.keys[index - 1]
    dates.removeStage(index)
    if (openStage === key) setOpenStage(null)
    focusSoon(neighbour ? stageElementId(neighbour, 'edit') : 'trip-add-stage')
  }

  const moveStage = (index: number, direction: 'up' | 'down') => {
    const to = direction === 'up' ? index - 1 : index + 1
    const key = dates.keys[index]
    if (to < 0 || to >= stages.length || !key) return
    dates.moveStage(index, to)
    // Back on the arrow just pressed, or the other one once the stage has reached an end
    const atEnd = direction === 'up' ? to === 0 : to === stages.length - 1
    const arrow = atEnd ? (direction === 'up' ? 'down' : 'up') : direction
    focusSoon(stageElementId(key, arrow), [stageElementId(key, 'block')])
  }

  // --- The routes: each stage has the panel, what was made here is the sheet's
  // The bulk rows seen while the sheet is open: a route that leaves the stages leaves the bulk's key
  const seen = useRef(new Map<string, RouteDetailDto>())
  derived.stageRoutesBySlug.forEach((route, slug) => seen.current.set(slug, route))
  const known = (slug: string) => routeOf(slug) ?? seen.current.get(slug)
  // Read when a creation lands, which may be after the stages moved
  const keysNow = useRef(dates.keys)
  keysNow.current = dates.keys
  const positionOf = (key: string) => keysNow.current.indexOf(key)
  const setStageRoute = (key: string, slug: string | undefined) => {
    const position = positionOf(key)
    if (position >= 0) form.setFieldValue(`stages.${position}.routeSlug`, slug)
  }
  const slotLabel = (slot: number) => label(positionOf(stageKeyOf(slot)))
  const creation = useRouteCreation({
    team,
    host: 'stage',
    slots: {
      slugAt: (slot) => {
        const position = positionOf(stageKeyOf(slot))
        return position < 0 ? null : form.getValues().stages[position]?.routeSlug
      },
      setSlug: (slot, slug) => setStageRoute(stageKeyOf(slot), slug),
      label: slotLabel,
      practiceOf: () => undefined,
      nameFor: (aim) => {
        const position = positionOf(stageKeyOf(aim.indices[0]!))
        const zone = stageZones[position] ?? tripZone
        const day = form.getValues().stages[position]?.dateTime ?? dates.departure
        return sheetRouteName({
          host: 'stage',
          rideName: form.getValues().name,
          groupNames: aim.indices.map(slotLabel),
          dateLabel: formatDayMonth(wallTimeToInstant(day, zone), i18n.language, zone),
          language: i18n.language,
          t,
        })
      },
      visibility: () =>
        sheetRouteVisibility(
          form.getValues().visibility,
          team.allowedContentVisibilities.route,
          team.defaultContentVisibility
        ),
    },
    isMarked: (slug) => tripId !== undefined && known(slug)?.createdForTripId === tripId,
    known,
  })
  const release = useSheetRouteRelease({
    teamSlug,
    groupSlugs: [...stages.map((stage) => stage.routeSlug), routeSlug],
    currentRideSlug: currentSlug,
    creation,
    host: 'stage',
  })
  const longestM = Math.max(0, ...stages.map((s) => routeOf(s.routeSlug)?.distance ?? 0))
  const tripRoutes: TripRoutes = {
    creation,
    usedElsewhere: release.usedElsewhere,
    routeOf,
    placeOf,
    setStageRoute,
    places: stages
      .flatMap((stage) => [placeOf(stage.startPlaceId), placeOf(stage.endPlaceId)])
      .filter((place): place is PlaceDetailDto => !!place),
    longestKm: longestM > 0 ? longestM / 1000 : undefined,
  }

  // The trip's overall route: any of the team's, from a list of its own
  const [choosing, setChoosing] = useState<'pick' | 'create' | null>(null)
  const setOverallRoute = (route: RouteDto | null) => {
    form.setFieldValue('routeSlug', route?.slug)
    setChoosing(null)
  }

  // Leaving without saving: the routes made here and never sent would stay in the library unasked
  const leaving = useRef({ creation, release, stages })
  leaving.current = { creation, release, stages }
  useEffect(() => {
    const unsent = () => {
      const here = leaving.current
      return here.creation
        .unsentFor(here.stages)
        .filter((slug) => here.creation.isCreatedHere(slug) && here.creation.canDelete(slug))
    }
    onLeaveQuestions?.({
      pending: () => leaving.current.release.waiting() || unsent().length > 0,
      run: () => leaving.current.release.askAbout(unsent()),
    })
  }, [onLeaveQuestions])

  // --- The foot
  const issues = useMemo(() => {
    const result = tripSchema.safeParse(form.values)
    return result.success ? [] : result.error.issues
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the zone is read through its ref
  }, [tripSchema, form.values, tripZone])
  const invalidStages = new Set(
    issues.filter((issue) => issue.path[0] === 'stages').map((issue) => Number(issue.path[1]))
  )
  const [saving, setSaving] = useState(false)
  const save = async (as: Status) => {
    const values = form.getValues()
    // The routes made here go with the save: the server marks them as made for this trip
    const made = creation.unsentFor([...values.stages, values])
    setSaving(true)
    try {
      const trip = await onSave({
        ...values,
        status: as,
        dateTime: dates.savedDeparture,
        createdRouteSlugs: made.length > 0 ? made : undefined,
      })
      if (!trip) return
      creation.settle(made)
      // The removal of a route is saved: only now may « Le supprimer » delete it. The page leaves
      // with the save, and would take the questions with it.
      await release.confirmSaved([...trip.stages.map((stage) => stage.route?.slug), trip.routeSlug])
      await release.whenAnswered()
      onSaved(trip)
    } finally {
      setSaving(false)
    }
  }

  return (
    // Saved by the foot's buttons, which say what they do: Enter in a field only shows what is missing
    <form onSubmit={form.onSubmit(() => {})}>
      <Stack gap="xl">
        {/* What is typed while a save is under way would be lost with the page: the fields wait */}
        <Box
          component="fieldset"
          disabled={saving}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <Stack gap="xl">
            <Box component="section">
              <Title order={2} size="h3" mb="sm">
                {t('trips.sheet.when.title')}
              </Title>
              <Stack>
                <TextInput
                  label={
                    <>
                      {t('trips.create.form.title.label')}{' '}
                      <Text span c="red">
                        *
                      </Text>
                    </>
                  }
                  placeholder={t('trips.create.form.title.placeholder')}
                  {...form.getInputProps('name')}
                />
                {currentSlug && onSlugChange && (
                  <SlugEditor
                    currentSlug={currentSlug}
                    baseUrl={paths.trip(teamSlug, '')}
                    onSlugChange={onSlugChange}
                    disabled={!canEditSlug}
                  />
                )}
                <Stack gap={4}>
                  <WallDateTimePicker
                    label={
                      <>
                        {t('trips.create.form.departure.label')}{' '}
                        <Text span c="red">
                          *
                        </Text>
                      </>
                    }
                    description={
                      stages.length > 0 ? t('trips.create.form.departure.hint') : undefined
                    }
                    value={dates.departure}
                    onChange={(wall) => {
                      if (wall) dates.changeDeparture(wall)
                    }}
                    zone={tripZone}
                    error={form.errors.dateTime}
                    maw={{ sm: 400 }}
                  />
                  <DepartureNotice
                    stageCount={stages.length}
                    shiftedDays={dates.shiftedDays}
                    onUndo={dates.undoShift}
                    stagesDeparture={dates.stagesDeparture}
                    onLeaveWithStages={dates.leaveWithStages}
                    zone={tripZone}
                  />
                </Stack>
                {routeSlug ? (
                  <Stack gap="xs">
                    <Group justify="space-between">
                      <Text size="sm" fw={500}>
                        {t('trips.create.form.route.label')}
                      </Text>
                      <Button variant="subtle" size="xs" onClick={() => setChoosing('pick')}>
                        {t('routes.form.changeRoute')}
                      </Button>
                    </Group>
                    <RoutePreview
                      routeSlug={routeSlug}
                      teamSlug={teamSlug}
                      actions={
                        <RouteQuickActions
                          teamSlug={teamSlug}
                          routeSlug={routeSlug}
                          canEdit={false}
                          onEdit={() => {}}
                          onRemove={() => setOverallRoute(null)}
                          removeLabel={t('rides.routeActions.remove')}
                          testId="trip-route"
                        />
                      }
                    />
                    <Text size="xs" c="dimmed">
                      {t('trips.create.form.route.hint')}
                    </Text>
                  </Stack>
                ) : (
                  <div>
                    <Button
                      variant="subtle"
                      size="xs"
                      mih={{ base: 44, sm: 0 }}
                      leftSection={<IconPlus size={14} />}
                      data-testid="trip-add-route"
                      onClick={() => setChoosing('pick')}
                    >
                      {t('trips.sheet.overallRoute.add')}
                    </Button>
                  </div>
                )}
              </Stack>
            </Box>

            <Box component="section">
              <Title order={2} size="h3" mb="sm">
                {t('trips.sheet.stages.title')}
              </Title>
              <Stack gap="md">
                {stages.map((stage, index) => {
                  const key = dates.keys[index]!
                  return (
                    <Stack key={key} gap="md">
                      <StageLink
                        index={index}
                        finding={dates.findings[index]}
                        transferM={transfers[index]}
                        onSort={dates.sortStages}
                      />
                      <TripStageBlock
                        stageKey={key}
                        index={index}
                        total={stages.length}
                        stage={stage}
                        zone={stageZones[index] ?? tripZone}
                        label={label(index)}
                        invalid={invalidStages.has(index)}
                        form={form}
                        isRouteLoading={derived.isStageRouteLoading}
                        open={openStage === key}
                        onToggle={() => setOpenStage(openStage === key ? null : key)}
                        onDateChange={(wall) => dates.changeStageDate(index, wall)}
                        onMove={(direction) => moveStage(index, direction)}
                        onRemove={() => removeStage(index)}
                        team={team}
                        previous={stages[index - 1]}
                        tripRoutes={tripRoutes}
                      />
                    </Stack>
                  )
                })}
                <Paper withBorder={stages.length === 0} p={stages.length === 0 ? 'md' : 0}>
                  {stages.length === 0 && (
                    <Text mb="sm" data-testid="trip-no-stage">
                      {t('trips.sheet.stages.none')}
                    </Text>
                  )}
                  <Group gap="md">
                    <Button
                      id="trip-add-stage"
                      variant="default"
                      leftSection={<IconPlus size={16} />}
                      onClick={addStage}
                    >
                      {t('trips.tabs.addStage')}
                    </Button>
                    {stages.length > 0 && (
                      <Text size="sm" c="dimmed" style={{ flex: '1 1 260px' }}>
                        {t('trips.sheet.stages.addHint')}
                      </Text>
                    )}
                  </Group>
                </Paper>
              </Stack>
            </Box>

            <Box component="section">
              <Title order={2} size="h3" mb="sm">
                {t('trips.sheet.announcement.title')}
              </Title>
              <Stack>
                <Stack gap="xs">
                  <Text size="sm" fw={500}>
                    {t('form.description')}
                  </Text>
                  <MediaEditor
                    value={form.values.media}
                    onChange={(val) => form.setFieldValue('media', val)}
                    placeholder={t('trips.create.form.description.placeholder')}
                    minHeight="150px"
                    disabled={saving}
                    ariaLabel={t('form.description')}
                    teamSlug={teamSlug}
                  />
                </Stack>
                <TagPicker
                  teamSlug={teamSlug}
                  type="TRIP"
                  value={form.values.tagIds}
                  onChange={(ids) => form.setFieldValue('tagIds', ids)}
                  disabled={saving}
                />
                <VisibilitySelector
                  allowed={allowedVisibilities ?? allowedVisibilitiesFor(team, 'trip')}
                  value={form.values.visibility}
                  onChange={(v) => form.setFieldValue('visibility', v)}
                  error={form.errors.visibility}
                  teamPrivate={team.visibility === Visibility.TEAM}
                  disabled={saving}
                />
                {status === Status.DRAFT && (
                  <WallDateTimePicker
                    label={t('trips.create.form.publishAt.label')}
                    description={t('form.publishAtHint')}
                    value={form.values.publishAt}
                    onChange={(wall) => form.setFieldValue('publishAt', wall)}
                    zone={tripZone}
                    error={form.errors.publishAt}
                    clearable
                  />
                )}
              </Stack>
            </Box>
          </Stack>
        </Box>

        <TripSheetFooter
          status={status}
          exists={!!currentSlug}
          dirty={dirty}
          valid={issues.length === 0}
          nameMissing={!form.values.name.trim()}
          outOfOrder={dates.outOfOrder}
          stagesWithoutRoute={stages.filter((stage) => !stage.routeSlug).length}
          busy={saving}
          // A route being made aims at a stage: the save would leave without it
          disabled={creation.pending !== null}
          onSave={(as) => void save(as)}
          onDiscard={() => {
            form.reset()
            form.clearErrors()
            dates.reset()
            setOpenStage(null)
          }}
          onClose={onClose}
        />
      </Stack>

      <RoutePickerModal
        isOpen={choosing === 'pick'}
        onClose={() => setChoosing(null)}
        onSelect={setOverallRoute}
        teamSlug={teamSlug}
        selectedRouteSlug={routeSlug}
        title={t('trips.create.form.route.selectForTrip')}
        onCreateNew={() => setChoosing('create')}
      />
      <CreateRouteModal
        isOpen={choosing === 'create'}
        onClose={() => setChoosing(null)}
        onRouteCreated={setOverallRoute}
        team={team}
      />
      {creation.overlays}
      {release.dialog}
    </form>
  )
}
