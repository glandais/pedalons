import { useTranslation } from 'react-i18next'
import { Badge, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { IconArrowsMaximize, IconArrowUp } from '@tabler/icons-react'
import type { RouteDto } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { geoPointOf, routeGap } from '@/lib/rideRouteGap'
import { useFormattedDate } from '@/utils/dateFormat'
import { RouteThumbnail } from '../../route/RouteThumbnail'
import type { SheetRouteContext } from '../../route/choice/useRouteGestures'
import { RouteGapNotice } from '../RouteGapNotice'
import { ROUTE_WIND_VERDICT_COLORS } from '@/lib/badgeColors.generated'
import { lastRidden, windVerdict } from './sheetRoutes'

interface SheetRouteRowProps {
  route: RouteDto
  /** What the row reads of the ride: the sheet's context, or the programme's (WEB-254). */
  context: Pick<
    SheetRouteContext,
    'start' | 'end' | 'wind' | 'canSortByLastUsed' | 'host' | 'openEnd'
  >
  /** The route the target has now: marked, and not offered again. */
  current: boolean
  onUse: (route: RouteDto) => void
  /** A creation is under way: the groups must not change under it. */
  disabled?: boolean
  /** The least height of « Utiliser »; the button's own by default. */
  useButtonMih?: number
}

/** A route of the team in the choice panel: where it stands against the ride (last ridden, wind, gaps), and « Utiliser ». */
export function SheetRouteRow({
  route,
  context,
  current,
  onUse,
  disabled,
  useButtonMih,
}: SheetRouteRowProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const { formatDate } = useFormattedDate()

  const ridden = lastRidden(route.lastUsedAt, Date.now(), context.canSortByLastUsed)
  const riddenText = !ridden
    ? undefined
    : ridden.kind === 'never'
      ? t('rides.sheet.ridden.never')
      : ridden.kind === 'future'
        ? t('rides.sheet.ridden.future', { date: formatDate(ridden.date) })
        : ridden.kind === 'thisWeek'
          ? t('rides.sheet.ridden.thisWeek')
          : ridden.kind === 'overYear'
            ? t('rides.sheet.ridden.overYear')
            : t('rides.sheet.ridden.weeks', { count: ridden.weeks })
  const verdict = windVerdict(route.windDirection, context.wind)
  const gap = routeGap(
    { start: context.start, end: context.end },
    {
      start: geoPointOf(route.start),
      // Nothing to compare the end to: not a loop (`openEnd`)
      end: context.openEnd ? undefined : geoPointOf(route.end),
    }
  )

  return (
    <Paper
      withBorder
      p="sm"
      radius="md"
      data-testid={`sheet-panel-row-${route.slug}`}
      style={current ? { borderColor: 'var(--mantine-primary-color-filled)' } : undefined}
    >
      <Group wrap="nowrap" align="flex-start" gap="sm">
        <RouteThumbnail
          size="sm"
          thumbnailLightUrl={route.media?.assets?.thumbnailLight?.imageUrl}
          thumbnailDarkUrl={route.media?.assets?.thumbnailDark?.imageUrl}
          fallbackUrl={route.thumbnailUrl}
          extent={route.thumbnailExtent}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} truncate>
            {route.name}
          </Text>
          <Group gap="sm" wrap="wrap">
            <Group gap={4} wrap="nowrap">
              <IconArrowsMaximize size={14} />
              <Text size="xs" c="dimmed">
                {distance(route.distance)}
              </Text>
            </Group>
            <Group gap={4} wrap="nowrap">
              <IconArrowUp size={14} />
              <Text size="xs" c="dimmed">
                {elevation(route.elevationGain)}
              </Text>
            </Group>
            {riddenText && (
              <Text size="xs" c="dimmed">
                {riddenText}
              </Text>
            )}
            {verdict && (
              <Badge
                size="sm"
                variant="light"
                color={ROUTE_WIND_VERDICT_COLORS[verdict]}
                data-testid={`sheet-panel-row-${route.slug}-wind`}
              >
                {t(`rides.sheet.wind.${verdict}`)}
              </Badge>
            )}
          </Group>
          <RouteGapNotice variant="short" gap={gap} host={context.host} />
        </Stack>
        {current ? (
          <Badge variant="light" size="sm">
            {t('rides.sheet.panel.current')}
          </Badge>
        ) : (
          <Button
            size="xs"
            variant="light"
            mih={useButtonMih}
            disabled={disabled}
            aria-label={t('rides.sheet.panel.useNamed', { name: route.name })}
            data-testid={`sheet-panel-use-${route.slug}`}
            onClick={() => onUse(route)}
          >
            {t('rides.sheet.panel.use')}
          </Button>
        )}
      </Group>
    </Paper>
  )
}
