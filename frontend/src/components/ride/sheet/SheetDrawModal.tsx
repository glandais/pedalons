import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Modal, Stack, Text } from '@mantine/core'
import type { GeoPoint, RouterProfile, TeamDetailDto } from '@/api/dto'
import { plannerPayload, type PlannerTrackPayload } from '@/lib/plannerSubmit'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { RoutePlannerField, type RoutePlannerHandle } from '../../planner/RoutePlannerField'

interface SheetDrawModalProps {
  opened: boolean
  onClose: () => void
  team: TeamDetailDto
  /** The ride's start place: the map opens there. */
  start?: GeoPoint
  profile?: RouterProfile
  title: string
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
  profile,
  title,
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

  return (
    <Modal
      opened={opened}
      onClose={requestClose}
      title={title}
      fullScreen
      zIndex={300}
      closeOnEscape={!plannerFullscreen && !confirming}
    >
      <Stack gap="md">
        <Box>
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
          />
        </Box>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('routes.create.form.pointCount', { count: pointCount })}
          </Text>
          <Group gap="xs">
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
        </Group>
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
