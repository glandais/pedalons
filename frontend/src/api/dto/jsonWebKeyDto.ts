/**
 * A public signing key (RFC 7517)
 */
export interface JsonWebKeyDto {
  /** Key type, always RSA */
  kty: string
  /** Use, always sig */
  use: string
  /** Algorithm, always RS256 */
  alg: string
  /** Key id: the RFC 7638 thumbprint, the kid of the tokens it signed */
  kid: string
  /** RSA modulus, base64url */
  n: string
  /** RSA public exponent, base64url */
  e: string
}
