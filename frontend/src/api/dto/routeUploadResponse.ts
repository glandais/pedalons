/**
 * Result of uploading a route to a GPS service. A route's upload answers success only: its failures are errors (GPS_RECONNECT_REQUIRED, GPS_RATE_LIMITED, GPS_UPLOAD_FAILED); a GPX preview's still answers success false with a message
 */
export interface RouteUploadResponse {
  /** Whether the upload was successful */
  success: boolean
  /** Error message if upload failed */
  message?: string
  /** External route ID on the GPS service */
  externalRouteId?: string
}
