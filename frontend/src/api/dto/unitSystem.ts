export type UnitSystem = (typeof UnitSystem)[keyof typeof UnitSystem]

export const UnitSystem = {
  METRIC: 'METRIC',
  IMPERIAL: 'IMPERIAL',
  UK: 'UK',
} as const
