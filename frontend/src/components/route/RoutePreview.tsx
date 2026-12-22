import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconArrowsMaximize, IconArrowUp } from '@tabler/icons-react'
import { Box, Flex, Paper, Group, Text, Stack, Loader } from '@mantine/core'
import { useGetRoute } from '@/api/endpoints/routes/routes'
import type { RouteDetailDto } from '@/api/dto'
import { MapThumbnail, MapThumbnailPlaceholder } from '@/components/common/MapThumbnail'
import { useUnits } from '@/hooks/useUnits'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'

interface RoutePreviewProps {
  routeSlug: string
  teamSlug: string
  /** Buttons on the card's right (open, edit, remove: `RouteQuickActions`). */
  actions?: ReactNode
}

/** The card of one route, read by its slug: the ride's own route in its form. */
export function RoutePreview({ routeSlug, teamSlug, actions }: RoutePreviewProps) {
  const { data: route, isLoading } = useGetRoute(teamSlug, routeSlug)
  return <RoutePreviewCard route={route} isLoading={isLoading} actions={actions} />
}

interface RoutePreviewCardProps {
  /**
   * The route, already fetched by the parent: a ride's groups read theirs in one `getRoutesBulk`
   * call for the whole loop, never one `getRoute` per row (docs/LEDGER_*.md WEB-239).
   */
  route: RouteDetailDto | undefined
  isLoading: boolean
  /**
   * Buttons on the card's right, shown in every state — a route not found must still be
   * removable (docs/LEDGER_*.md WEB-240).
   */
  actions?: ReactNode
  /** The thumbnail across the whole card, above the figures (the ride sheet's blocks). */
  large?: boolean
}

/** A route's card: its thumbnail, name, distance and elevation gain, and its actions. */
export function RoutePreviewCard({
  route,
  isLoading,
  actions,
  large = false,
}: RoutePreviewCardProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const colorScheme = useResolvedColorScheme()

  const loading = (
    <Group gap="xs">
      <Loader size="sm" />
      <Text size="sm" c="dimmed">
        {t('loading')}
      </Text>
    </Group>
  )
  const notFound = (
    <Text size="sm" c="red">
      {t('routes.preview.notFound')}
    </Text>
  )
  const { thumbnailLight, thumbnailDark } = route?.media.assets ?? {}
  // The other tone rather than no map
  const picture =
    colorScheme === 'dark' ? (thumbnailDark ?? thumbnailLight) : (thumbnailLight ?? thumbnailDark)
  const thumbnail = ({ sizes, ...box }: { width?: number; height?: number; sizes: string }) =>
    route &&
    (picture?.imageUrl ? (
      <MapThumbnail
        url={picture.imageUrl}
        extent={picture.trackExtent}
        alt={route.name}
        radius="sm"
        sizes={sizes}
        {...box}
      />
    ) : (
      <MapThumbnailPlaceholder radius="sm" {...box} />
    ))

  // Without actions, a loading or missing route is a line of text, as it always was
  if (!actions && (isLoading || !route)) return isLoading ? loading : notFound

  return (
    <Paper withBorder p="sm" bg="var(--mantine-color-body)">
      {large && route && !isLoading && (
        <Box mb="sm">{thumbnail({ height: 200, sizes: '(min-width: 48em) 50vw, 100vw' })}</Box>
      )}
      {/* On a phone the actions go under the name: three 44 px targets would leave it no room */}
      <Flex gap={{ base: 'xs', sm: 'md' }} align="center" wrap={{ base: 'wrap', sm: 'nowrap' }}>
        {isLoading ? (
          <Box style={{ flex: 1 }}>{loading}</Box>
        ) : !route ? (
          <Box style={{ flex: 1 }}>{notFound}</Box>
        ) : (
          <>
            {!large && thumbnail({ width: 64, sizes: '64px' })}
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
          </>
        )}
        {actions && (
          <Group
            gap={4}
            wrap="nowrap"
            justify="flex-end"
            w={{ base: '100%', sm: 'auto' }}
            style={{ flexShrink: 0, alignSelf: 'flex-start' }}
          >
            {actions}
          </Group>
        )}
      </Flex>
    </Paper>
  )
}
