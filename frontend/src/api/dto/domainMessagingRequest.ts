/**
 * Suspend or resume messaging on a site
 */
export interface DomainMessagingRequest {
  /** Whether every conversation of the site is closed */
  suspended: boolean
}
