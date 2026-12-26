export type ConversationState = (typeof ConversationState)[keyof typeof ConversationState]

export const ConversationState = {
  OPEN: 'OPEN',
  LOCKED: 'LOCKED',
  ARCHIVED: 'ARCHIVED',
} as const
