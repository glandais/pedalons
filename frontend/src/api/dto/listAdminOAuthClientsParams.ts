export type ListAdminOAuthClientsParams = {
  /** Filter by domain ID */
  domainId?: string
  /** Page number (0-indexed) */
  page?: number
  /** Search by name, client_id or owner e-mail */
  search?: string
  /** Page size (100 at most) */
  size?: number
}
