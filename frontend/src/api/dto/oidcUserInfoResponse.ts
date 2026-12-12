/**
 * OpenID Connect UserInfo claims of the signed-in user
 */
export interface OidcUserInfoResponse {
  /** The person's id: the sub of the id_token */
  sub: string
  /** Display name */
  name: string
  /** E-mail address */
  email: string
  /** Whether the e-mail address was verified */
  email_verified: boolean
  /** Absolute URL of the avatar; absent without one */
  picture?: string
  /** BCP-47 language tag; absent when not chosen */
  locale?: string
  /** IANA time zone; absent when not chosen */
  zoneinfo?: string
}
