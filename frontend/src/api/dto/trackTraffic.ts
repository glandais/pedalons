export type TrackTraffic = (typeof TrackTraffic)[keyof typeof TrackTraffic]

export const TrackTraffic = {
  CALM: 'CALM',
  MODERATE: 'MODERATE',
  BUSY: 'BUSY',
  HEAVY: 'HEAVY',
} as const
