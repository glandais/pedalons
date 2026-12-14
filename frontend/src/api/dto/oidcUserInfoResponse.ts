/**
 * OpenID Connect UserInfo claims of the signed-in user
 */
export interface OidcUserInfoResponse {
  /** The person's id: the sub of the id_token */
  sub: string
  /** Display name; with the profile scope only */
  name?: string
  /** E-mail address; with the email scope only */
  email?: string
  /** Whether the e-mail address was verified; with the email scope only */
  email_verified?: boolean
  /** Absolute URL of the avatar; with the profile scope, absent without an avatar */
  picture?: string
  /** BCP-47 language tag; with the profile scope, absent when not chosen */
  locale?: string
  /** IANA time zone; with the profile scope, absent when not chosen */
  zoneinfo?: string
}
