/**
 * The part of a square map thumbnail its tracks take, margin included, as fractions of its side, centred in the picture. To show every track whole in a box of W x H, draw the picture at side min(W / width, H / height), centred, and clip it: up to a box of 3.5:1 the map covers it entirely.
 */
export interface TrackExtentDto {
  /** Fraction of the side, in ]0, 1] */
  width: number
  /** Fraction of the side, in ]0, 1] */
  height: number
}
