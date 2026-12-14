/**
 * What the main site's sign-in screen shows for a team site's request
 */
export interface CentralSignInRequestDto {
  /** The team site's name, as the platform registered it */
  siteName: string
  /** The team site's host, where the browser goes back */
  siteHost: string
  /** Where « Annuler » sends the browser: the team site, signed out */
  cancelUri: string
}
