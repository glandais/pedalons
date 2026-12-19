/**
 * Meeting place created with the team (docs/LEDGER_*.md API-303)
 */
export interface TeamMeetingPlaceRequest {
  /**
   * Place name, e.g. the club house or the town hall car park
   * @maxLength 250
   * @pattern \S
   */
  name: string
  /**
   * Address
   * @maxLength 250
   */
  address?: string
}
