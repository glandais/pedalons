export type Outcome = (typeof Outcome)[keyof typeof Outcome]

export const Outcome = {
  PREPARED: 'PREPARED',
  PLANNED: 'PLANNED',
  NO_START: 'NO_START',
  OVERLAY_REQUIRED: 'OVERLAY_REQUIRED',
  CUT: 'CUT',
} as const
