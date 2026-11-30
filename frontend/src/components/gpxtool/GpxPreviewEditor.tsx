import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { useMediaMatch } from '@/hooks/useResponsive'
import { Alert, Box, Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { IconFileImport } from '@tabler/icons-react'
import type { GeoPoint, PlannerState, WaypointDto, WaypointRequest } from '@/api/dto'
import { notifications } from '@mantine/notifications'
import { plannerPayload } from '@/lib/plannerSubmit'
import { RoutePlannerField, type RoutePlannerHandle } from '../planner/RoutePlannerField'
import { usePlannerQuotaRefusal } from '../planner/usePlannerQuotaRefusal'
import { isGpxPlannerEnabled } from '@/config/appConfig'
import { DepartureFields } from './DepartureFields'
import { departureChange, type DepartureChange, type DepartureValue } from './departure'
import { GpxFileCard } from '../route/GpxFileChoice'
import { useGpxFilePicker } from '../route/useGpxFilePicker'

type SourceMode = 'gpx' | 'planner'

interface GpxPreviewEditorProps {
  initialName: string
  /** Existing track ([lng, lat, ele, dist][]); enables the planner when the preview has one track. */
  initialTrack?: number[][]
  /** D+ (m) stored for `initialTrack`. */
  initialAscend?: number
  /** The saved editing state of the preview (control points, pieces): the planner opens on it. */
  initialPlannerState?: PlannerState
  /** The route points saved with the preview: the planner opens with them (WEB-100, C3e). */
  initialWaypoints?: WaypointDto[]
  /** Length (m) stored with the preview: the distances of `initialWaypoints` were measured on it. */
  initialDistance?: number
  /** The departure saved with the preview (date as the clock at the track's start, speed in km/h). */
  initialDeparture?: DepartureValue
  /** The zone the server found for the track's start; unknown before the first save with a date. */
  departureZone?: string
  /** For the purge bound of the date picker; now at creation. */
  createdAt?: string
  /** Create-from-scratch: planner on an empty map, no GPX upload, no source toggle. */
  create?: boolean
  /**
   * `track` is set when the planner's route is to be saved: its editing state, or its points past
   * the bounds of the state. Absent for a rename, which leaves the track as it is.
   * `waypoints` is the complete list of the route points, present only when the user touched them
   * (alone, it leaves the track as it is).
   * `departure` holds only what the person changed in the departure fields (see `departureChange`).
   */
  onSubmit: (
    name: string,
    track?: { points?: GeoPoint[]; plannerState?: PlannerState },
    gpxFile?: File,
    waypoints?: WaypointRequest[],
    departure?: DepartureChange
  ) => void | Promise<void>
  onCancel: () => void
  isPending: boolean
  /**
   * Filled with a probe the page's leave guard reads when a navigation happens: whether anything
   * would be lost — the name, a chosen file, the departure, a drawn track (docs/LEDGER_*.md WEB-213).
   */
  dirtyRef?: MutableRefObject<(() => boolean) | null>
}

/**
 * Editor for a GPX preview: rename it and, optionally, redraw its track with the planner or replace
 * it with a fresh GPX upload. A lighter cousin of {@link RouteEditor} — a preview has no team, media,
 * surface type or visibility, so only the name and the track are editable.
 *
 * <p>In {@code create} mode there is no existing preview: the planner starts on an empty map and is
 * the only source (no GPX upload, no toggle), so the caller gets planner points back.
 */
export function GpxPreviewEditor({
  initialName,
  initialTrack,
  initialAscend,
  initialPlannerState,
  initialWaypoints,
  initialDistance,
  initialDeparture,
  departureZone,
  createdAt,
  create = false,
  onSubmit,
  onCancel,
  isPending,
  dirtyRef,
}: GpxPreviewEditorProps) {
  const { t } = useTranslation()
  // On a finger the preview card already says how many points there are.
  const isCoarse = useMediaMatch('(pointer: coarse)')

  const [name, setName] = useState(initialName)
  // Same rule as RouteEditor, one level up: the domain decides whether drawing is open at all.
  const canUsePlanner = isGpxPlannerEnabled() && (create || !!initialTrack)
  const [sourceMode, setSourceMode] = useState<SourceMode>(canUsePlanner ? 'planner' : 'gpx')
  const [gpxFile, setGpxFile] = useState<File | null>(null)
  const [plannerPoints, setPlannerPoints] = useState<GeoPoint[]>([])
  // A calculation in flight in the planner: saving now would drop it
  const [plannerBusy, setPlannerBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [departure, setDeparture] = useState<DepartureValue>(initialDeparture ?? {})
  const plannerRef = useRef<RoutePlannerHandle>(null)
  // Bumped by the « draw on the map » button: on a finger it opens the fullscreen editor.
  const [drawRequest, setDrawRequest] = useState(0)
  // A save refused because the personal quota of the GPX tools is spent (docs/LEDGER_*.md BILL-10)
  const quotaRefusal = usePlannerQuotaRefusal()

  const handleFileChange = useCallback(
    (file: File | null) => {
      if (file && !/\.gpx$/i.test(file.name)) {
        setError(t('routes.create.validation.invalidFileType'))
        setGpxFile(null)
        return
      }
      setError(null)
      setGpxFile(file)
    },
    [t]
  )

  // Same as RouteEditor: the button opens the file dialog, a file chosen becomes the source
  // (docs/LEDGER_*.md WEB-236).
  const gpxPicker = useGpxFilePicker((file) => {
    setSourceMode('gpx')
    handleFileChange(file)
  })

  // The planner read a file: it names the track when the name is still empty.
  const handleImportName = useCallback((importedName: string) => {
    setName((current) => (current.trim() ? current : importedName.trim()))
  }, [])

  const nameValid = name.trim().length >= 3

  const handleSubmit = async () => {
    if (!nameValid || plannerBusy) return
    if (create && plannerPoints.length < 2) {
      setError(t('routes.create.validation.pointsRequired'))
      return
    }
    setError(null)
    const payload =
      sourceMode === 'planner' && canUsePlanner
        ? plannerPayload(plannerRef.current?.snapshot(), create)
        : {}
    // The file chosen in the GPX tab, or the one imported in the planner and left untouched
    const file = payload.file ?? (sourceMode === 'gpx' ? gpxFile || undefined : undefined)
    const track =
      payload.plannerState || payload.points
        ? { points: payload.points, plannerState: payload.plannerState }
        : undefined
    try {
      await onSubmit(
        name.trim(),
        track,
        file,
        payload.waypoints,
        departureChange(initialDeparture ?? {}, departure)
      )
    } catch (e) {
      // Not saved, nothing dropped: the drawing stays in the form
      if (quotaRefusal.offer(e)) return
      throw e
    }
    // Only once the save went through: a failed save did not drop anything
    if (payload.tooLarge) {
      notifications.show({ message: t('planner.state.tooLarge'), color: 'yellow' })
    }
  }

  const showPlanner = canUsePlanner && sourceMode === 'planner'

  // Read by the page's leave guard at navigation time, never while rendering.
  useEffect(() => {
    if (!dirtyRef) return
    dirtyRef.current = () => {
      if (name !== initialName || gpxFile !== null) return true
      if (Object.keys(departureChange(initialDeparture ?? {}, departure)).length > 0) return true
      if (!showPlanner) return false
      const snapshot = plannerRef.current?.snapshot()
      return !!snapshot && (snapshot.dirty || snapshot.waypoints !== undefined)
    }
  })

  return (
    <Stack>
      {error && <Alert color="red">{error}</Alert>}
      {quotaRefusal.modal}

      {/* Track source selector — only when editing a single-track preview; hidden when creating
          from scratch, where the planner is the only source. */}
      {canUsePlanner && !create && (
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('routes.create.form.sourceMode')}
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
              onClick={() => {
                setSourceMode('planner')
                setDrawRequest((n) => n + 1)
              }}
            >
              {t('routes.create.form.sourceModePlanner')}
            </Button>
          </Group>
        </Stack>
      )}

      {/* GPX upload — replaces the track when a file is chosen; none chosen renames only. */}
      {!create && gpxPicker.input}
      {!canUsePlanner && !gpxFile && (
        <Stack gap={4} align="flex-start">
          <Button
            variant="default"
            leftSection={<IconFileImport size={16} />}
            onClick={gpxPicker.open}
          >
            {t('routes.create.form.sourceModeGpx')}
          </Button>
          <Text size="xs" c="dimmed">
            {t('gpxTools.edit.gpxFileHint')}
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

      {showPlanner && (
        <Box>
          <Text size="sm" fw={500} mb="xs" px="md">
            {t('routes.create.form.plannerLabel')}
          </Text>
          <RoutePlannerField
            plannerRef={plannerRef}
            initialState={initialPlannerState}
            initialWaypoints={initialWaypoints}
            initialWaypointsTotal={initialDistance}
            onPointsChange={setPlannerPoints}
            initialTrack={initialTrack}
            initialAscend={initialAscend}
            title={name}
            onBusyChange={setPlannerBusy}
            onImportName={handleImportName}
            openRequest={drawRequest}
          />
          {plannerPoints.length > 0 && !isCoarse && (
            <Text size="sm" c="dimmed" mt="xs" px="md">
              {t('routes.create.form.pointCount', { count: plannerPoints.length })}
            </Text>
          )}
        </Box>
      )}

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
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        error={name.length > 0 && !nameValid ? t('gpxTools.edit.nameTooShort') : undefined}
      />

      <DepartureFields
        value={departure}
        onChange={setDeparture}
        zone={departureZone}
        createdAt={createdAt}
      />

      <Group justify="flex-end" pt="md">
        <Button variant="default" onClick={onCancel} disabled={isPending}>
          {t('actions.cancelAction')}
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={isPending || !nameValid || plannerBusy}
          loading={isPending}
        >
          {t('actions.save')}
        </Button>
      </Group>
    </Stack>
  )
}
