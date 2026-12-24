/**
 * What an invitation link leads to
 */
export interface InviteLinkPreviewDto {
  /** Name of the team */
  teamName: string
  /** Set only when the caller is already a member of the team */
  teamSlug?: string
}
