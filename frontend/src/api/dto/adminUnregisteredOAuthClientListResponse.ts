import type { AdminUnregisteredOAuthClientDto } from './adminUnregisteredOAuthClientDto.ts'

/**
 * Paginated admin list of the OAuth applications in no table
 */
export interface AdminUnregisteredOAuthClientListResponse {
  /** Most recently used first */
  items: AdminUnregisteredOAuthClientDto[]
  /** Total number of applications */
  total: number
  /** Current page number */
  page: number
  /** Page size */
  size: number
}
