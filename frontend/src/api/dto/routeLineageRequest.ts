/**
 * The route a new route is a variant of, and the length they share
 */
export interface RouteLineageRequest {
  /**
   * Slug of the parent route, in the same team
   * @maxLength 200
   * @pattern \S
   */
  parentSlug: string
  /**
   * Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written.
   * @minimum 0
   */
  sharedM: number
}
