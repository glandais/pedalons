import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useUnits } from '@/hooks/useUnits'
import type { RouteGap } from '@/lib/rideRouteGap'
import type { RouteHost } from '../route/choice/routeHost'

interface RouteGapNoticeProps {
  gap: RouteGap | undefined
  /** `full`: one sentence in an alert (the form); `short`: one line per gap (a picker card). */
  variant?: 'full' | 'short'
  /** Under the sentence of the `full` alert: « Recaler l'arrivée » (WEB-242). */
  action?: ReactNode
  /** What the route is for; a ride by default. Only the `short` lines are ever a stage's. */
  host?: RouteHost
}

/** The route starts or ends away from the ride's places: informative, never blocking (WEB-232). */
export function RouteGapNotice({
  gap,
  variant = 'full',
  action,
  host = 'ride',
}: RouteGapNoticeProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  if (!gap) return null

  if (variant === 'short') {
    return (
      <Stack gap={2} data-testid="route-gap-notice">
        {gap.start !== undefined && (
          <Text size="xs" c="orange">
            {t(
              host === 'stage' ? 'trips.sheet.stage.routeStartsAway' : 'rides.routeGap.short.start',
              { distance: distance(gap.start) }
            )}
          </Text>
        )}
        {gap.end !== undefined && (
          <Text size="xs" c="orange">
            {t(
              host === 'stage'
                ? 'trips.sheet.stage.routeEndsAway'
                : gap.endIsLoop
                  ? 'rides.routeGap.short.loop'
                  : 'rides.routeGap.short.end',
              { distance: distance(gap.end) }
            )}
          </Text>
        )}
      </Stack>
    )
  }

  let message: string
  if (gap.start !== undefined && gap.end !== undefined) {
    message = t(gap.endIsLoop ? 'rides.routeGap.startAndLoop' : 'rides.routeGap.startAndEnd', {
      start: distance(gap.start),
      end: distance(gap.end),
    })
  } else if (gap.start !== undefined) {
    message = t('rides.routeGap.start', { start: distance(gap.start) })
  } else {
    message = t(gap.endIsLoop ? 'rides.routeGap.loop' : 'rides.routeGap.end', {
      end: distance(gap.end ?? 0),
    })
  }

  return (
    <Alert
      color="yellow"
      variant="light"
      icon={<IconAlertTriangle size={16} aria-hidden />}
      data-testid="route-gap-notice"
    >
      <Stack gap="xs">
        <Text size="sm">{message}</Text>
        {action}
      </Stack>
    </Alert>
  )
}
