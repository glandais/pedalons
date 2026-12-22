import type { ImageFrame } from './imageFrame.ts'

export type GetGpxPreviewThumbnailParams = {
  /** card: a picture size wide and size × 630/1200 high framed on the tracks, for link previews (size is then capped at 1200); the square when the preview does not know where its tracks are. */
  frame?: ImageFrame
}
