export type MessageKind = (typeof MessageKind)[keyof typeof MessageKind]

export const MessageKind = {
  TEXT: 'TEXT',
  SYSTEM: 'SYSTEM',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
} as const
