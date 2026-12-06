export type RouteInUseDetailsType =
  (typeof RouteInUseDetailsType)[keyof typeof RouteInUseDetailsType]

export const RouteInUseDetailsType = {
  ROUTE_IN_USE: 'ROUTE_IN_USE',
} as const
