export type OAuthAuthorizeDecision =
  (typeof OAuthAuthorizeDecision)[keyof typeof OAuthAuthorizeDecision]

export const OAuthAuthorizeDecision = {
  ASK: 'ASK',
  ISSUE: 'ISSUE',
  RETURN_ERROR: 'RETURN_ERROR',
  OFFER_RETURN: 'OFFER_RETURN',
} as const
