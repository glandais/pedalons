export type ConversationNotifyLevel =
  (typeof ConversationNotifyLevel)[keyof typeof ConversationNotifyLevel]

export const ConversationNotifyLevel = {
  ALL: 'ALL',
  MENTIONS: 'MENTIONS',
  NONE: 'NONE',
} as const
