import type { ReportReason } from './reportReason.ts'
import type { ReportTargetType } from './reportTargetType.ts'

/**
 * A report of a comment, a publication, an ad, a route or a member
 */
export interface ReportRequest {
  /**
   * The team the target belongs to. Its organizers and administrators moderate the report.
   * @pattern \S
   */
  teamSlug: string
  /** What is reported */
  targetType: ReportTargetType
  /**
   * ID (TSID) of the comment, message, publication, ad or route — or of the user for a MEMBER. Reporting a MESSAGE shows the moderators its text and that of the five messages before it
   * @pattern \S
   */
  targetId: string
  /** Why */
  reason: ReportReason
  /**
   * Optional free text for the moderators, up to 500 characters
   * @maxLength 500
   */
  message?: string
  /** For a MEMBER report only: ID of a notification of the reporter carrying a message that member wrote to the people registered to a ride (changes MESSAGE), of the same team. The moderators then read the message. Since 22.13.0 */
  notificationId?: string
  /** For a MEMBER report only: ID of a pending request to join the team, made by that user (not a member). Team administrators only; the report, which quotes the request's message, is seen by them alone. Not with notificationId. Since 23.4.0 */
  joinRequestId?: string
  /** For a MEMBER report only: ID of a ride group whose after-ride text that user wrote last, of the same team. The moderators then read the text. Not with notificationId nor joinRequestId. Since 23.5.0 */
  rideGroupId?: string
}
