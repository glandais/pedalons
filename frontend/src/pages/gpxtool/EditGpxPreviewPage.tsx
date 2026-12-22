import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import type { GeoPoint, PlannerState, WaypointRequest } from '@/api/dto'
import {
  getGetPreviewQueryKey,
  getGetPreviewWeatherQueryKey,
  useUpdatePreview,
} from '@/api/endpoints/gpx-previews/gpx-previews'
import { GpxPreviewEditor } from '@/components/gpxtool/GpxPreviewEditor'
import { useRef } from 'react'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import type { DepartureChange } from '@/components/gpxtool/departure'
import { optionalWallTime } from '@/utils/wallTime'
import { paths } from '@/config/paths'
import { isGpxPlannerEnabled } from '@/config/appConfig'
import { isUnreadOffline, readState } from '@/lib/listQuery'
import { invalidatePlannerQuota } from '@/lib/plannerQuota'
import {
  gpxPreviewFormLeavesTo,
  useGpxPreviewFormData,
  useGpxPreviewPlannerState,
} from './gpxPreviewFormData'
import { GpxPreviewUnavailable } from './GpxPreviewUnavailable'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'

export function EditGpxPreviewPage() {
  const { previewId } = useParams<{ previewId: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  // A drawing, a file or a new departure is not dropped without asking (docs/LEDGER_*.md WEB-213)
  const dirtyRef = useRef<(() => boolean) | null>(null)
  const leaveGuard = useLeaveGuard(() => dirtyRef.current?.() ?? false)
  const queryClient = useQueryClient()

  const previewQuery = useGpxPreviewFormData(previewId)
  const preview = previewQuery.data
  const updateMutation = useUpdatePreview()
  const plannerStateQuery = useGpxPreviewPlannerState(
    previewId,
    isGpxPlannerEnabled() && !!preview?.owned && preview.tracks.length === 1
  )

  // The preview the editor opened on. Once open, nothing takes it away: a state read again is
  // pending once more, and the loading screen would drop the drawing (docs/LEDGER_*.md WEB-397).
  // Whether the saved state was read is kept from then: a later read does not reach the open editor.
  const opened = useRef<{ id: string; stateUnread: boolean } | null>(null)
  const isOpen = !!preview && opened.current?.id === preview.id

  // The planner takes its initial state once, on mounting: the editor waits for the saved state
  if (readState(previewQuery).isLoading || (!isOpen && plannerStateQuery.isLoading)) {
    return <LoadingPage message={t('gpxTools.edit.title')} />
  }

  if (!preview) {
    return <GpxPreviewUnavailable query={previewQuery} />
  }

  const leavesTo = gpxPreviewFormLeavesTo(preview)
  if (leavesTo) {
    return <Navigate to={leavesTo} replace />
  }

  // For want of a network, the editor does not open without the saved state: a redrawn track saved
  // then would replace it for good. A server failure opens on the track, and says so below.
  if (!isOpen && isUnreadOffline(plannerStateQuery)) {
    return (
      <QueryStateBoundary
        isLoading={false}
        isError
        error={plannerStateQuery.error}
        onRetry={() => void plannerStateQuery.refetch()}
        replacesPage
      >
        {null}
      </QueryStateBoundary>
    )
  }
  if (!isOpen) opened.current = { id: preview.id, stateUnread: plannerStateQuery.isError }

  const initialTrack = preview.tracks.length === 1 ? preview.tracks[0].line.coordinates : undefined

  const handleSubmit = async (
    name: string,
    track?: { points?: GeoPoint[]; plannerState?: PlannerState },
    gpxFile?: File,
    waypoints?: WaypointRequest[],
    departure: DepartureChange = {}
  ) => {
    await updateMutation.mutateAsync(
      {
        previewId: preview.id,
        data: {
          preview: {
            name,
            points: track?.points,
            plannerState: track?.plannerState,
            waypoints,
            ...departure,
          },
          gpxFile,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetPreviewQueryKey(preview.id) })
          // The date, the speed or the track moved: the forecast is another one
          queryClient.invalidateQueries({ queryKey: getGetPreviewWeatherQueryKey(preview.id) })
          // A redrawn track counted against the personal quota
          invalidatePlannerQuota(queryClient)
          notifications.show({ message: t('gpxTools.edit.updated'), color: 'green' })
        },
      }
    )
    leaveGuard.release()
    navigate(paths.gpxToolsView(preview.id))
  }

  return (
    <Stack>
      <Stack gap="xs">
        <Title order={1}>{t('gpxTools.edit.title')}</Title>
        <Text c="dimmed">{t('gpxTools.edit.subtitle')}</Text>
      </Stack>

      {opened.current?.stateUnread && (
        <Alert color="yellow" variant="light">
          {t('planner.state.readFailed')}
        </Alert>
      )}

      <GpxPreviewEditor
        initialName={preview.name}
        initialTrack={initialTrack}
        initialAscend={preview.elevationGain}
        initialPlannerState={plannerStateQuery.data?.state}
        initialWaypoints={preview.waypoints}
        initialDistance={preview.distance}
        initialDeparture={{
          departure: preview.departureTimezone
            ? optionalWallTime(preview.departureTime, preview.departureTimezone)
            : undefined,
          averageSpeed: preview.averageSpeed,
        }}
        departureZone={preview.departureTimezone}
        createdAt={preview.createdAt}
        onSubmit={handleSubmit}
        onCancel={() => navigate(paths.gpxToolsView(preview.id))}
        isPending={updateMutation.isPending}
        dirtyRef={dirtyRef}
      />
      {leaveGuard.dialog}
    </Stack>
  )
}
