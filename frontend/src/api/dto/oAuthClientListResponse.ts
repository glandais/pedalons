import type { OAuthClientDto } from './oAuthClientDto.ts'

/**
 * The current user's applications and the limits that apply
 */
export interface OAuthClientListResponse {
  /** Newest first */
  items: OAuthClientDto[]
  /** Applications one account may declare */
  maxClients: number
  /** Return addresses one application may declare */
  maxRedirectUris: number
  /** The OpenID Connect discovery document of this domain's authorization server */
  discoveryUrl: string
}
