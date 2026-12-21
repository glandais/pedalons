import type { RouterProfile } from './routerProfile.ts'

export interface RouteMatchRequest {
  /** Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road), GRAVEL, MTB. Any other profile is refused (VALIDATION). */
  profile: RouterProfile
  /**
   * Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled.
   * @maxLength 250
   */
  teamSlug?: string
  /**
   * The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION.
   * @minItems 1
   * @maxItems 8
   * @items.minLength 1
   * @items.maxLength 60000
   */
  lines: string[]
}
