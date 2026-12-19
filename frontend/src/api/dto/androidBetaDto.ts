/**
 * Where the current user stands with the Android app's closed test
 */
export interface AndroidBetaDto {
  /** Whether they asked to join it */
  signedUp: boolean
  /** Whether the Play Store link was sent to them by e-mail */
  linkSent: boolean
}
