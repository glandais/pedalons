export type Practice = (typeof Practice)[keyof typeof Practice]

export const Practice = {
  ROAD: 'ROAD',
  GRAVEL: 'GRAVEL',
  MTB: 'MTB',
} as const
