/**
 * Where to continue on a team site after an activation or a password reset
 */
export interface CentralContinuationDto {
  /** The team site's name */
  siteName: string
  /** Open it to sign the team site in */
  url: string
}
