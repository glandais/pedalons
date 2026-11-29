export type RouteDtoStartType = (typeof RouteDtoStartType)[keyof typeof RouteDtoStartType]

export const RouteDtoStartType = {
  Point: 'Point',
} as const
