/**
 * The route a route is a variant of, as the caller may see it
 */
export interface RouteLineageDto {
  /** Parent route ID (TSID) */
  id: string
  /** Parent route slug */
  slug: string
  /** Parent route name */
  name: string
  /** Metres the variant shares with this route, at most the variant's distance */
  sharedM: number
}
