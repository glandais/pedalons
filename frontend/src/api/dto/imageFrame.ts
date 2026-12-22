export type ImageFrame = (typeof ImageFrame)[keyof typeof ImageFrame]

export const ImageFrame = {
  CARD: 'CARD',
} as const
