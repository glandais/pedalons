import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Alert, Center, Loader, Modal } from '@mantine/core'
import type { PlannerStateResponse, RouteDetailDto, RouteRequest, TeamDetailDto } from '@/api/dto'
import { SurfaceType } from '@/api/dto'
import { useUpdateRoute } from '@/api/endpoints/routes/routes'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidatePlannerQuota } from '@/lib/plannerQuota'
import { suggestSurfaceType } from '@/lib/trackSurface'
import { useEditRouteFormData } from '@/pages/route/routeFormData'
import { isUnreadOffline } from '@/lib/listQuery'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { useRouteUsagesRefusal } from '@/components/visibility/useVisibilityAlignment'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { RouteEditor } from './RouteEditor'

interface EditRouteModalProps {
  team: TeamDetailDto
  /** The route to edit; null closes the dialog. */
  routeSlug: string | null
  onClose: () => void
  /** A retouch to put in place of the track (« Remplacer le tracé », docs/LEDGER_*.md WEB-242). */
  initialGenerated?: GeneratedHandoff
}

/**
 * The route's edit form in a dialog, over the form that uses the route (a ride's): what
 * `EditRoutePage` does, minus the slug — the ride holds the route by its slug, and a new one would
 * leave it pointing at nothing. A save refreshes every cached view of the route, so the form below
 * shows the new name, distance and track at once (docs/LEDGER_*.md WEB-238).
 */
export function EditRouteModal({
  team,
  routeSlug,
  onClose,
  initialGenerated,
}: EditRouteModalProps) {
  const { t } = useTranslation()
  // Escape closes every Mantine modal at once: not while the planner's fullscreen editor is open
  const [plannerFullscreen, setPlannerFullscreen] = useState(false)
  // Closing asks first when a drawing, a file or a change would be lost (docs/LEDGER_*.md WEB-213)
  const dirtyRef = useRef<(() => boolean) | null>(null)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const requestClose = () => {
    if (dirtyRef.current?.()) setConfirmingClose(true)
    else onClose()
  }

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={!!routeSlug}
      onClose={requestClose}
      title={t('routes.edit.title')}
      fullScreen
      closeOnEscape={!plannerFullscreen && !confirmingClose}
    >
      {routeSlug && (
        <EditRouteForm
          team={team}
          routeSlug={routeSlug}
          initialGenerated={initialGenerated}
          onDone={onClose}
          onCancel={requestClose}
          onPlannerFullscreenChange={setPlannerFullscreen}
          dirtyRef={dirtyRef}
        />
      )}
      <ConfirmDialog
        isOpen={confirmingClose}
        onClose={() => setConfirmingClose(false)}
        onConfirm={() => {
          setConfirmingClose(false)
          onClose()
        }}
        title={t('leaveGuard.title')}
        message={t('leaveGuard.message')}
        confirmText={t('leaveGuard.leave')}
        cancelText={t('leaveGuard.stay')}
      />
    </Modal>
  )
}

interface EditRouteFormProps {
  team: TeamDetailDto
  routeSlug: string
  initialGenerated?: GeneratedHandoff
  onDone: () => void
  onCancel: () => void
  onPlannerFullscreenChange: (fullscreen: boolean) => void
  dirtyRef: React.MutableRefObject<(() => boolean) | null>
}

function EditRouteForm({
  team,
  routeSlug,
  initialGenerated,
  onDone,
  onCancel,
  onPlannerFullscreenChange,
  dirtyRef,
}: EditRouteFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { route: routeQuery, plannerState } = useEditRouteFormData(team.slug, routeSlug)
  const updateRoute = useUpdateRoute()
  // A route used by a ride or a trip seen outside the team cannot go « Équipe » (decision D6)
  const usagesRefusal = useRouteUsagesRefusal(team.slug)
  // The route the editor opened on: a later read does not take it away, nor the drawing with it.
  const opened = useRef<{
    route: RouteDetailDto
    plannerState?: PlannerStateResponse
    stateUnread: boolean
  } | null>(null)
  const loading = routeQuery.isLoading || plannerState.isLoading
  // For want of a network, nothing opens over a missing read: not « introuvable », nor an editor
  // without the saved state, which a redrawn track would replace (docs/LEDGER_*.md WEB-397).
  const unread = isUnreadOffline(routeQuery) || isUnreadOffline(plannerState)
  const ready = !loading && !unread
  if (ready && routeQuery.data && opened.current?.route.id !== routeQuery.data.id) {
    opened.current = {
      route: routeQuery.data,
      plannerState: plannerState.data,
      stateUnread: plannerState.isError,
    }
  }

  // The planner takes its initial state once, on mounting: the editor waits for the saved state
  if (loading && !opened.current) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }
  if (unread && !opened.current) {
    const missing = isUnreadOffline(routeQuery) ? routeQuery : plannerState
    return (
      <QueryStateBoundary
        isLoading={false}
        isError
        error={missing.error}
        onRetry={() => void missing.refetch()}
      >
        {null}
      </QueryStateBoundary>
    )
  }

  const route = ready ? routeQuery.data : opened.current?.route
  const shownPlannerState = ready ? plannerState.data : opened.current?.plannerState
  if (!route || !route.permissions.canEdit) {
    return (
      <Alert color="red" variant="light">
        {t('routes.detail.notFound.message')}
      </Alert>
    )
  }

  const initialTrack = route.tracks.length === 1 ? route.tracks[0].line.coordinates : undefined

  const handleSubmit = async (data: RouteRequest, gpxFile?: File) => {
    try {
      await updateRoute.mutateAsync({
        teamSlug: team.slug,
        routeSlug,
        data: { route: data, gpxFile },
      })
    } catch (error) {
      // Its dialog lists the rides and trips in the way; not saved, nothing dropped
      if (usagesRefusal.offer(error, () => {})) return false
      throw error
    }
    invalidateRouteQueries(queryClient, team.slug, routeSlug)
    // A redrawn track counted against the team's quota
    invalidatePlannerQuota(queryClient, team.slug)
    notifications.show({ message: t('routes.notifications.updated'), color: 'green' })
    onDone()
  }

  return (
    <>
      {opened.current?.stateUnread && (
        <Alert color="yellow" variant="light" mb="md">
          {t('planner.state.readFailed')}
        </Alert>
      )}
      <RouteEditor
        team={team}
        allowedVisibilities={allowedVisibilitiesFor(team, 'route', route.permissions)}
        teamSlug={team.slug}
        initialValues={{
          name: route.name,
          media: route.media,
          surfaceType: route.surfaceType || SurfaceType.ROAD,
          visibility: route.visibility,
          tagIds: route.tags.map((tag) => tag.id),
          excludedFromGenerator: route.excludedFromGenerator ?? false,
        }}
        initialTrack={initialTrack}
        initialAscend={route.elevationGain}
        initialPlannerState={shownPlannerState?.state}
        initialWaypoints={route.waypoints}
        initialDistance={route.distance}
        initialGenerated={initialGenerated}
        suggestedSurfaceType={suggestSurfaceType(route.tracks)}
        onSubmit={handleSubmit}
        onCancel={onCancel}
        isPending={updateRoute.isPending}
        error={updateRoute.error}
        submitButtonText={t('actions.save')}
        onPlannerFullscreenChange={onPlannerFullscreenChange}
        dirtyRef={dirtyRef}
        stickyActions
      />
      {usagesRefusal.dialog}
    </>
  )
}
