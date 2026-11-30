/**
 * How a client shades the relief over a basemap: FULL draws the shadows and the light, SHADOW the shadows only (the light would veil an aerial or a dark map), NONE nothing (the basemap already draws its relief)
 */
export type HillshadeMode = (typeof HillshadeMode)[keyof typeof HillshadeMode]

export const HillshadeMode = {
  FULL: 'FULL',
  SHADOW: 'SHADOW',
  NONE: 'NONE',
} as const
