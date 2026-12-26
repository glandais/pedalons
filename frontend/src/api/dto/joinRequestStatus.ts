export type JoinRequestStatus = (typeof JoinRequestStatus)[keyof typeof JoinRequestStatus]

export const JoinRequestStatus = {
  PENDING: 'PENDING',
  DECLINED: 'DECLINED',
  WITHDRAWN: 'WITHDRAWN',
} as const
