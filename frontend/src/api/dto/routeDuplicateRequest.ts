import type { Visibility } from './visibility.ts'

/**
 * Route duplication request
 */
export interface RouteDuplicateRequest {
  /**
   * Name of the copy
   * @minLength 3
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** Visibility of the copy, checked like the one of a created route. Omitted: the source's */
  visibility?: Visibility
}
