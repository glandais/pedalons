import { StickyActions } from '@/components/common/StickyActions'
import { useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconFlag } from '@tabler/icons-react'
import { Box, Button, Center, Group, Loader, Menu, Modal, Stack, Text } from '@mantine/core'
import type { GeoPoint, RouterProfile, TeamDetailDto } from '@/api/dto'
import { useGetRoute, useGetRoutePlannerState } from '@/api/endpoints/routes/routes'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { plannerPayload, type PlannerTrackPayload } from '@/lib/plannerSubmit'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { RoutePlannerField, type RoutePlannerHandle } from '../../planner/RoutePlannerField'
import { isUnreadOffline, LIST_REQUEST, readState } from '@/lib/listQuery'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'

interface SheetDrawModalProps {
  opened: boolean
  onClose: () => void
  team: TeamDetailDto
  /**
   * The ride's start place: the map opens there, and a new drawing starts on it (docs/LEDGER_*.md
   * WEB-260). A seeded track keeps its own start.
   */
  start?: GeoPoint
  /**
   * The ride's finish, when it is not its start: « Finir à l'arrivée » adds it at the end. A loop
   * passes none — the planner's own « Retour au départ » closes it (docs/LEDGER_*.md WEB-100).
   */
  finish?: GeoPoint
  profile?: RouterProfile
  title: string
  /**
   * A route whose track the planner opens on, to be finished by hand (docs/LEDGER_*.md WEB-251): what
   * is used is a new route, the seed is never changed.
   */
  seedRouteSlug?: string
  /** « Utiliser ce tracé »: what a form sends of the planner (state, points or the file imported in it). */
  onDone: (payload: PlannerTrackPayload) => void
}

/**
 * The route planner alone, over the ride sheet: draw, then « Utiliser ce tracé ». No route form —
 * the route's name, visibility and surface come from the ride (docs/LEDGER_*.md WEB-250). Closing
 * a drawing asks first.
 */
export function SheetDrawModal({
  opened,
  onClose,
  team,
  start,
  finish,
  profile,
  title,
  seedRouteSlug,
  onDone,
}: SheetDrawModalProps) {
  const { t } = useTranslation()
  const plannerRef = useRef<RoutePlannerHandle>(null)
  const [pointCount, setPointCount] = useState(0)
  const [busy, setBusy] = useState(false)
  // Escape closes every Mantine modal at once: the planner's fullscreen editor and the question
  // above keep it for themselves
  const [plannerFullscreen, setPlannerFullscreen] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const requestClose = () => {
    if (pointCount > 0) setConfirming(true)
    else onClose()
  }

  // After the first leg: before it, the finish would short-cut the whole drawing
  const finishDisabled = pointCount < 2 || busy
  const toFinish = () => {
    if (finish) plannerRef.current?.appendPoint(finish)
  }

  const planner = (seed: Partial<ComponentProps<typeof RoutePlannerField>> = {}) => (
    <RoutePlannerField
      plannerRef={plannerRef}
      onPointsChange={(points) => setPointCount(points.length)}
      onBusyChange={setBusy}
      onFullscreenChange={setPlannerFullscreen}
      initialProfile={profile}
      teamSlug={team.slug}
      teamLocation={
        start ? [start.lng, start.lat] : (team.geometry?.coordinates as [number, number])
      }
      title={title}
      // On a finger the drawing happens in the planner's fullscreen editor, which hides the footer:
      // the same gesture in its « Plus d'actions », under the same rules (docs/LEDGER_*.md WEB-260)
      touchMenuItems={
        finish && (
          <Menu.Item
            leftSection={<IconFlag size={18} />}
            data-testid="sheet-draw-finish-menu"
            disabled={finishDisabled}
            onClick={toFinish}
          >
            {t('rides.sheet.draw.toFinish')}
          </Menu.Item>
        )
      }
      {...seed}
    />
  )

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={opened}
      onClose={requestClose}
      title={title}
      fullScreen
      // Mantine's default modal layer, never above it: on a finger the planner opens its fullscreen
      // editor in a modal of that layer, mounted after this one, which must cover it — at 300 the
      // editor opened under this window and no tap reached its map. Above the panel's drawer (same
      // layer) by mounting after it.
      closeOnEscape={!plannerFullscreen && !confirming}
    >
      <Stack gap="md">
        <Box>
          {seedRouteSlug ? (
            <SeededPlanner teamSlug={team.slug} routeSlug={seedRouteSlug}>
              {(seed) => planner(seed)}
            </SeededPlanner>
          ) : (
            // A single point: no request, nothing to undo; the next click draws the first leg
            planner({ initialStart: start })
          )}
        </Box>
        <Text size="sm" c="dimmed">
          {t('routes.create.form.pointCount', { count: pointCount })}
        </Text>
        <StickyActions in="modal">
          <Group gap="xs" justify="flex-end">
            {/* Never a dead button: absent without a placed finish, or for a loop (docs/LEDGER_*.md WEB-260) */}
            {finish && (
              <Button
                variant="light"
                data-testid="sheet-draw-finish"
                disabled={finishDisabled}
                onClick={toFinish}
              >
                {t('rides.sheet.draw.toFinish')}
              </Button>
            )}
            <Button variant="default" onClick={requestClose}>
              {t('actions.cancelAction')}
            </Button>
            <Button
              data-testid="sheet-draw-use"
              disabled={pointCount < 2 || busy}
              onClick={() => onDone(plannerPayload(plannerRef.current?.snapshot(), true))}
            >
              {t('rides.sheet.draw.use')}
            </Button>
          </Group>
        </StickyActions>
      </Stack>
      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          onClose()
        }}
        title={t('leaveGuard.title')}
        message={t('leaveGuard.message')}
        confirmText={t('leaveGuard.leave')}
        cancelText={t('leaveGuard.stay')}
        zIndex={400}
      />
    </Modal>
  )
}

/**
 * Reads the route the planner starts from: its track, its waypoints and the editing state saved
 * with it (only a member who can edit gets that one; the others open on the track). The planner
 * takes its initial state once, so it waits for them.
 */
function SeededPlanner({
  teamSlug,
  routeSlug,
  children,
}: {
  teamSlug: string
  routeSlug: string
  children: (seed: Partial<ComponentProps<typeof RoutePlannerField>>) => ReactNode
}) {
  const route = useGetRoute(teamSlug, routeSlug, { request: LIST_REQUEST })
  const plannerState = useGetRoutePlannerState(teamSlug, routeSlug, {
    query: {
      enabled: !!route.data?.permissions.canEdit && route.data.tracks.length === 1,
      staleTime: 0,
      gcTime: 0,
      retry: false,
      refetchOnWindowFocus: false,
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    request: { skipErrorToast: true },
  })
  // Once open, the planner stays: a later read must not take the drawing away
  const key = `${teamSlug}/${routeSlug}`
  const opened = useRef<string | null>(null)
  if (opened.current !== key) {
    const routeRead = readState(route)
    if (routeRead.isLoading || plannerState.isLoading) {
      return (
        <Center py="xl">
          <Loader />
        </Center>
      )
    }
    // Without the route, or for want of a network without its saved state, the planner would open
    // empty or without that state, and say nothing (docs/LEDGER_*.md WEB-397).
    const missing =
      routeRead.isError && !route.data
        ? route
        : isUnreadOffline(plannerState)
          ? plannerState
          : undefined
    if (missing) {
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
    opened.current = key
  }
  const data = route.data
  return children({
    initialTrack: data?.tracks.length === 1 ? data.tracks[0].line.coordinates : undefined,
    initialWaypoints: data?.waypoints,
    initialState: plannerState.data?.state,
  })
}
