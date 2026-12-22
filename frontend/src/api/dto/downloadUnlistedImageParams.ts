import type { ImageFrame } from './imageFrame.ts'

export type DownloadUnlistedImageParams = {
  /** card: for a map thumbnail that knows where its tracks are (AssetDto.trackExtent), a picture size wide and size × 630/1200 high framed on them, for link previews (size is then capped at 1200). Any other image is served as without the parameter. */
  frame?: ImageFrame
}
