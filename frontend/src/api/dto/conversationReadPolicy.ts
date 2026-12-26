export type ConversationReadPolicy =
  (typeof ConversationReadPolicy)[keyof typeof ConversationReadPolicy]

export const ConversationReadPolicy = {
  TEAM: 'TEAM',
  ORGANIZERS: 'ORGANIZERS',
  ADMINS: 'ADMINS',
  REGISTERED: 'REGISTERED',
  MEMBERS: 'MEMBERS',
  DOMAIN: 'DOMAIN',
} as const
