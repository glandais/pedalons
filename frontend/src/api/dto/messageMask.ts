export type MessageMask = (typeof MessageMask)[keyof typeof MessageMask]

export const MessageMask = {
  DELETED: 'DELETED',
  HIDDEN: 'HIDDEN',
  REPORTED: 'REPORTED',
  BLOCKED: 'BLOCKED',
} as const
