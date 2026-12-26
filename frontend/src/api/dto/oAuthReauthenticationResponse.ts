/**
 * Proof of when an authorization request asking for a new sign-in was seen
 */
export interface OAuthReauthenticationResponse {
  /** Opaque value to send back once signed in again, as reauthentication of GET and POST /api/oauth/authorize */
  ticket: string
  /** Seconds the ticket is good for */
  expiresIn: number
}
