import { Box } from '@mantine/core'
import { IconRoute } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { RouteDto, TrackExtentDto } from '@/api/dto'
import { MapThumbnail } from '@/components/common/MapThumbnail'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'

interface RouteThumbnailProps {
  thumbnailLightUrl?: string
  thumbnailDarkUrl?: string
  /** `RouteDto.thumbnailUrl` — light-else-dark, used when no themed variant is available. */
  fallbackUrl?: string
  /** Where the tracks are in the picture, the same for its variants. */
  extent?: TrackExtentDto
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

const sizes = {
  xs: 56,
  sm: 80,
  md: 120,
  lg: 160,
}

export function RouteThumbnail({
  thumbnailLightUrl,
  thumbnailDarkUrl,
  fallbackUrl,
  extent,
  size = 'sm',
}: RouteThumbnailProps) {
  const { t } = useTranslation()
  const colorScheme = useResolvedColorScheme()

  // Pick the right thumbnail based on color scheme, with fallback to legacy
  const selectedUrl = (colorScheme === 'dark' ? thumbnailDarkUrl : thumbnailLightUrl) ?? fallbackUrl

  if (!selectedUrl) {
    return null
  }

  const pixelSize = sizes[size]

  return (
    <Box
      style={{
        width: pixelSize,
        height: pixelSize,
        borderRadius: 'var(--mantine-radius-md)',
        overflow: 'hidden',
        flexShrink: 0,
        border: '1px solid var(--mantine-color-default-border)',
      }}
    >
      <MapThumbnail
        url={selectedUrl}
        extent={extent}
        alt={t('routes.thumbnail.alt')}
        sizes={`${pixelSize}px`}
      />
    </Box>
  )
}

/** A route's map across its card in the route pickers, in the reader's scheme; none, nothing. */
export function RoutePickerBanner({ route }: { route: RouteDto }) {
  const colorScheme = useResolvedColorScheme()
  const { thumbnailLight, thumbnailDark } = route.media.assets
  const url =
    (colorScheme === 'dark' ? thumbnailDark : thumbnailLight)?.imageUrl ?? route.thumbnailUrl
  if (!url) return null
  return (
    <MapThumbnail
      url={url}
      extent={route.thumbnailExtent}
      alt={route.name}
      height={128}
      // One column under `md`, two in the `xl` modal above.
      sizes="(min-width: 62em) 340px, 100vw"
      radius="sm"
    />
  )
}

// Placeholder component for when route data is being loaded
export function RouteThumbnailPlaceholder({ size = 'sm' }: { size?: 'xs' | 'sm' | 'md' | 'lg' }) {
  const pixelSize = sizes[size]

  return (
    <Box
      style={{
        width: pixelSize,
        height: pixelSize,
        borderRadius: 'var(--mantine-radius-md)',
        backgroundColor: 'var(--mantine-color-default-hover)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <IconRoute size={24} color="var(--mantine-color-dimmed)" />
    </Box>
  )
}
