/**
 * Result of uploading a route or a GPX preview to a GPS service. Success only: a failure is an error (GPS_RECONNECT_REQUIRED, GPS_RATE_LIMITED, GPS_UPLOAD_FAILED)
 */
export interface RouteUploadResponse {
  /** Whether the upload was successful */
  success: boolean
  /** Error message if upload failed */
  message?: string
  /** External route ID on the GPS service */
  externalRouteId?: string
}
