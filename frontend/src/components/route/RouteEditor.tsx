import { StickyActions } from '@/components/common/StickyActions'
import { VisibilitySelector } from '@/components/visibility/VisibilitySelector'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { TeamRole, Visibility } from '@/api/dto'
import { useState, useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useTranslation } from 'react-i18next'
import { useMediaMatch } from '@/hooks/useResponsive'
import {
  TextInput,
  Stack,
  Group,
  Button,
  Text,
  Select,
  Alert,
  Box,
  Badge,
  Checkbox,
} from '@mantine/core'
import { RouteRequest, SurfaceType } from '@/api/dto'
import type {
  TeamDetailDto,
  GeoPoint,
  PlannerState,
  WaypointDto,
  GeneratedRouteDto,
  RouteGeneratorType,
  RouterProfile,
} from '@/api/dto'
import { notifications } from '@mantine/notifications'
import { plannerPayload } from '@/lib/plannerSubmit'
import { SURFACE_TYPE_COLORS } from '@/lib/badgeColors.generated'
import { MediaEditor } from '../common/MediaEditor'
import { SlugEditor } from '../common/SlugEditor'
import { paths } from '@/config/paths'
import {
  RoutePlannerField,
  type PlannerImportRequest,
  type RoutePlannerHandle,
} from '../planner/RoutePlannerField'
import { RouteGeneratorModal } from '../routeGenerator/RouteGeneratorModal'
import { useUnits } from '@/hooks/useUnits'
import { generatedRouteName, type GeneratedHandoff } from '@/lib/routeGenerator'
import { PlannerQuotaMessage } from '../planner/PlannerQuotaModal'
import { usePlannerQuotaRefusal } from '../planner/usePlannerQuotaRefusal'
import { practiceRouterProfile } from '@/lib/practice'
import { isPlannerQuotaSpent } from '@/lib/plannerQuota'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { CreateRouteBody } from '@/api/zod/routes/routes.zod'
import { TagPicker } from '@/components/tag'
import { defaultGpxName, gpxNameCandidates, readGpxNames } from '@/lib/gpxNames'
import { IconFileImport } from '@tabler/icons-react'
import { GpxFileCard } from './GpxFileChoice'
import { useGpxFilePicker } from './useGpxFilePicker'

const SURFACE_TYPE_LABEL_KEYS = {
  ROAD: 'routes.surfaceType.ROAD',
  GRAVEL: 'routes.surfaceType.GRAVEL',
  MTB: 'routes.surfaceType.MTB',
  MIXED: 'routes.surfaceType.MIXED',
} as const satisfies Record<SurfaceType, string>

export type RouteSourceMode = 'gpx' | 'planner'

const routeSchema = CreateRouteBody.shape.route.unwrap()

interface RouteEditorProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: RouteRequest
  /** Resolves to `false` when the save was refused without throwing (a dialog took it over). */
  onSubmit: (data: RouteRequest, gpxFile?: File) => void | boolean | Promise<void | boolean>
  onCancel: () => void
  isPending: boolean
  error?: Error | null
  isCreateMode?: boolean
  initialTrack?: number[][]
  /** D+ (m) stored for `initialTrack`. */
  initialAscend?: number
  /** The saved editing state of the route (control points, pieces): the planner opens on it. */
  initialPlannerState?: PlannerState
  /** The route points saved with the route: the planner opens with them (WEB-100, C3e). */
  initialWaypoints?: WaypointDto[]
  /** Length (m) stored with the route: the distances of `initialWaypoints` were measured on it. */
  initialDistance?: number
  submitButtonText?: string
  cancelButtonText?: string
  showCancelButton?: boolean
  currentSlug?: string
  onSlugChange?: (newSlug: string) => Promise<void>
  canEditSlug?: boolean
  /** Tells the host dialog whether the planner's fullscreen editor is open (its Escape must wait). */
  onPlannerFullscreenChange?: (opened: boolean) => void
  /**
   * A GPX file chosen on the route's page (« Remplacer le fichier GPX »): the editor opens on the
   * file source with it, and replaces the track only on save.
   */
  initialGpxFile?: File
  /** « Tracer sur la carte »: a creation opens on the planner rather than on the file field. */
  initialDraw?: boolean
  /** What the saved track's surface suggests (WEB-100 C1c): offered next to the field, never applied by itself. */
  suggestedSurfaceType?: SurfaceType | null
  /**
   * A route proposed by the team route generator (ledger WEB-179), handed over by its page: the
   * planner opens on it (when the team's planner is usable) as an import that keeps no file. In
   * edit mode it replaces the saved track without asking: a retouch chosen with « Modifier »
   * (ledger `WEB-203`), the form's name stays.
   */
  initialGenerated?: GeneratedHandoff
  /** Le profil du planificateur pour cette création (la pratique d'un groupe) ; sinon celui de l'appareil. */
  initialProfile?: RouterProfile
  /**
   * Filled with a probe the page's leave guard reads when a navigation happens: whether anything
   * would be lost — a field, a chosen file, a drawn or imported track (docs/LEDGER_*.md WEB-213).
   */
  dirtyRef?: MutableRefObject<(() => boolean) | null>
  /**
   * In a fullscreen dialog: « Annuler » and « Enregistrer » stay stuck at the foot of the dialog
   * instead of waiting at the end of the form (docs/LEDGER_*.md WEB-336).
   */
  stickyActions?: boolean
}

export function RouteEditor({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues,
  onSubmit,
  onCancel,
  isPending,
  error: _error,
  isCreateMode = false,
  initialTrack,
  initialAscend,
  initialPlannerState,
  initialWaypoints,
  initialDistance,
  suggestedSurfaceType,
  submitButtonText,
  cancelButtonText,
  showCancelButton = true,
  currentSlug,
  onSlugChange,
  canEditSlug = false,
  onPlannerFullscreenChange,
  initialGenerated,
  initialProfile,
  initialGpxFile,
  initialDraw = false,
  dirtyRef,
  stickyActions = false,
}: RouteEditorProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  // On a finger the preview card already says how many points there are.
  const isCoarse = useMediaMatch('(pointer: coarse)')

  const form = useForm<RouteRequest>({
    validate: zodFormValidator<RouteRequest>(routeSchema),
    initialValues,
    validateInputOnChange: true,
  })

  // Drawing is open to every team (docs/LEDGER_*.md API-228); an existing route without a stored
  // track has nothing to redraw from.
  const plannerOpen = isCreateMode || !!initialTrack
  // A team on the Essential plan whose monthly saves of a drawn track are all used (docs/LEDGER_*.md BILL-10): the
  // option stays in sight, disabled, with the reason; the GPX import stays. No counter shown.
  // Only a creation is closed: editing a route that has a track keeps the planner open (WEB-226),
  // as GpxPreviewEditor does — moving waypoints is not counted, and a new calculation is refused by
  // the server with the quota dialog (BILL-12). `canUsePlanner` is what a proposal handed over
  // (generator, retouch) needs: a new track, so it is still ignored at a spent quota.
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const quotaSpent = plannerOpen && isPlannerQuotaSpent(team.plannerQuota, isPlatformAdmin)
  const canUsePlanner = plannerOpen && !quotaSpent
  const plannerOpenable = plannerOpen && (!quotaSpent || !isCreateMode)
  // A save refused because the quota was spent in the meantime: its dialog says why, and links an
  // administrator to the support page (WEB-227)
  const quotaRefusal = usePlannerQuotaRefusal(team.slug, team.role === TeamRole.ADMIN)
  // A proposal handed over while the quota was spent is not opened: said, never dropped in silence
  // (docs/LEDGER_*.md WEB-214), with the quota's reason when it is the cause (WEB-227)
  const generatedDropped = !!initialGenerated && !canUsePlanner
  const quotaMessage = quotaSpent && team.plannerQuota?.limit != null && (
    <PlannerQuotaMessage
      scope="TEAM"
      limit={team.plannerQuota.limit}
      resetsOn={team.plannerQuota.resetsOn}
      teamName={team.name}
      help
    />
  )
  // A generated route (the page's hand-off, or one chosen in the generator's dialog): handled once
  // per `seq` by the planner field. Ignored at a spent quota: the entry points are disabled then.
  const [importRequest, setImportRequest] = useState<PlannerImportRequest | undefined>(() =>
    initialGenerated && canUsePlanner
      ? {
          seq: 1,
          polyline: initialGenerated.polyline,
          name:
            initialGenerated.name ?? generatedRouteName(distance(initialGenerated.distanceM), t),
          replace: !isCreateMode,
        }
      : undefined
  )
  const importSeq = useRef(importRequest?.seq ?? 0)
  // The planner field unmounts when the source switches and forgets what it launched: the request is
  // dropped here once settled (loaded, refused or given up), or coming back to the planner would
  // load the same route again. Left during the import, it stays and is launched again on return.
  const handleImportHandled = useCallback((seq: number) => {
    setImportRequest((current) => (current?.seq === seq ? undefined : current))
  }, [])
  const [sourceMode, setSourceMode] = useState<RouteSourceMode>(
    plannerOpenable && !initialGpxFile && (!isCreateMode || importRequest || initialDraw)
      ? 'planner'
      : 'gpx'
  )
  const [generatorOpen, setGeneratorOpen] = useState(false)
  // The host dialog's Escape waits while the generator's dialog is open, as for the planner's
  useEffect(() => {
    if (generatorOpen) onPlannerFullscreenChange?.(true)
    return () => {
      if (generatorOpen) onPlannerFullscreenChange?.(false)
    }
  }, [generatorOpen, onPlannerFullscreenChange])
  const useGenerated = (candidate: GeneratedRouteDto, type: RouteGeneratorType) => {
    setGeneratorOpen(false)
    form.setFieldValue('surfaceType', type)
    importSeq.current += 1
    setImportRequest({
      seq: importSeq.current,
      polyline: candidate.polyline,
      name: generatedRouteName(distance(candidate.distanceM), t),
    })
    setSourceMode('planner')
  }

  const name = form.values.name
  // Bumped by the « draw on the map » button: on a finger it opens the fullscreen editor.
  const [drawRequest, setDrawRequest] = useState(0)

  const [gpxFile, setGpxFile] = useState<File | null>(null)
  // The names the chosen file carries (document, tracks, file name), offered under the name field
  const [nameCandidates, setNameCandidates] = useState<string[]>([])
  // The name the last file filled in: a next file may replace it, never a name typed by hand
  const autoName = useRef<string | null>(null)
  const [plannerPoints, setPlannerPoints] = useState<GeoPoint[]>([])
  // A calculation in flight in the planner: saving now would drop it
  const [plannerBusy, setPlannerBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const plannerRef = useRef<RoutePlannerHandle>(null)

  // The saved track's surface: hidden once another file is chosen (it would describe the old track)
  const suggestion =
    !isCreateMode &&
    !gpxFile &&
    suggestedSurfaceType &&
    suggestedSurfaceType !== form.values.surfaceType
      ? suggestedSurfaceType
      : null

  const handleFileChange = useCallback(
    (file: File | null) => {
      setNameCandidates([])
      if (file) {
        if (!/\.gpx$/i.test(file.name)) {
          setError(t('routes.create.validation.invalidFileType'))
          setGpxFile(null)
          return
        }
        setError(null)
        setGpxFile(file)
        void readGpxNames(file).then((names) => {
          const current = form.getValues().name
          if (!current || current === autoName.current) {
            const picked = defaultGpxName(names)
            autoName.current = picked
            form.setFieldValue('name', picked)
          }
          const candidates = gpxNameCandidates(names)
          setNameCandidates(candidates.length > 1 ? candidates : [])
        })
      } else {
        setGpxFile(null)
      }
    },
    [t, form]
  )

  // « Importer un fichier GPX… » opens the file dialog: a file chosen switches the source to it, a
  // dialog dismissed leaves the source as it was (docs/LEDGER_*.md WEB-236).
  const gpxPicker = useGpxFilePicker((file) => {
    setSourceMode('gpx')
    handleFileChange(file)
  })

  // The file handed over by the route's page, taken once
  const handedFile = useRef(initialGpxFile)
  useEffect(() => {
    if (handedFile.current) handleFileChange(handedFile.current)
    handedFile.current = undefined
  }, [handleFileChange])

  // The planner read a file: it names the route when the name is still empty.
  const handleImportName = useCallback(
    (importedName: string) => {
      if (!form.values.name && importedName.trim()) form.setFieldValue('name', importedName.trim())
    },
    [form]
  )

  const handleSubmit = async (values: RouteRequest) => {
    if (plannerBusy) return
    if (isCreateMode) {
      if (sourceMode === 'gpx' && !gpxFile) {
        setError(t('routes.create.validation.fileRequired'))
        return
      }
      if (sourceMode === 'planner' && plannerPoints.length < 2) {
        setError(t('routes.create.validation.pointsRequired'))
        return
      }
    }

    setError(null)

    // The planner's track goes as its editing state (the server derives the track from it), or as
    // points past the bounds of the state; nothing when the route was not touched. Never both.
    const track =
      sourceMode === 'planner'
        ? plannerPayload(plannerRef.current?.snapshot(), isCreateMode)
        : undefined

    let saved: void | boolean
    try {
      saved = await onSubmit(
        {
          ...values,
          points: track?.points,
          plannerState: track?.plannerState,
          // Only when the user touched the route points: absent, the server keeps them
          waypoints: track?.waypoints,
        },
        // The file chosen in the GPX tab, or the one imported in the planner and left untouched
        sourceMode === 'gpx' ? gpxFile || undefined : track?.file
      )
    } catch (e) {
      // Not saved, nothing dropped: the drawing stays in the form, for a GPX import or next month
      if (quotaRefusal.offer(e)) return
      throw e
    }
    // Only once the save went through: a failed or refused save did not drop anything
    if (saved !== false && track?.tooLarge) {
      notifications.show({ message: t('planner.state.tooLarge'), color: 'yellow' })
    }
  }

  // `sourceMode` is only ever 'planner' when the quota had room or the route is being edited: on
  // opening (above) or through a button a spent quota disables on a creation. A quota spent while the planner is open must not take it away —
  // its refusal dialog lives in it, and so does the drawing (docs/LEDGER_*.md BILL-12).
  const showPlanner = plannerOpen && sourceMode === 'planner'

  // Read by the page's leave guard at navigation time, never while rendering.
  useEffect(() => {
    if (!dirtyRef) return
    dirtyRef.current = () => {
      // A proposal handed over (generator, retouch) is work too, until it is saved.
      if (form.isDirty() || gpxFile !== null || initialGenerated) return true
      if (!showPlanner) return false
      const snapshot = plannerRef.current?.snapshot()
      return !!snapshot && (snapshot.dirty || snapshot.waypoints !== undefined)
    }
  })

  const actions = (
    <>
      {showCancelButton && (
        <Button variant="default" onClick={onCancel} disabled={isPending}>
          {cancelButtonText || t('actions.cancelAction')}
        </Button>
      )}
      <Button
        type="submit"
        disabled={
          isPending ||
          !form.isValid() ||
          plannerBusy ||
          (isCreateMode && sourceMode === 'gpx' && !gpxFile) ||
          (isCreateMode && sourceMode === 'planner' && plannerPoints.length < 2)
        }
        loading={isPending}
      >
        {submitButtonText || t('routes.create.submit')}
      </Button>
    </>
  )

  return (
    <form
      onSubmit={(event) => {
        // A React event bubbles through portals: in CreateRouteModal, this form sits inside the
        // ride's or the trip's own <form>, which would be submitted too — creating the ride.
        event.stopPropagation()
        form.onSubmit(handleSubmit)(event)
      }}
    >
      <Stack>
        {error && <Alert color="red">{error}</Alert>}
        {generatedDropped && (
          <Alert color="yellow" variant="light">
            <Stack gap={4}>
              <Text size="sm">{t('routes.create.generatedDropped')}</Text>
              {quotaMessage}
            </Stack>
          </Alert>
        )}
        {quotaRefusal.modal}
        {isCreateMode && plannerOpen && (
          <RouteGeneratorModal
            opened={generatorOpen}
            onClose={() => setGeneratorOpen(false)}
            team={team}
            onUse={useGenerated}
          />
        )}

        {/* Route Source - Mode selector */}
        {plannerOpen && (
          <Stack gap="xs">
            <Text size="sm" fw={500}>
              {t('routes.create.form.sourceMode')}{' '}
              {isCreateMode && (
                <Text span c="red">
                  *
                </Text>
              )}
            </Text>
            <Group gap="xs">
              <Button
                variant={sourceMode === 'gpx' && gpxFile ? 'filled' : 'default'}
                leftSection={<IconFileImport size={16} />}
                onClick={gpxPicker.open}
              >
                {t('routes.create.form.sourceModeGpx')}
              </Button>
              <Button
                variant={sourceMode === 'planner' ? 'filled' : 'default'}
                disabled={quotaSpent && isCreateMode}
                onClick={() => {
                  setSourceMode('planner')
                  setDrawRequest((n) => n + 1)
                }}
              >
                {t('routes.create.form.sourceModePlanner')}
              </Button>
              {isCreateMode && (
                <Button
                  variant="default"
                  disabled={quotaSpent}
                  onClick={() => setGeneratorOpen(true)}
                >
                  {t('routes.create.form.sourceModeGenerator')}
                </Button>
              )}
            </Group>
            {/* Said once: in the alert of a dropped proposal, or here */}
            {!generatedDropped && quotaMessage}
          </Stack>
        )}

        {/* GPX file: the hidden input both buttons open, then the file chosen */}
        {gpxPicker.input}
        {!plannerOpen && !gpxFile && (
          <Stack gap={4} align="flex-start">
            <Button
              variant="default"
              leftSection={<IconFileImport size={16} />}
              onClick={gpxPicker.open}
            >
              {t('routes.create.form.sourceModeGpx')}
            </Button>
            <Text size="xs" c="dimmed">
              {t('routes.create.form.gpxFileHint')}
            </Text>
          </Stack>
        )}
        {!showPlanner && gpxFile && (
          <GpxFileCard
            file={gpxFile}
            onChange={gpxPicker.open}
            onRemove={() => handleFileChange(null)}
          />
        )}

        {/* Route Planner */}
        {showPlanner && (
          <Box>
            <Text size="sm" fw={500} mb="xs" px="md">
              {t('routes.create.form.plannerLabel')}{' '}
              {isCreateMode && (
                <Text span c="red">
                  *
                </Text>
              )}
            </Text>
            <RoutePlannerField
              plannerRef={plannerRef}
              initialState={initialPlannerState}
              // A generated route is extended with the profile it was generated for (MOB-233)
              initialProfile={
                initialProfile ?? (initialGenerated && practiceRouterProfile(initialGenerated.type))
              }
              initialWaypoints={initialWaypoints}
              initialWaypointsTotal={initialDistance}
              onPointsChange={setPlannerPoints}
              initialTrack={initialTrack}
              initialAscend={initialAscend}
              teamSlug={team.slug}
              teamLocation={team.geometry?.coordinates as [number, number] | undefined}
              title={name}
              onFullscreenChange={onPlannerFullscreenChange}
              onBusyChange={setPlannerBusy}
              onImportName={handleImportName}
              openRequest={drawRequest}
              importRequest={importRequest}
              onImportHandled={handleImportHandled}
            />
            {plannerPoints.length > 0 && !isCoarse && (
              <Text size="sm" c="dimmed" mt="xs" px="md">
                {t('routes.create.form.pointCount', { count: plannerPoints.length })}
              </Text>
            )}
          </Box>
        )}

        {/* Name */}
        <TextInput
          label={
            <>
              {t('routes.create.form.name')}{' '}
              <Text span c="red">
                *
              </Text>
            </>
          }
          placeholder={t('routes.create.form.name')}
          {...form.getInputProps('name')}
        />
        {sourceMode === 'gpx' && nameCandidates.length > 0 && (
          <Group gap="xs" mt={-8}>
            <Text size="xs" c="dimmed">
              {t('routes.create.form.nameSuggestions')}
            </Text>
            {nameCandidates.map((candidate) => (
              <Badge
                key={candidate}
                component="button"
                type="button"
                variant={candidate === name ? 'filled' : 'light'}
                style={{ cursor: 'pointer', textTransform: 'none' }}
                onClick={() => form.setFieldValue('name', candidate)}
              >
                {candidate}
              </Badge>
            ))}
          </Group>
        )}

        {/* Slug Editor (only in edit mode) */}
        {currentSlug && onSlugChange && (
          <SlugEditor
            currentSlug={currentSlug}
            baseUrl={paths.route(teamSlug, '')}
            onSlugChange={onSlugChange}
            disabled={!canEditSlug}
          />
        )}

        {/* Description */}
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('form.description')}
          </Text>
          <MediaEditor
            value={form.values.media}
            onChange={(val) => form.setFieldValue('media', val)}
            placeholder={t('form.description')}
            minHeight="150px"
            disabled={isPending}
            ariaLabel={t('form.description')}
            teamSlug={teamSlug}
          />
        </Stack>

        {/* Surface Type */}
        <Stack gap={4}>
          <Select
            label={t('routes.create.form.surfaceType')}
            value={form.values.surfaceType}
            onChange={(val) => form.setFieldValue('surfaceType', val as SurfaceType)}
            data={[
              { value: SurfaceType.ROAD, label: t(SURFACE_TYPE_LABEL_KEYS.ROAD) },
              { value: SurfaceType.GRAVEL, label: t(SURFACE_TYPE_LABEL_KEYS.GRAVEL) },
              { value: SurfaceType.MTB, label: t(SURFACE_TYPE_LABEL_KEYS.MTB) },
              { value: SurfaceType.MIXED, label: t(SURFACE_TYPE_LABEL_KEYS.MIXED) },
            ]}
          />
          {suggestion && (
            <Group gap="xs" wrap="wrap">
              <Badge
                component="button"
                type="button"
                variant="light"
                color={SURFACE_TYPE_COLORS[suggestion]}
                style={{ cursor: 'pointer' }}
                onClick={() => form.setFieldValue('surfaceType', suggestion)}
                data-testid="route-surface-type-suggestion"
              >
                {t('routes.surfaceTypeSuggestion.label', {
                  type: t(SURFACE_TYPE_LABEL_KEYS[suggestion]),
                })}
              </Badge>
              <Text size="xs" c="dimmed">
                {t('routes.surfaceTypeSuggestion.hint')}
              </Text>
            </Group>
          )}
        </Stack>

        {/* Kept out of the team route generator (WEB-179) */}
        <Checkbox
          label={t('routes.create.form.excludedFromGenerator')}
          description={t('routes.create.form.excludedFromGeneratorHint')}
          {...form.getInputProps('excludedFromGenerator', { type: 'checkbox' })}
          disabled={isPending}
        />

        {/* Visibility */}
        <TagPicker
          teamSlug={teamSlug}
          type="ROUTE"
          value={form.values.tagIds}
          onChange={(ids) => form.setFieldValue('tagIds', ids)}
          disabled={isPending}
        />

        <VisibilitySelector
          allowed={allowedVisibilities ?? allowedVisibilitiesFor(team, 'route')}
          value={form.values.visibility}
          onChange={(v) => form.setFieldValue('visibility', v)}
          error={form.errors.visibility}
          teamPrivate={team.visibility === Visibility.TEAM}
          disabled={isPending}
        />

        {/* Submit Buttons */}
        {stickyActions ? (
          <StickyActions in="modal">
            <Group justify="flex-end">{actions}</Group>
          </StickyActions>
        ) : (
          <Group justify="flex-end" pt="md">
            {actions}
          </Group>
        )}
      </Stack>
    </form>
  )
}
