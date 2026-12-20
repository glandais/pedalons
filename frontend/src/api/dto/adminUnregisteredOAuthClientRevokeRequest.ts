/**
 * The application in no table whose accesses are cut, in one domain
 */
export interface AdminUnregisteredOAuthClientRevokeRequest {
  /**
   * Domain ID (TSID)
   * @pattern \S
   */
  domainId: string
  /**
   * The client_id, which holds a colon
   * @maxLength 300
   * @pattern \S
   */
  clientId: string
}
