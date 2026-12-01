import { VisibilitySelector } from '@/components/visibility/VisibilitySelector'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { Visibility } from '@/api/dto'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useTranslation } from 'react-i18next'
import { useUnits } from '@/hooks/useUnits'
import {
  TextInput,
  Radio,
  Stack,
  Group,
  Button,
  Text,
  Paper,
  Box,
  NumberInput,
  ActionIcon,
  SimpleGrid,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { useZoneMention } from '@/hooks/useZoneMention'
import { IconX } from '@tabler/icons-react'
import { SlugEditor } from '../common/SlugEditor'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { paths } from '@/config/paths'
import { ReorderControls } from '../common/ReorderControls'
import { RoutePickerModal } from '../route/RoutePickerModal'
import { CreateRouteModal } from '../route/CreateRouteModal'
import { EditRouteModal } from '../route/EditRouteModal'
import { RouteQuickActions } from '../route/RouteQuickActions'
import { RoutePreview, RoutePreviewCard } from '../route/RoutePreview'
import { MediaEditor } from '../common/MediaEditor'
import { PlaceSelect } from '../common/PlaceSelect'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import type { RouteDto, RouteDetailDto, TeamDetailDto, RideRequest, PublicUserDto } from '@/api/dto'
import { TeamMemberAutocomplete } from '../common/TeamMemberAutocomplete'
import { UserAvatar } from '../common/UserAvatar'
import { Status } from '@/api/dto'
import { CreateRideBody } from '@/api/zod/rides/rides.zod'
import { TagPicker } from '@/components/tag'
import { useGetPlace } from '@/api/endpoints/places/places'
import { useGetRoute } from '@/api/endpoints/routes/routes'
import { chainCandidate, useLastKnown, useZoneResolver, zoneSource } from '@/hooks/useEventTimezone'
import { wallTimeToInstant } from '@/utils/wallTime'
import type {
  GeneratedRouteDto,
  RouteGeneratorType,
  RouteRetouchOfferDto,
  RouterProfile,
  SurfaceType,
} from '@/api/dto'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import { geoPointOf, routeGap } from '@/lib/rideRouteGap'
import { practiceGeneratorType, practiceRouterProfile, practiceSurfaceType } from '@/lib/practice'
import type { RoutePickerContext } from '@/lib/routePickerContext'
import { departureWind, useDepartureWeather } from '@/hooks/useDepartureWeather'
import { RideFormWeather } from './RideFormWeather'
import { RouteGapNotice } from './RouteGapNotice'
import { RealignEndButton } from './RealignEndButton'
import { PracticeSelect } from './PracticeSelect'
import { PracticeBadge } from './PracticeBadge'
import { RideRouteMenu, type RouteMenuSource } from './routeMenu/RideRouteMenu'
import { routeMenuQuotaReason } from './routeMenu/routeMenuQuota'
import { RouteGeneratorModal } from '../routeGenerator/RouteGeneratorModal'
import { RouteDeriveModal } from '../routeRetouch/RouteDeriveModal'
import { useGpxRouteImport } from './routeMenu/useGpxRouteImport'

type Target = { type: 'group'; index: number } | { type: 'ride' }

/** What the route creation dialog starts with, by the way the organiser came to it. */
interface CreationState {
  initialGenerated?: GeneratedHandoff
  initialDraw?: boolean
  /** A file « Importer un GPX » could not name: the form opens on it (WEB-237). */
  initialGpxFile?: File
  initialProfile?: RouterProfile
  initialSurfaceType?: SurfaceType
}

interface RideEditorProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: RideRequest
  onSubmit: (data: RideRequest) => void | Promise<void>
  onCancel: () => void
  isPending: boolean
  submitButtonText?: string
  cancelButtonText?: string
  currentSlug?: string
  onSlugChange?: (newSlug: string) => Promise<void>
  canEditSlug?: boolean
  /** Display names of the leaders already designated, keyed by user id, for the edit form. */
  initialLeaders?: Record<string, PublicUserDto>
  /**
   * Riders registered to each existing group, keyed by group id, for the edit form: removing a
   * group removes their registrations with it, which the organiser must know before saving.
   */
  participantCounts?: Record<string, number>
  /**
   * The zone the API gave the ride being edited (`RideDto.timezone`), which its wall times were
   * converted in; absent on creation. Labels the date fields until a place or route changes.
   */
  timezone?: string
}

export function RideEditor({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues,
  onSubmit,
  onCancel,
  isPending,
  submitButtonText,
  cancelButtonText,
  currentSlug,
  onSlugChange,
  canEditSlug = false,
  initialLeaders,
  participantCounts,
  timezone,
}: RideEditorProps) {
  const { t, i18n } = useTranslation()
  const { config, decimalSeparator, speedToDisplay, speedFromDisplay, distance } = useUnits()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const [showRoutePickerModal, setShowRoutePickerModal] = useState(false)
  const [creation, setCreation] = useState<CreationState | null>(null)
  // The chosen route being edited in a dialog over the form (WEB-238)
  const [editingRoute, setEditingRoute] = useState<string | null>(null)
  // A retouch put in place of the edited route's track (« Recaler l'arrivée », WEB-242)
  const [editingGenerated, setEditingGenerated] = useState<GeneratedHandoff | undefined>()
  const [generatorOpen, setGeneratorOpen] = useState(false)
  const [derive, setDerive] = useState<{
    routeSlug: string
    offer: RouteRetouchOfferDto
    /** « Recaler l'arrivée »: the finish moved onto the ride's (WEB-242); « Dérivé de » otherwise */
    realign?: { canEdit: boolean }
  } | null>(null)
  const [pickerTarget, setPickerTarget] = useState<Target | null>(null)

  // The ride's zone, read by the validator below: useForm keeps the validator it was given first.
  const rideZoneRef = useRef(timezone ?? team.timezone)

  const rideSchema = useMemo(
    () =>
      CreateRideBody.refine(
        (data) => {
          if (data.status === Status.DRAFT && data.publishAt) {
            // A wall time of the ride's zone, not the browser's (docs/LEDGER_*.md API-60).
            return wallTimeToInstant(data.publishAt, rideZoneRef.current) > new Date()
          }
          return true
        },
        {
          message: t('form.publishAt.futureRequired'),
          path: ['publishAt'],
        }
      ),
    [t]
  )

  const form = useForm<RideRequest>({
    validate: zodFormValidator<RideRequest>(rideSchema),
    initialValues,
    validateInputOnChange: true,
  })

  const status = form.values.status
  const groups = form.values.groups

  // The picker yields a whole user but the request only carries an id, so names are kept here
  // to render a chosen leader without a round trip. Seeded from the ride being edited.
  const [leaderNames, setLeaderNames] = useState<Record<string, PublicUserDto>>(
    () => initialLeaders ?? {}
  )
  const routeSlug = form.values.routeSlug
  const startPlaceId = form.values.startPlaceId

  // The ride's zone, for the « heure de … » mention of its date fields (docs/LEDGER_*.md API-60,
  // plan §4): its start place, else its route's start, else the team. Group routes play no part.
  // Both lookups share their cache with PlaceSelect and RoutePreview.
  const startPlace = useGetPlace(teamSlug, startPlaceId ?? '', {
    query: { enabled: !!startPlaceId },
  })
  const rideRoute = useGetRoute(teamSlug, routeSlug ?? '', { query: { enabled: !!routeSlug } })
  const endPlaceId = form.values.endPlaceId
  const endPlace = useGetPlace(teamSlug, endPlaceId ?? '', { query: { enabled: !!endPlaceId } })
  const startPoint = geoPointOf(startPlace.data?.geometry)
  const endPoint = geoPointOf(endPlace.data?.geometry)
  // A place may have no position: the generator is told, rather than silently starting from the
  // route's start or the team, or making a loop of a ride that ends elsewhere
  const unplacedStart = startPlace.data && !startPoint ? startPlace.data.name : undefined
  const unplacedEnd =
    endPlace.data && !endPoint && endPlaceId !== startPlaceId ? endPlace.data.name : undefined
  const rideCandidate = chainCandidate([
    zoneSource(startPlaceId && `place:${startPlaceId}`, {
      loaded: !!startPlace.data,
      point: startPlace.data?.geometry,
      failed: startPlace.isError,
    }),
    zoneSource(routeSlug && `route:${routeSlug}`, {
      loaded: !!rideRoute.data,
      point: rideRoute.data?.start,
      failed: rideRoute.isError,
    }),
  ])
  // An edited ride already has its zone: the source that located it is seeded with it, so nothing
  // is asked until the organiser picks another place or route.
  const [zoneSeeds] = useState<Record<string, string>>(() => {
    const key = initialValues.startPlaceId
      ? `place:${initialValues.startPlaceId}`
      : initialValues.routeSlug && `route:${initialValues.routeSlug}`
    return timezone && key ? { [key]: timezone } : {}
  })
  const resolveZone = useZoneResolver(teamSlug, [rideCandidate], zoneSeeds)
  const resolvedZone = resolveZone(rideCandidate)
  const rideZone = useLastKnown(
    resolvedZone === null ? team.timezone : resolvedZone,
    timezone ?? team.timezone
  )
  rideZoneRef.current = rideZone
  const groupTimesMention = useZoneMention(rideZone, form.values.dateTime)

  // The forecast at departure: the start place, else the ride route's start. Nothing is asked
  // without a point and a valid date (the hook guarantees it).
  const weatherPoint = startPoint ?? geoPointOf(rideRoute.data?.start)
  const weatherSource = startPoint ? 'startPlace' : 'routeStart'
  const weatherAt = useMemo(() => {
    const d = wallTimeToInstant(form.values.dateTime, rideZone)
    return isNaN(d.getTime()) ? undefined : d
  }, [form.values.dateTime, rideZone])
  const weather = useDepartureWeather(teamSlug, weatherPoint, weatherAt)
  const wind = departureWind(weather)
  const canSortByLastUsed = teamAccess(team, isPlatformAdmin).isOrganizer
  const quotaReason = routeMenuQuotaReason(t, i18n.language, team.plannerQuota, isPlatformAdmin)

  // One bulk request for every group's route preview, instead of one `getRoute` per group —
  // groups frequently share the same route. The key string is memoized on the slugs' own
  // values (not the `groups` array reference, which mantine's `useForm` may recreate on
  // unrelated field edits) so the request stays stable across renders that don't touch routes.
  const groupRouteSlugsKey = groups
    .map((g) => g.routeSlug)
    .filter((s): s is string => !!s)
    .sort()
    .join(',')
  const groupRouteSlugs = useMemo(
    () => (groupRouteSlugsKey ? Array.from(new Set(groupRouteSlugsKey.split(','))) : []),
    [groupRouteSlugsKey]
  )
  const {
    data: groupRoutesBulk,
    isLoading: isLoadingGroupRoutes,
    isFetching: isFetchingGroupRoutes,
    failedSlugs: failedGroupRouteSlugs,
  } = useRoutesBulk(teamSlug, {
    // The card shows the thumbnail, name, distance and elevation gain — ask for no geometry at
    // all rather than downloading each group's track to throw it away.
    slug: groupRouteSlugs,
    geometry: false,
  })
  const groupRoutesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of groupRoutesBulk?.routes ?? []) {
      map.set(route.slug, route)
    }
    return map
  }, [groupRoutesBulk])
  // `useRoutesBulk` keeps previous data while the slug set changes, so `isLoadingGroupRoutes`
  // alone would only be true on first mount — picking a new route for one group must still show
  // a spinner for THAT row rather than briefly rendering nothing (no match in `groupRoutesBySlug`
  // yet) or stale data for a different route. Rows whose slug is already resolved keep rendering
  // from the previous data untouched. A slug whose chunk failed (`failedGroupRouteSlugs`) is never
  // "loading" — even while another chunk is still in flight — so its row falls through to
  // `RoutePreviewCard`'s "not found" state instead of spinning forever.
  const isGroupRouteLoading = (slug: string | undefined) =>
    !!slug &&
    !groupRoutesBySlug.has(slug) &&
    !failedGroupRouteSlugs.has(slug) &&
    (isLoadingGroupRoutes || isFetchingGroupRoutes)

  const groupName = (index: number) =>
    groups[index]?.name || t('rides.create.form.groups.defaultName', { number: index + 1 })
  const targetPractice = (target: Target | null) =>
    target?.type === 'group' ? groups[target.index]?.practice : undefined
  const pickerContext: RoutePickerContext = {
    start: startPoint,
    end: endPoint,
    wind,
    practice: targetPractice(pickerTarget),
    subject:
      pickerTarget?.type === 'group'
        ? { kind: 'group', name: groupName(pickerTarget.index) }
        : { kind: 'ride' },
    canSortByLastUsed,
  }
  const generateHintFor = (practice: RideRequest['groups'][number]['practice']) =>
    startPoint
      ? practice
        ? t('rides.routeMenu.generateHintPractice', { practice: t(`practice.${practice}`) })
        : t('rides.routeMenu.generateHint')
      : undefined

  /** The other groups with a route of their own, for « Même parcours que » and « Dérivé de ». */
  const ownRouteSources = (index: number): RouteMenuSource[] =>
    groups.flatMap((g, j) =>
      j !== index && g.routeSlug
        ? [
            {
              key: String(j),
              label: groupName(j),
              routeSlug: g.routeSlug,
              distanceM: groupRoutesBySlug.get(g.routeSlug)?.distance,
            },
          ]
        : []
    )
  const sameAsSources = (index: number): RouteMenuSource[] => {
    const own = groups[index]?.routeSlug
    const sources: RouteMenuSource[] = []
    if (routeSlug) {
      sources.push({
        key: 'ride',
        label: t('rides.routeMenu.sameAsRide'),
        routeSlug,
        distanceM: rideRoute.data?.distance,
      })
    }
    sources.push(...ownRouteSources(index))
    // One line per route: the ride and the groups riding the same one are named together
    // (« La sortie et Groupe B »), under the first one's key (docs/LEDGER_*.md WEB-241).
    const byRoute = new Map<string, { first: RouteMenuSource; labels: string[] }>()
    for (const source of sources) {
      if (source.routeSlug === own) continue
      const entry = byRoute.get(source.routeSlug)
      if (entry) entry.labels.push(source.label)
      else byRoute.set(source.routeSlug, { first: source, labels: [source.label] })
    }
    const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' })
    return [...byRoute.values()].map(({ first, labels }) => ({
      ...first,
      label: names.format(labels),
    }))
  }
  const deriveSources = (index: number): RouteMenuSource[] => {
    const seen = new Set<string>()
    return ownRouteSources(index).filter((source) => {
      if (seen.has(source.routeSlug)) return false
      seen.add(source.routeSlug)
      return true
    })
  }

  const setTargetRoute = (target: Target, slug: string | undefined) => {
    if (target.type === 'ride') form.setFieldValue('routeSlug', slug)
    else form.setFieldValue(`groups.${target.index}.routeSlug`, slug)
  }

  const openPicker = (target: Target) => {
    setPickerTarget(target)
    setShowRoutePickerModal(true)
  }
  const openGenerator = (target: Target) => {
    setPickerTarget(target)
    setShowRoutePickerModal(false)
    setGeneratorOpen(true)
  }
  // « Importer un GPX »: the file dialog at once, the route created from it and taken; the
  // creation form only for a file it cannot name (docs/LEDGER_*.md WEB-237).
  const gpxImport = useGpxRouteImport<Target>({
    team,
    onImported: (target, route) => setTargetRoute(target, route.slug),
    onNeedsForm: (target, file) => {
      setPickerTarget(target)
      setCreation({ initialGpxFile: file, initialSurfaceType: practiceSurfaceOf(target) })
    },
  })
  const openImport = (target: Target) => gpxImport.open(target, practiceSurfaceOf(target))
  const importingFor = (target: Target) => {
    const busy = gpxImport.importing
    if (!busy || busy.type !== target.type) return false
    return busy.type === 'ride' || (target.type === 'group' && busy.index === target.index)
  }
  const openDraw = (target: Target) => {
    setPickerTarget(target)
    const practice = targetPractice(target)
    setCreation({
      initialDraw: true,
      initialProfile: practice ? practiceRouterProfile(practice) : undefined,
      initialSurfaceType: practiceSurfaceOf(target),
    })
  }
  function practiceSurfaceOf(target: Target) {
    const practice = targetPractice(target)
    return practice ? practiceSurfaceType(practice) : undefined
  }
  const closeCreation = () => {
    setCreation(null)
    setPickerTarget(null)
  }
  const generatorPractice = targetPractice(pickerTarget)
  const groupGap = (slug: string) =>
    routeGap(
      { start: startPoint, end: endPoint },
      {
        start: geoPointOf(groupRoutesBySlug.get(slug)?.start),
        end: geoPointOf(groupRoutesBySlug.get(slug)?.end),
      }
    )
  // « Recaler l'arrivée »: the retouch's finish moved onto the ride's place (WEB-242). Its result
  // replaces the route's track when the organiser may edit it, or becomes a new route of the target.
  const openRealign = (target: Target, slug: string, offer: RouteRetouchOfferDto) => {
    const canEdit =
      target.type === 'ride'
        ? !!rideRoute.data?.permissions?.canEdit
        : !!groupRoutesBySlug.get(slug)?.permissions?.canEdit
    setPickerTarget(target)
    setDerive({ routeSlug: slug, offer, realign: { canEdit } })
  }
  const rideGap = routeGap(
    { start: startPoint, end: endPoint },
    { start: geoPointOf(rideRoute.data?.start), end: geoPointOf(rideRoute.data?.end) }
  )

  useEffect(() => {
    form.validateField('publishAt')
  }, [status, rideZone, form])

  const handleAddGroup = () => {
    form.insertListItem('groups', {
      name: t('rides.create.form.groups.defaultName', { number: groups.length + 1 }),
    })
  }

  // A group with riders: confirmed first. Saving unregisters them — and notifies them.
  const [pendingRemoval, setPendingRemoval] = useState<{ index: number; riders: number } | null>(
    null
  )

  const handleRemoveGroup = (index: number) => {
    const groupId = groups[index]?.id
    const riders = (groupId && participantCounts?.[groupId]) || 0
    if (riders > 0) {
      setPendingRemoval({ index, riders })
    } else {
      form.removeListItem('groups', index)
    }
  }

  const handleMoveGroup = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex >= 0 && newIndex < groups.length) {
      form.reorderListItem('groups', { from: index, to: newIndex })
    }
  }

  const handleSubmit = (values: RideRequest) => {
    onSubmit(values)
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput
          label={
            <>
              {t('rides.create.form.title.label')}{' '}
              <Text span c="red">
                *
              </Text>
            </>
          }
          placeholder={t('rides.create.form.title.placeholder')}
          {...form.getInputProps('name')}
        />

        {currentSlug && onSlugChange && (
          <SlugEditor
            currentSlug={currentSlug}
            baseUrl={paths.ride(teamSlug, '')}
            onSlugChange={onSlugChange}
            disabled={!canEditSlug}
          />
        )}

        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('form.description')}
          </Text>
          <MediaEditor
            value={form.values.media}
            onChange={(val) => form.setFieldValue('media', val)}
            placeholder={t('rides.create.form.description.placeholder')}
            minHeight="150px"
            disabled={isPending}
            ariaLabel={t('form.description')}
            teamSlug={teamSlug}
          />
        </Stack>

        <WallDateTimePicker
          label={
            <>
              {t('startPlace')}{' '}
              <Text span c="red">
                *
              </Text>
            </>
          }
          value={form.values.dateTime}
          onChange={(wall) => {
            if (wall) form.setFieldValue('dateTime', wall)
          }}
          zone={rideZone}
          error={form.errors.dateTime}
        />

        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Stack gap="xs">
            <Text size="sm" fw={500}>
              {t('rides.create.form.startPlace.label')}
            </Text>
            <PlaceSelect
              teamSlug={teamSlug}
              value={form.values.startPlaceId}
              onChange={(placeId) => form.setFieldValue('startPlaceId', placeId)}
              filterStart={true}
              placeholder={t('rides.create.form.startPlace.placeholder')}
            />
          </Stack>
          <Stack gap="xs">
            <Text size="sm" fw={500}>
              {t('rides.create.form.endPlace.label')}
            </Text>
            <PlaceSelect
              teamSlug={teamSlug}
              value={form.values.endPlaceId}
              onChange={(placeId) => form.setFieldValue('endPlaceId', placeId)}
              filterEnd={true}
              placeholder={t('rides.create.form.endPlace.placeholder')}
            />
          </Stack>
        </SimpleGrid>

        {weatherAt && (
          <RideFormWeather
            state={weather}
            source={weatherSource}
            routeName={rideRoute.data?.name}
            at={weatherAt.toISOString()}
            zone={rideZone}
          />
        )}

        <TagPicker
          teamSlug={teamSlug}
          type="RIDE"
          value={form.values.tagIds}
          onChange={(ids) => form.setFieldValue('tagIds', ids)}
          disabled={isPending}
        />

        <VisibilitySelector
          allowed={allowedVisibilities ?? allowedVisibilitiesFor(team, 'ride')}
          value={form.values.visibility}
          onChange={(v) => form.setFieldValue('visibility', v)}
          error={form.errors.visibility}
          teamPrivate={team.visibility === Visibility.TEAM}
          disabled={isPending}
        />

        <Radio.Group label={t('form.status')} {...form.getInputProps('status')}>
          <Stack gap="xs" mt="xs">
            <Radio value="DRAFT" label={t('status.DRAFT')} />
            <Radio value="PUBLISHED" label={t('status.PUBLISHED')} />
            <Radio value="CANCELLED" label={t('status.CANCELLED')} />
          </Stack>
        </Radio.Group>

        {status === Status.DRAFT && (
          <WallDateTimePicker
            label={t('rides.create.form.publishAt.label')}
            description={t('form.publishAtHint')}
            value={form.values.publishAt}
            onChange={(wall) => form.setFieldValue('publishAt', wall)}
            zone={rideZone}
            error={form.errors.publishAt}
            clearable
          />
        )}

        {/* Route Selection */}
        <Stack gap="xs">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              {t('rides.routeMenu.rideSection.label')}
            </Text>
            <Group gap="xs">
              <RideRouteMenu
                testId="ride-route-menu"
                teamSlug={teamSlug}
                hasRoute={!!routeSlug}
                onSelect={() => openPicker({ type: 'ride' })}
                onGenerate={() => openGenerator({ type: 'ride' })}
                generateHint={generateHintFor(undefined)}
                onImport={() => openImport({ type: 'ride' })}
                importing={importingFor({ type: 'ride' })}
                onDraw={() => openDraw({ type: 'ride' })}
                quotaReason={quotaReason}
              />
            </Group>
          </Group>
          {routeSlug ? (
            <>
              <RoutePreview
                routeSlug={routeSlug}
                teamSlug={teamSlug}
                actions={
                  <RouteQuickActions
                    teamSlug={teamSlug}
                    routeSlug={routeSlug}
                    canEdit={!!rideRoute.data?.permissions?.canEdit}
                    onEdit={() => setEditingRoute(routeSlug)}
                    onRemove={() => form.setFieldValue('routeSlug', undefined)}
                    removeLabel={t('rides.routeActions.remove')}
                    testId="ride-route"
                  />
                }
              />
              <RouteGapNotice
                gap={rideGap}
                action={
                  rideGap?.end !== undefined && (
                    <RealignEndButton
                      teamSlug={teamSlug}
                      routeSlug={routeSlug}
                      onRealign={(offer) => openRealign({ type: 'ride' }, routeSlug, offer)}
                      testId="ride-route-realign"
                    />
                  )
                }
              />
            </>
          ) : (
            <Text size="sm" c="dimmed" fs="italic">
              {t('noRouteSelected')}
            </Text>
          )}
          <Text size="xs" c="dimmed">
            {t('rides.routeMenu.rideSection.hint')}
          </Text>
        </Stack>

        {/* Groups */}
        <Stack gap="xs">
          <Group justify="space-between">
            <Group gap="xs" align="baseline">
              <Text size="sm" fw={500}>
                {t('rides.create.form.groups.label')}
              </Text>
              {/* Group times are wall times of the ride's zone too (docs/LEDGER_*.md API-60). */}
              {groupTimesMention && (
                <Text size="xs" c="dimmed">
                  {groupTimesMention}
                </Text>
              )}
            </Group>
            <Button variant="subtle" size="xs" onClick={handleAddGroup}>
              {t('groups.add')}
            </Button>
          </Group>

          <Stack gap="sm">
            {groups.map((group, index) => (
              <Paper key={index} withBorder p="sm">
                <Group justify="space-between" mb="sm">
                  <Group gap="xs">
                    <ReorderControls
                      index={index}
                      total={groups.length}
                      onMove={(dir) => handleMoveGroup(index, dir)}
                    />
                    <Text size="sm" fw={500}>
                      {groupName(index)}
                    </Text>
                    <PracticeBadge practice={group.practice} />
                  </Group>
                  <Button
                    variant="subtle"
                    size="xs"
                    color="danger"
                    onClick={() => handleRemoveGroup(index)}
                  >
                    {t('rides.create.form.groups.remove')}
                  </Button>
                </Group>

                <SimpleGrid cols={{ base: 1, xs: 2, sm: 4 }} spacing={{ base: 'xs', sm: 'xs' }}>
                  <TextInput
                    placeholder={t('rides.create.form.groups.name.placeholder')}
                    {...form.getInputProps(`groups.${index}.name`)}
                  />
                  <Box pos="relative">
                    <TimeInput
                      value={form.values.groups[index]?.time || ''}
                      onChange={(e) =>
                        form.setFieldValue(
                          `groups.${index}.time`,
                          e.currentTarget.value || undefined
                        )
                      }
                    />
                    {group.time && (
                      <ActionIcon
                        variant="subtle"
                        size="sm"
                        pos="absolute"
                        right={30}
                        top="50%"
                        style={{ transform: 'translateY(-50%)' }}
                        onClick={() => form.setFieldValue(`groups.${index}.time`, undefined)}
                      >
                        <IconX size={14} />
                      </ActionIcon>
                    )}
                  </Box>
                  <NumberInput
                    placeholder={t('rides.create.form.groups.speed.placeholder', {
                      unit: config.speedUnit,
                    })}
                    min={0}
                    suffix={` ${config.speedUnit}`}
                    decimalSeparator={decimalSeparator}
                    value={speedToDisplay(form.values.groups[index]?.averageSpeed) ?? ''}
                    onChange={(val) =>
                      form.setFieldValue(`groups.${index}.averageSpeed`, speedFromDisplay(val))
                    }
                  />
                  {team.enableGroupCapacity && (
                    <NumberInput
                      placeholder={t('rides.create.form.groups.maxParticipants.placeholder')}
                      min={1}
                      value={form.values.groups[index]?.maxParticipants ?? ''}
                      onChange={(val) =>
                        form.setFieldValue(
                          `groups.${index}.maxParticipants`,
                          val === '' ? undefined : Number(val)
                        )
                      }
                    />
                  )}
                </SimpleGrid>

                <Box mt="sm">
                  <PracticeSelect
                    withHint
                    value={group.practice}
                    onChange={(p) => form.setFieldValue(`groups.${index}.practice`, p)}
                    data-testid={`group-practice-${index}`}
                  />
                </Box>

                {team.enableGroupLeader && (
                  <Box
                    mt="sm"
                    pt="sm"
                    style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                  >
                    <Text size="xs" c="dimmed" mb={4}>
                      {t('rides.create.form.groups.leader.label')}
                    </Text>
                    {group.leaderId ? (
                      <Group gap="xs" wrap="nowrap">
                        {/* The name is cached on pick and seeded on edit; guard anyway, since
                          UserAvatar dereferences displayName and an id alone would crash it. */}
                        {leaderNames[group.leaderId] && (
                          <UserAvatar user={leaderNames[group.leaderId]} size="sm" />
                        )}
                        <Text size="sm" style={{ flex: 1, minWidth: 0 }} truncate>
                          {leaderNames[group.leaderId]?.displayName ??
                            t('rides.create.form.groups.leader.unknown')}
                        </Text>
                        <Button
                          variant="subtle"
                          size="xs"
                          color="danger"
                          onClick={() => form.setFieldValue(`groups.${index}.leaderId`, undefined)}
                        >
                          {t('rides.create.form.groups.leader.clear')}
                        </Button>
                      </Group>
                    ) : (
                      <TeamMemberAutocomplete
                        teamSlug={teamSlug}
                        placeholder={t('rides.create.form.groups.leader.placeholder')}
                        onSelect={(user) => {
                          setLeaderNames((previous) => ({ ...previous, [user.id]: user }))
                          form.setFieldValue(`groups.${index}.leaderId`, user.id)
                        }}
                      />
                    )}
                  </Box>
                )}

                <Box
                  mt="sm"
                  pt="sm"
                  style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                >
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" c="dimmed">
                      {t('rides.create.form.groups.route.label')}
                    </Text>
                    <Group gap="xs">
                      <RideRouteMenu
                        testId={`group-route-menu-${index}`}
                        teamSlug={teamSlug}
                        hasRoute={!!group.routeSlug}
                        onSelect={() => openPicker({ type: 'group', index })}
                        onGenerate={() => openGenerator({ type: 'group', index })}
                        generateHint={generateHintFor(group.practice)}
                        onImport={() => openImport({ type: 'group', index })}
                        importing={importingFor({ type: 'group', index })}
                        onDraw={() => openDraw({ type: 'group', index })}
                        quotaReason={quotaReason}
                        sameAs={sameAsSources(index)}
                        onSameAs={(source) =>
                          form.setFieldValue(`groups.${index}.routeSlug`, source.routeSlug)
                        }
                        deriveFrom={deriveSources(index)}
                        onDerive={(source, offer) => {
                          setPickerTarget({ type: 'group', index })
                          setDerive({ routeSlug: source.routeSlug, offer })
                        }}
                      />
                    </Group>
                  </Group>
                  {group.routeSlug ? (
                    <Stack gap="xs">
                      <RoutePreviewCard
                        route={groupRoutesBySlug.get(group.routeSlug)}
                        isLoading={isGroupRouteLoading(group.routeSlug)}
                        actions={
                          <RouteQuickActions
                            teamSlug={teamSlug}
                            routeSlug={group.routeSlug}
                            canEdit={!!groupRoutesBySlug.get(group.routeSlug)?.permissions?.canEdit}
                            onEdit={() => setEditingRoute(group.routeSlug ?? null)}
                            onRemove={() =>
                              form.setFieldValue(`groups.${index}.routeSlug`, undefined)
                            }
                            // Removed, the group rides the ride's route when it has one
                            removeLabel={
                              routeSlug
                                ? t('rides.routeMenu.useRideRoute')
                                : t('rides.routeActions.remove')
                            }
                            testId={`group-route-${index}`}
                          />
                        }
                      />
                      <RouteGapNotice
                        gap={groupGap(group.routeSlug)}
                        action={
                          groupGap(group.routeSlug)?.end !== undefined && (
                            <RealignEndButton
                              teamSlug={teamSlug}
                              routeSlug={group.routeSlug}
                              onRealign={(offer) =>
                                openRealign({ type: 'group', index }, group.routeSlug ?? '', offer)
                              }
                              testId={`group-route-${index}-realign`}
                            />
                          )
                        }
                      />
                    </Stack>
                  ) : rideRoute.data ? (
                    <Text size="xs" c="dimmed" fs="italic">
                      {t('rides.routeMenu.groupFallback', {
                        name: rideRoute.data.name,
                        distance: distance(rideRoute.data.distance),
                      })}
                    </Text>
                  ) : (
                    <Text size="xs" c="dimmed" fs="italic">
                      {t('noRouteSelected')}
                    </Text>
                  )}
                </Box>
              </Paper>
            ))}
            {groups.length === 0 && (
              <Text size="sm" c="dimmed" fs="italic">
                {t('rides.create.form.groups.empty')}
              </Text>
            )}
          </Stack>
          <Text size="xs" c="dimmed">
            {t('rides.routeMenu.groupsHint')}
          </Text>
        </Stack>

        <Group justify="flex-end" pt="md">
          <Button variant="default" onClick={onCancel}>
            {cancelButtonText || t('actions.cancelAction')}
          </Button>
          <Button type="submit" disabled={isPending || !form.isValid()} loading={isPending}>
            {submitButtonText || t('actions.save')}
          </Button>
        </Group>

        <RoutePickerModal
          isOpen={showRoutePickerModal}
          onClose={() => {
            setShowRoutePickerModal(false)
            setPickerTarget(null)
          }}
          onSelect={(route: RouteDto | null) => {
            if (pickerTarget) setTargetRoute(pickerTarget, route ? route.slug : undefined)
            setShowRoutePickerModal(false)
            setPickerTarget(null)
          }}
          teamSlug={teamSlug}
          selectedRouteSlug={
            pickerTarget?.type === 'ride'
              ? routeSlug
              : pickerTarget?.type === 'group'
                ? groups[pickerTarget.index]?.routeSlug
                : null
          }
          title={
            pickerContext
              ? undefined
              : pickerTarget?.type === 'ride'
                ? t('rides.create.form.route.selectForRide')
                : t('rides.create.form.route.selectForGroup')
          }
          context={pickerContext}
          onGenerate={() => {
            setShowRoutePickerModal(false)
            setGeneratorOpen(true)
          }}
          onCreateNew={() => {
            setShowRoutePickerModal(false)
            setCreation({ initialSurfaceType: practiceSurfaceOf(pickerTarget ?? { type: 'ride' }) })
          }}
        />

        {generatorOpen && (
          <RouteGeneratorModal
            opened
            onClose={() => {
              setGeneratorOpen(false)
              setPickerTarget(null)
            }}
            team={team}
            initialParams={{
              start: weatherPoint,
              end: endPoint,
              type: generatorPractice ? practiceGeneratorType(generatorPractice) : undefined,
              unplaced: { start: unplacedStart, end: unplacedEnd },
            }}
            onUse={(candidate: GeneratedRouteDto, type: RouteGeneratorType) => {
              setGeneratorOpen(false)
              setCreation({
                initialGenerated: {
                  polyline: candidate.polyline,
                  type,
                  distanceM: candidate.distanceM,
                },
                initialSurfaceType: generatorPractice
                  ? practiceSurfaceType(generatorPractice)
                  : undefined,
              })
            }}
          />
        )}

        {derive && (
          <RouteDeriveModal
            opened
            onClose={() => {
              setDerive(null)
              setPickerTarget(null)
            }}
            team={team}
            routeSlug={derive.routeSlug}
            offer={derive.offer}
            variant={derive.realign ? 'realign' : 'derive'}
            endPlaceId={endPlaceId ?? startPlaceId}
            onEdit={
              derive.realign?.canEdit
                ? (handoff) => {
                    // The route itself gets the new finish: the ride keeps it by its slug
                    setEditingGenerated(handoff)
                    setEditingRoute(derive.routeSlug)
                    setDerive(null)
                    setPickerTarget(null)
                  }
                : undefined
            }
            onOpen={(handoff) => {
              setDerive(null)
              setCreation({
                initialGenerated: handoff,
                initialSurfaceType: generatorPractice
                  ? practiceSurfaceType(generatorPractice)
                  : undefined,
              })
            }}
          />
        )}

        {gpxImport.input}
        <EditRouteModal
          team={team}
          routeSlug={editingRoute}
          initialGenerated={editingGenerated}
          onClose={() => {
            setEditingRoute(null)
            setEditingGenerated(undefined)
          }}
        />
        <CreateRouteModal
          isOpen={creation !== null}
          onClose={closeCreation}
          onRouteCreated={(route: RouteDto) => {
            if (pickerTarget) setTargetRoute(pickerTarget, route.slug)
            closeCreation()
          }}
          team={team}
          initialGpxFile={creation?.initialGpxFile}
          initialDraw={creation?.initialDraw}
          initialGenerated={creation?.initialGenerated}
          initialProfile={creation?.initialProfile}
          initialSurfaceType={creation?.initialSurfaceType}
        />
        <ConfirmDialog
          isOpen={pendingRemoval !== null}
          onClose={() => setPendingRemoval(null)}
          onConfirm={() => {
            if (pendingRemoval) form.removeListItem('groups', pendingRemoval.index)
            setPendingRemoval(null)
          }}
          title={t('rides.create.form.groups.removeRegistered.title')}
          message={t('rides.create.form.groups.removeRegistered.message', {
            count: pendingRemoval?.riders ?? 0,
          })}
          confirmText={t('rides.create.form.groups.removeRegistered.confirm')}
          variant="danger"
        />
      </Stack>
    </form>
  )
}
