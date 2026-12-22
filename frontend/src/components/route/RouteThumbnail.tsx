import { Box } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import type { RouteDto, TrackExtentDto } from '@/api/dto'
import { MapThumbnail, MapThumbnailPlaceholder } from '@/components/common/MapThumbnail'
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

  // The reader's scheme, else the other one: a map in the wrong tone beats no map
  const selectedUrl =
    (colorScheme === 'dark' ? thumbnailDarkUrl : thumbnailLightUrl) ??
    fallbackUrl ??
    thumbnailLightUrl ??
    thumbnailDarkUrl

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
      {selectedUrl ? (
        <MapThumbnail
          url={selectedUrl}
          extent={extent}
          alt={t('routes.thumbnail.alt')}
          sizes={`${pixelSize}px`}
        />
      ) : (
        <MapThumbnailPlaceholder />
      )}
    </Box>
  )
}

/** A route's map across its card in the route pickers, in the reader's scheme; none yet, its place. */
export function RoutePickerBanner({ route }: { route: RouteDto }) {
  const colorScheme = useResolvedColorScheme()
  const { thumbnailLight, thumbnailDark } = route.media.assets
  const url =
    (colorScheme === 'dark' ? thumbnailDark : thumbnailLight)?.imageUrl ??
    route.thumbnailUrl ??
    (thumbnailLight ?? thumbnailDark)?.imageUrl
  if (!url) return <MapThumbnailPlaceholder height={128} radius="sm" />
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
