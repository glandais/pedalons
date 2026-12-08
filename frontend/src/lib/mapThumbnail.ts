import type { TrackExtentDto } from '@/api/dto'

/**
 * The framing of the server's square map thumbnails (docs/LEDGER_*.md WEB-290): the picture has
 * spare map around its tracks, and the API says which part of it they take (`TrackExtentDto`). The
 * picture is drawn as large as the box allows with that part whole, centred, and clipped.
 */

/** The widest box the map fills around the whole tracks: `MapThumbnailRenderer.MAX_RATIO`. */
export const MAX_MAP_RATIO = 3.5

/** Candidate widths of the whole square picture; the largest the server draws is 2688 px. */
export const MAP_WIDTHS = [128, 256, 384, 512, 768, 1024, 1536, 2048, 2688] as const

/** A thumbnail not redrawn yet says nothing of its tracks: the picture then covers the box. */
const WHOLE: TrackExtentDto = { width: 1, height: 1 }

/**
 * What `CardDayOverlay` covers: the 60 × 72 day box 16 px in, with a little air, and as much on the
 * right for the pill and the menu.
 */
const OVERLAY_SIDE = 80
const OVERLAY_TOP = 96

export interface MapFrame {
  /** Side of the square picture. */
  side: string
  /** How far under the middle of the box its own middle is. */
  shift: string
}

/**
 * The picture in a box of `width` × `height`, all of them CSS lengths. It never goes under the box:
 * no empty band, whatever the box.
 *
 * `overlay`: the tracks stay clear of the day box. Under it when the box is high enough for the map
 * to fill it that way, else between the two sides. The two `clamp` are that condition: one is 0 and
 * the other its full length, according to the sign of `fits`.
 */
export function mapFrame(
  width: string,
  height: string,
  extent: TrackExtentDto = WHOLE,
  overlay = false
): MapFrame {
  const side = (w: string, h: string) =>
    `max(${width}, ${height}, min(${w} / ${extent.width}, ${h} / ${extent.height}))`
  if (!overlay) return { side: side(width, height), shift: '0px' }
  const fits = `((${height} - ${OVERLAY_TOP}px) * ${MAX_MAP_RATIO} - ${width}) * 1000`
  const shift = `clamp(0px, ${fits}, ${OVERLAY_TOP / 2}px)`
  const beside = `clamp(0px, ${fits} * -1, ${OVERLAY_SIDE}px)`
  return { side: side(`(${width} - 2 * ${beside})`, `(${height} - 2 * ${shift})`), shift }
}

/**
 * The `sizes` of the picture from those of its box, a list such as `CARD_GRID_SIZES`: each length is
 * the box's width, the picture is larger than it.
 */
export function mapSizes(
  boxSizes: string,
  height: number | undefined,
  extent?: TrackExtentDto,
  overlay?: boolean
): string {
  return boxSizes
    .split(', ')
    .map((entry) => {
      const cut = entry.lastIndexOf(' ') + 1
      const width = entry.slice(cut)
      // As the box itself: square without a height, never wider than MAX_MAP_RATIO.
      const boxHeight =
        height === undefined ? width : `max(${height}px, ${width} / ${MAX_MAP_RATIO})`
      return `${entry.slice(0, cut)}${mapFrame(width, boxHeight, extent, overlay).side}`
    })
    .join(', ')
}
