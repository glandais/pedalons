/**
 * The variants of a route that a realigned copy of it takes over
 */
export interface RouteTakeOverRequest {
  /**
   * Slug of the route the new route is the realigned copy of
   * @maxLength 200
   * @pattern \S
   */
  fromRouteSlug: string
  /**
   * Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.
   * @minimum 0
   */
  keptM: number
  /**
   * Slugs of the variants to take over, at most 50
   * @maxItems 50
   * @items.maxLength 200
   * @items.pattern \S
   */
  variantSlugs: string[]
}
