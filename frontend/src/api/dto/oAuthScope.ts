export type OAuthScope = (typeof OAuthScope)[keyof typeof OAuthScope]

export const OAuthScope = {
  OPENID: 'OPENID',
  PROFILE: 'PROFILE',
  EMAIL: 'EMAIL',
  READ: 'READ',
  PARTICIPATE: 'PARTICIPATE',
  CONTENT: 'CONTENT',
  TEAM_ADMIN: 'TEAM_ADMIN',
} as const
