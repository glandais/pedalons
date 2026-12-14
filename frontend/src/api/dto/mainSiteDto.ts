/**
 * The main site, from a team's own domain (docs/LEDGER_*.md API-269)
 */
export interface MainSiteDto {
  /** The main site's name */
  name: string
  /** Its origin, without a final slash */
  url: string
}
