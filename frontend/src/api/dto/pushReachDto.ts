/**
 * How many people a push notification can reach. Since 23.7.0
 */
export interface PushReachDto {
  /** False when the server cannot send push notifications */
  available: boolean
  /** How many people the count is about */
  total: number
  /** Rounded down to ten; at least this many. Null when the number could point at someone, or when push is not available. Never who. */
  reachable?: number
}
