import type { CSSProperties } from 'react'
import { Box, type MantineRadius } from '@mantine/core'
import { IconRoute } from '@tabler/icons-react'
import type { TrackExtentDto } from '@/api/dto'
import { sizedUrl, widthSrcSet } from '@/lib/imageSrcSet'
import { MAP_WIDTHS, MAX_MAP_RATIO, mapFrame, mapSizes } from '@/lib/mapThumbnail'
import classes from './MapThumbnail.module.css'

interface MapThumbnailProps {
  /** `{size}` URL template of the square picture. */
  url: string
  /** Where its tracks are; absent for a picture not redrawn yet, which then covers the box. */
  extent?: TrackExtentDto
  alt: string
  /** Rendered width of the box, as a `sizes` attribute: px or vw, conditions allowed. */
  sizes: string
  /** Width of the box: its container's by default. */
  width?: number
  /**
   * Height of the box, in px; absent, the box is square. It grows past it when the box gets wider
   * than `MAX_MAP_RATIO`: beyond, the map could not fill it around the whole tracks.
   */
  height?: number
  /** A `CardDayOverlay` is laid on the picture: the tracks stay clear of it. */
  overlay?: boolean
  radius?: MantineRadius
  /** See `CardImage.priority`. */
  priority?: boolean
}

type BoxProps = Pick<MapThumbnailProps, 'width' | 'height' | 'radius'>

/** The box of the picture, shared with its placeholder: one becomes the other without a jump. */
function boxStyle({ width, height, radius }: BoxProps): CSSProperties {
  return {
    // Not `width: 100%`: through the ratio, `minHeight` would then ask the parent for a minimum
    // width (160 px × 3.5 = 560 px), and a card in a grid would spill over the next one.
    width: width ?? 0,
    minWidth: width ?? '100%',
    minHeight: height,
    aspectRatio: height === undefined ? 1 : MAX_MAP_RATIO,
    borderRadius: radius && `var(--mantine-radius-${radius})`,
  }
}

/**
 * A route's map in a box of any shape up to `MAX_MAP_RATIO`: every track whole, map up to the edges.
 * The one way to show a map thumbnail (docs/LEDGER_*.md WEB-290).
 */
export function MapThumbnail({
  url,
  extent,
  alt,
  sizes,
  width,
  height,
  overlay,
  radius,
  priority = false,
}: MapThumbnailProps) {
  const { side, shift } = mapFrame('100cqw', '100cqh', extent, overlay)
  return (
    <Box
      className={classes.box}
      data-testid="map-thumbnail"
      style={boxStyle({ width, height, radius })}
    >
      <img
        className={classes.picture}
        // `sizes` and `srcSet` before `src`: Safari would fetch `src` first otherwise.
        sizes={mapSizes(sizes, height, extent, overlay)}
        srcSet={widthSrcSet(url, MAP_WIDTHS)}
        src={sizedUrl(url, 1024)}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        style={{ width: side, top: `calc(50% + ${shift})` }}
      />
    </Box>
  )
}

/**
 * The place of a route's map not drawn yet: it is drawn after the save and arrives through the
 * THUMBNAIL signal (docs/LEDGER_*.md OPS-78). It says nothing of a drawing in progress, the picture
 * may also be missing for good.
 */
export function MapThumbnailPlaceholder(props: BoxProps) {
  return (
    <Box
      className={`${classes.box} ${classes.placeholder}`}
      data-testid="map-thumbnail-placeholder"
      aria-hidden
      style={boxStyle(props)}
    >
      <IconRoute size={24} color="var(--mantine-color-dimmed)" />
    </Box>
  )
}
