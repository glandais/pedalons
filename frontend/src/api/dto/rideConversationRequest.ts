/**
 * Which conversation of a ride to open
 */
export interface RideConversationRequest {
  /** ID (TSID) of a group, for its channel; null for the ride */
  groupId?: string
}
