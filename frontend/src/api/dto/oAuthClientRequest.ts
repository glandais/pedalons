/**
 * An application to declare, or its new name and return addresses
 */
export interface OAuthClientRequest {
  /**
   * Shown on the consent screen; 60 characters at most
   * @maxLength 60
   * @pattern \S
   */
  name: string
  /**
   * Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.
   * @minItems 1
   * @maxItems 5
   * @items.maxLength 2000
   * @items.pattern \S
   */
  redirectUris: string[]
}
