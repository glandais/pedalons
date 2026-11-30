import { useTranslation } from 'react-i18next'
import { IconArrowsMaximize, IconArrowUp } from '@tabler/icons-react'
import { Paper, Group, Text, Image, Stack, Loader } from '@mantine/core'
import { useGetRoute } from '@/api/endpoints/routes/routes'
import type { RouteDetailDto } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'

interface RoutePreviewProps {
  routeSlug: string
  teamSlug: string
}

/** The card of one route, read by its slug: the ride's own route in its form. */
export function RoutePreview({ routeSlug, teamSlug }: RoutePreviewProps) {
  const { data: route, isLoading } = useGetRoute(teamSlug, routeSlug)
  return <RoutePreviewCard route={route} isLoading={isLoading} />
}

interface RoutePreviewCardProps {
  /**
   * The route, already fetched by the parent: a ride's groups read theirs in one `getRoutesBulk`
   * call for the whole loop, never one `getRoute` per row (docs/LEDGER_*.md WEB-239).
   */
  route: RouteDetailDto | undefined
  isLoading: boolean
}

/** A route's card: its thumbnail, name, distance and elevation gain. */
export function RoutePreviewCard({ route, isLoading }: RoutePreviewCardProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const colorScheme = useResolvedColorScheme()

  if (isLoading)
    return (
      <Group gap="xs">
        <Loader size="sm" />
        <Text size="sm" c="dimmed">
          {t('loading')}
        </Text>
      </Group>
    )

  if (!route)
    return (
      <Text size="sm" c="red">
        {t('routes.preview.notFound')}
      </Text>
    )

  return (
    <Paper withBorder p="sm" bg="var(--mantine-color-body)">
      <Group wrap="nowrap">
        <Image
          src={(colorScheme === 'dark'
            ? route.media.assets.thumbnailDark
            : route.media.assets.thumbnailLight
          )?.imageUrl?.replace('{size}', '128')}
          alt={route.name}
          w={64}
          h={64}
          fit="cover"
          radius="sm"
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={500} truncate>
            {route.name}
          </Text>
          <Group>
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
          </Group>
        </Stack>
      </Group>
    </Paper>
  )
}
