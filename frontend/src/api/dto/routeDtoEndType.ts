export type RouteDtoEndType = (typeof RouteDtoEndType)[keyof typeof RouteDtoEndType]

export const RouteDtoEndType = {
  Point: 'Point',
} as const
