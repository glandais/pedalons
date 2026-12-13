export type OAuthRedirectKind = (typeof OAuthRedirectKind)[keyof typeof OAuthRedirectKind]

export const OAuthRedirectKind = {
  HTTPS: 'HTTPS',
  LOOPBACK: 'LOOPBACK',
  PRIVATE_SCHEME: 'PRIVATE_SCHEME',
} as const
