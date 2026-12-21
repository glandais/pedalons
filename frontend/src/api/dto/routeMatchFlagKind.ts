export type RouteMatchFlagKind = (typeof RouteMatchFlagKind)[keyof typeof RouteMatchFlagKind]

export const RouteMatchFlagKind = {
  ON_FOOT: 'ON_FOOT',
  WRONG_WAY: 'WRONG_WAY',
  OFF_NETWORK: 'OFF_NETWORK',
  DETOUR: 'DETOUR',
} as const
