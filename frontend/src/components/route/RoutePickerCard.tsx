import { useTranslation } from 'react-i18next'
import { IconArrowsMaximize, IconArrowUp } from '@tabler/icons-react'
import { Button, Group, Image, Paper, Stack, Text } from '@mantine/core'
import type { RouteDto } from '@/api/dto'
import { SurfaceBadge } from '@/components/card/common'
import { RouteGapNotice } from '@/components/ride/RouteGapNotice'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { useUnits } from '@/hooks/useUnits'
import { geoPointOf, metersBetween, routeGap } from '@/lib/rideRouteGap'
import type { RoutePickerContext } from '@/lib/routePickerContext'
import { useFormattedDate } from '@/utils/dateFormat'

interface RoutePickerCardProps {
  route: RouteDto
  context: RoutePickerContext
  selected: boolean
  onChoose: (route: RouteDto) => void
}

/** A route in the ride form's picker: where it starts, when it was last used, how it fits the ride. */
export function RoutePickerCard({ route, context, selected, onChoose }: RoutePickerCardProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const { formatDate } = useFormattedDate()
  const colorScheme = useResolvedColorScheme()

  const routeStart = geoPointOf(route.start)
  const fromStart =
    context.start && routeStart ? metersBetween(context.start, routeStart) : undefined
  const gap = routeGap(
    { start: context.start, end: context.end },
    { start: routeStart, end: geoPointOf(route.end) }
  )

  let lastUsed: string | undefined
  if (route.lastUsedAt) {
    const future = new Date(route.lastUsedAt).getTime() > Date.now()
    lastUsed = t(future ? 'routes.picker.lastUsed.future' : 'routes.picker.lastUsed.past', {
      date: formatDate(route.lastUsedAt),
    })
  } else if (context.canSortByLastUsed) {
    lastUsed = t('routes.picker.lastUsed.never')
  }

  return (
    <Paper
      withBorder
      p="md"
      radius="md"
      data-testid="route-picker-card"
      data-route-slug={route.slug}
      onClick={() => onChoose(route)}
      style={{
        cursor: 'pointer',
        borderWidth: selected ? 2 : undefined,
        borderColor: selected ? 'var(--mantine-primary-color-filled)' : undefined,
        backgroundColor: selected ? 'var(--mantine-primary-color-light)' : undefined,
      }}
    >
      <Stack gap="xs">
        <Image
          src={(colorScheme === 'dark'
            ? route.media.assets.thumbnailDark
            : route.media.assets.thumbnailLight
          )?.imageUrl?.replace('{size}', '256')}
          alt={route.name}
          h={128}
          fit="cover"
          radius="sm"
          loading="lazy"
        />
        <Text fw={500} truncate>
          {route.name}
        </Text>
        <Group gap="sm" wrap="wrap">
          <Group gap={4}>
            <IconArrowsMaximize size={14} />
            <Text size="xs" c="dimmed">
              {distance(route.distance)}
            </Text>
          </Group>
          <Group gap={4}>
            <IconArrowUp size={14} />
            <Text size="xs" c="dimmed">
              {elevation(route.elevationGain)}
            </Text>
          </Group>
          {route.surfaceType && (
            <SurfaceBadge surface={route.surfaceType}>
              {t(`routes.surfaceType.${route.surfaceType}`)}
            </SurfaceBadge>
          )}
        </Group>
        {fromStart !== undefined && (
          <Text size="xs" c="dimmed">
            {t('routes.picker.fromStart', { distance: distance(fromStart) })}
          </Text>
        )}
        {lastUsed && (
          <Text size="xs" c="dimmed">
            {lastUsed}
          </Text>
        )}
        <RouteGapNotice variant="short" gap={gap} />
        <Group justify="flex-end">
          <Button
            size="xs"
            variant={selected ? 'filled' : 'light'}
            onClick={(event) => {
              event.stopPropagation()
              onChoose(route)
            }}
          >
            {t('routes.picker.choose')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  )
}
