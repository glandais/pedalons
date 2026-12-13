import type { AdminOAuthClientDto } from './adminOAuthClientDto.ts'

/**
 * Paginated admin list of declared OAuth applications
 */
export interface AdminOAuthClientListResponse {
  /** Newest first */
  items: AdminOAuthClientDto[]
  /** Total number of applications */
  total: number
  /** Current page number */
  page: number
  /** Page size */
  size: number
}
